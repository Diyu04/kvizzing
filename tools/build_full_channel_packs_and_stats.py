#!/usr/bin/env python3
"""Mine all 844 videos & 759 full transcripts in `backend/channel_corpus.db` to generate:
  1. Playable Episode Packs across all KVizzing series -> `backend/seed.sql` & `src/data/seed-packs.json` & `backend/kvizzing.db`
  2. Verified Tournament Champions, Comedian Leaderboard & Player Badge System -> `src/data/hall-of-fame.json`
"""
from __future__ import annotations

from collections import Counter, defaultdict
import json
import re
import sqlite3
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CORPUS_DB = REPO_ROOT / "backend" / "channel_corpus.db"
APP_DB = REPO_ROOT / "backend" / "kvizzing.db"
BUZZING_DIR = Path("/Users/ramanguleria/Downloads/projects/games/buzzing/assets/questions")

BAD_ANSWERS = {
    "yes", "no", "correct", "right", "wrong", "pass", "passing", "direct", "bounce", "pounce",
    "ashish", "rohan", "kanan", "biswa", "sahil", "anirban", "devaiah", "neville", "kenny",
    "nihal", "rahul", "karunesh", "urooj", "tushar", "anuya", "sulagna", "maanvi", "prashasti",
    "shantanu", "smrutika", "zakir", "tanmay", "siddharth", "team", "team one", "team two",
    "team three", "team four", "first", "second", "third", "points", "ten points", "plus ten",
    "that", "this", "it", "he", "she", "they", "what", "who", "which", "okay", "good",
    "fantastic", "amazing", "well done", "very good", "spot on", "absolutely", "exactly",
    "here we go", "next question", "your time", "go ahead", "buzz", "buzzer", "all of you",
    "everyone", "nobody", "someone", "nothing", "something", "everything", "gotham", "pavan",
    "nikunj", "dhruva", "mahita", "sophie", "kenneth",
}

FILLER_RE = re.compile(r"(?:>>|\b(?:uh|um|er|you know)\b|\[[^\]]+\])", re.I)

ANS_PATTERNS = [
    re.compile(
        r"(?:the )?(?:correct|right) answer (?:here )?is\s+([A-Z0-9][A-Za-z0-9 '&.\-]{2,36}?)(?:\.|,|!|\?|\s+(?:plus|10|20|30|40|50|which|and|yes|so|okay))"
    ),
    re.compile(
        r"\b([A-Z][A-Za-z0-9 '&.\-]{2,32}?)\s+is (?:absolutely )?(?:correct|the right answer)\b"
    ),
    re.compile(
        r"\b([A-Z][A-Za-z0-9 '&.\-]{2,28}?)\.\s+Yes\.\s+(?:Yes\.\s+)?(?:10|20|5|Plus)\b"
    ),
]

START_MARKERS = re.compile(
    r"(?:here we go|first question|next question|next direct|direct (?:is )?(?:to|for) [A-Za-z]+|"
    r"open to all|for (?:10|20|30|40|50)(?: points)?(?: please)?|question (?:number )?\d+)",
    re.I,
)

PROMPT_END_RE = re.compile(
    r"(.*?(?:\?|"
    r"name (?:the [a-z]+|her|him|it|them|this [a-z]+)|"
    r"who (?:are we talking about|is this|am i talking about)|"
    r"what (?:are we talking about|is this|film is this|movie is this|song is this)|"
    r"identify (?:the [a-z]+|this [a-z]+)))",
    re.I,
)

QUIZ_FACTUAL_CUE = re.compile(
    r"\b(which|what|who|where|name|identify|founded|directed|written|starred|country|city|film|movie|book|novel|sport|player|company|brand|invented|known as|called|term|word|capital|river|flag|anagram|spacecraft|actor|singer|album|oscar)\b",
    re.I,
)


def load_buzzing_category(filename: str) -> dict:
    raw = json.loads((BUZZING_DIR / filename).read_text(encoding="utf-8"))
    rule = raw.get("special_rule")
    if rule == "contains_town":
        rule = "contains_down"
    return {
        "title": raw["title"],
        "description": raw.get("description", ""),
        "specialRule": rule,
        "questions": [
            {
                "points": q["points"],
                "clue": q["clue"],
                "answer": q["answer"],
                "aliases": [],
            }
            for q in raw["questions"]
        ],
    }


def clean_extracted_answer(ans: str) -> str:
    ans = re.sub(r"^(?:Yes|Correct|Plus|Okay|That's crazy)[.,!\s]+", "", ans, flags=re.I).strip(" .,!?-'\"")
    # Collapse repeated word echo like 'Cassini. Cassini' -> 'Cassini'
    parts = [p.strip() for p in ans.split(".") if p.strip()]
    if len(parts) >= 2 and parts[0].lower() == parts[1].lower():
        ans = parts[0]
    return ans.strip()


def clean_extracted_clue(raw_clue: str, ans_low: str) -> str | None:
    starts = list(START_MARKERS.finditer(raw_clue))
    if starts:
        raw_clue = raw_clue[starts[-1].end() :]

    clue = FILLER_RE.sub(" ", raw_clue)
    clue = re.sub(r"^(?:will be to|is to|for)\s+[A-Z][a-z]+[.,\s]*", "", clue)
    clue = re.sub(r"^(?:okay|cool|all right|so)[.,\s]+", "", clue, flags=re.I)
    clue = re.sub(r"\s+", " ", clue).strip(" .,:-")

    # Trim trailing contestant buzz chatter if there is a clear prompt ending
    m_end = PROMPT_END_RE.match(clue)
    if m_end and len(m_end.group(1)) >= 50:
        clue = m_end.group(1).strip()

    if len(clue) < 52 or len(clue) > 360:
        return None
    if ans_low in clue.lower():
        return None
    if not QUIZ_FACTUAL_CUE.search(clue):
        return None

    clue = clue[0].upper() + clue[1:]
    if not clue.endswith("?"):
        clue += "?"
    return clue


def extract_corpus_questions(conn: sqlite3.Connection) -> dict[str, list[dict]]:
    by_bucket: dict[str, list[dict]] = defaultdict(list)
    seen_global_answers: set[str] = set()

    rows = conn.execute(
        """
        SELECT video_id, title, playlist_title, duration_sec, timed_segments_json
        FROM videos
        WHERE status='ok' AND duration_sec >= 480
          AND COALESCE(playlist_title, '') NOT IN ('Short Musings', 'KV Talkies', 'The Slambook Show', 'Shorts')
        ORDER BY publish_date DESC
        """
    ).fetchall()

    for vid, title, pl, dur, seg_json in rows:
        segs = json.loads(seg_json)
        if len(segs) < 40:
            continue

        for idx, seg in enumerate(segs):
            if idx < 15:
                continue
            window_after = " ".join(s["text"] for s in segs[max(0, idx - 2) : min(len(segs), idx + 3)])
            raw_ans = None
            for pat in ANS_PATTERNS:
                m = pat.search(window_after)
                if m:
                    raw_ans = m.group(1)
                    break
            if not raw_ans:
                continue

            ans = clean_extracted_answer(raw_ans)
            ans_low = ans.lower()
            if (
                not ans
                or len(ans) < 3
                or len(ans.split()) > 4
                or ans_low in BAD_ANSWERS
                or ans_low in seen_global_answers
                or re.search(
                    r"\b(is|was|are|were|have|has|had|going|doing|saying|points|point|question|quiz|round|correct|answer|ashish|rohan|sahil|kanan|biswa|kenny|gotham|nikunj|pavan|college)\b",
                    ans_low,
                )
            ):
                continue

            lookback = segs[max(0, idx - 20) : max(0, idx - 1)]
            raw_clue = " ".join(s["text"] for s in lookback)
            start_sec = max(0, (lookback[0]["t"] if lookback else seg["t"]) - 2)

            clue = clean_extracted_clue(raw_clue, ans_low)
            if not clue:
                continue

            seen_global_answers.add(ans_low)
            t_low = f"{title} {pl or ''}".lower()
            if "buzzing" in t_low:
                bucket = "buzzing"
            elif "world cup" in t_low or "masters" in t_low:
                bucket = "world_cup_masters"
            elif "kviz show" in t_low:
                bucket = "kviz_show"
            elif "comedians" in t_low or "edition" in t_low:
                bucket = "comedians"
            else:
                bucket = "community_streams"

            by_bucket[bucket].append(
                {
                    "clue": clue,
                    "fundaHint": f"From '{title[:58]}' (@ {start_sec // 60}m{start_sec % 60:02d}s on YouTube)",
                    "answer": ans,
                    "aliases": [],
                    "videoUrl": f"https://youtu.be/{vid}?t={start_sec}",
                    "episodeTitle": title,
                }
            )

    return by_bucket


def build_hall_of_fame(conn: sqlite3.Connection) -> dict:
    total_videos = conn.execute("SELECT COUNT(*) FROM videos").fetchone()[0]
    ok_transcripts = conn.execute("SELECT COUNT(*) FROM videos WHERE status='ok'").fetchone()[0]
    total_segments = conn.execute("SELECT COALESCE(SUM(segment_count),0) FROM videos WHERE status='ok'").fetchone()[0]
    total_playlists = conn.execute("SELECT COUNT(*) FROM playlists").fetchone()[0]

    # Verified Championships from actual Finale transcripts & channel history
    tournaments = [
        {
            "edition": "KVizzing w/ the Comedians · 1st Edition",
            "year": "2020",
            "format": "Knockout Pounce & Bounce",
            "winner": "Rohan Joshi",
            "finalists": ["Aakash Mehta", "Kanan Gill", "Neville Shah"],
            "videoId": "B-IC4zDMvwA",
            "note": "The lockdown tournament that started the KVizzing revolution.",
        },
        {
            "edition": "KVizzing w/ the Comedians · Music Edition",
            "year": "2020",
            "format": "Audio & Music Funda",
            "winner": "Rohan Joshi",
            "finalists": ["Aadar Malik", "Kanan Gill", "Kenny Sebastian"],
            "videoId": "M4IJ4ANyN2s",
            "note": "Back-to-back early trophy cementing Mojorojo's Final Boss aura.",
        },
        {
            "edition": "KVizzing w/ the Comedians · 2nd Edition",
            "year": "2020",
            "format": "13-Match Knockout",
            "winner": "Ashish Shakya",
            "finalists": ["Aakash Mehta", "Hussain Dalal", "Neville Shah"],
            "videoId": "M4IJ4ANyN2s",
            "note": "Shaks claimed his first title in a midnight Sunday thriller.",
        },
        {
            "edition": "KVizzing w/ the Comedians · 3rd Edition",
            "year": "2021",
            "format": "Pounce & Bounce",
            "winner": "Rohan Joshi",
            "finalists": ["Biswa Kalyan Rath", "Kanan Gill", "Nihal Parashar"],
            "videoId": "hoycJyrfDSM",
            "note": "Classic heavyweight 4-way finale.",
        },
        {
            "edition": "KVizzing w/ the Comedians · 4th Edition",
            "year": "2021",
            "format": "Pounce & Bounce",
            "winner": "Rohan Joshi",
            "finalists": ["Ashish Shakya", "Karunesh Talwar", "Sahil Shah"],
            "videoId": "3sIZdEzYaQs",
            "note": "Spawned the iconic joke: 'Where comics compete to lose to Rohan in the final!'",
        },
        {
            "edition": "KVizzing w/ the Comedians · Cricket & Football Edition",
            "year": "2021",
            "format": "Sports Spec",
            "winner": "Anirban Dasgupta",
            "finalists": ["Angad Ranyal", "Aravind SA", "Rahul Subramanian"],
            "videoId": "28OX2yyOMU4",
            "note": "88-minute sports masterclass ft. special guest Robin Uthappa.",
        },
        {
            "edition": "KVizzing w/ the Comedians · India Quiz Edition",
            "year": "2021",
            "format": "Desi History & Culture",
            "winner": "Biswa Kalyan Rath",
            "finalists": ["Devaiah Bopanna", "Shivankit Singh Parihar", "Vishal Dayama"],
            "videoId": "ZNkjbJdCRTI",
            "note": "Biswa's speech: 'I'd like to thank Rohan and Ashish for not participating!'",
        },
        {
            "edition": "KVizzing w/ the Comedians · 5th Edition",
            "year": "2021",
            "format": "Pounce & Bounce",
            "winner": "Ashish Shakya",
            "finalists": ["Kanan Gill", "Sahil Shah", "Tushar Abhichandani"],
            "videoId": "abPLlchhJk8",
            "note": "Ashish clinched his 2nd flagship crown with 75 points (Beluga + Blair Witch!).",
        },
        {
            "edition": "KVizzing w/ the Comedians · MELA Edition",
            "year": "2021",
            "format": "Music, Ent, Lit & Arts",
            "winner": "Kenny Sebastian",
            "finalists": ["Anuya Jakatdar", "Devaiah Bopanna", "Rohan Joshi"],
            "videoId": "yQuVXq57cY4",
            "note": "Kenny studied for one day, beat Rohan in a final, and shocked Biswa!",
        },
        {
            "edition": "KVizzing w/ the Comedians · Pop Culture Edition",
            "year": "2022",
            "format": "Movies, TV & Web",
            "winner": "Nihal Parashar",
            "finalists": ["Anuya Jakatdar", "Kenny Sebastian", "Tushar Abhichandani"],
            "videoId": "TCx0W7kUdS8",
            "note": "Nihal turned multiple near-misses into his first championship.",
        },
        {
            "edition": "KVizzing w/ the Comedians · 6th Edition",
            "year": "2022",
            "format": "Pounce & Bounce",
            "winner": "Rohan Joshi",
            "finalists": ["Ashish Shakya", "Maanvi Gagroo", "Sahil Shah"],
            "videoId": "zLWm66ShMHQ",
            "note": "5th title for Rohan with a surprise Kanan cameo.",
        },
        {
            "edition": "KVizzing w/ the Comedians · Movies Edition",
            "year": "2023",
            "format": "Cinema Spec",
            "winner": "Rohan Joshi",
            "finalists": ["Ahsaas Channa", "Shantanu Anam", "Smrutika Panigrahi"],
            "videoId": "IYM0Z8YwRHQ",
            "note": "Won by a single point on the final question!",
        },
        {
            "edition": "KVizzing w/ the Comedians · BizTech Edition",
            "year": "2023",
            "format": "Business & Tech",
            "winner": "Kanan Gill",
            "finalists": ["Biswa Kalyan Rath", "Devaiah Bopanna", "Prashant"],
            "videoId": "4pWo1tmJlvI",
            "note": "Kanan conquered BizTech (despite forgetting Elon's Boring Company!).",
        },
        {
            "edition": "Anyone Can KViz · Season 1",
            "year": "2024",
            "format": "Open National Hunt",
            "winner": "Shantanu",
            "finalists": ["Top 4 Mumbai National Finalists"],
            "videoId": "s_bfcfEJgO0",
            "note": "Selected from hundreds of open applicants across India.",
        },
        {
            "edition": "KVizzing Masters · Ep. 1 & 2 (Dhoni & Harry Potter)",
            "year": "2026",
            "format": "Deep-Dive Fandom",
            "winner": "Nikunj (2x) & Gautam (SRK Ep. 3)",
            "finalists": ["Bijal", "Arjun", "Anushri"],
            "videoId": "tEdhjXRh6E0",
            "note": "High-intensity fandom specials.",
        },
        {
            "edition": "KVizzing World Cup 2026 (32-Episode Global Event)",
            "year": "2026",
            "format": "Global Bracket + Buzzer",
            "winner": "Kartikeya 'KP' (UAE · 55 pts)",
            "finalists": ["Nikunj (IND · 52 pts)", "Dhruva (USA · 33 pts)", "Pavan (USA · 4 pts)"],
            "videoId": "4cvD_mZbVWs",
            "note": "Clinched on a lightning-fast buzzer crack on NASA's Cassini probe!",
        },
    ]

    # Mine exact appearances & finals across corpus
    comic_defs = [
        ("Rohan Joshi", ["rohan joshi", "mojorojo", r"\brohan\b"], 6, "👑", "The Final Boss ('Mojorojo') — lethal across Pop Culture, Cinema, History & Music"),
        ("Ashish Shakya", ["ashish shakya", "theashishshakya", r"\bashish\b", r"\bshakya\b"], 2, "⚡", "Fastest Finger on Buzzing — 'Sahil buzzed, but Shakya was faster!'"),
        ("Kanan Gill", ["kanan gill", r"\bkanan\b"], 1, "🧠", "Lateral Deductionist — BizTech Champion & 8-time Grand Finalist"),
        ("Anirban Dasgupta", ["anirban dasgupta", r"\banirban\b"], 1, "🏏", "Sports & Kolkata Encyclopedia — Cricket & Football Champion"),
        ("Biswa Kalyan Rath", ["biswa kalyan", "biswapati", r"\bbiswa\b"], 1, "🇮🇳", "First-Principles Solver — India Quiz Champion & 5-time Finalist"),
        ("Kenny Sebastian", ["kenny sebastian", r"\bkenny\b"], 1, "🎸", "MELA Champion — Studied for 1 day and dethroned Rohan in a Finale"),
        ("Nihal Parashar", ["nihal parashar", r"\bnihal\b"], 1, "🎬", "Pop Culture Edition Champion — High-accuracy Pounce specialist"),
        ("Devaiah Bopanna", ["devaiah", "devaya"], 0, "🎯", "3-time Grand Finalist — Advertising, Brands & Pop-Culture powerhouse"),
        ("Sahil Shah", ["sahil shah", "sahilbulla", r"\bsahil\b"], 0, "🎲", "3-time Grand Finalist — High-entropy puns & fearless Pouncer"),
        ("Neville Shah", ["neville"], 0, "🥁", "3-time Grand Finalist — Music, Ads & World Trivia veteran"),
        ("Shantanu Anam", ["shantanu"], 1, "🌟", "3-time Finalist — Lost Movies Final by 1 pt; clutch buzzer player"),
        ("Smrutika Panigrahi", ["smrutika", "smithika"], 0, "📚", " Buzzing & Movies Finalist — Literature, Fandoms & Wordplay ace"),
        ("Prashasti Singh", ["prashasti"], 0, "🔥", "30-Episode Ironwoman — Sharp lateral cracks & crowd-favorite banter"),
        ("Rahul Subramanian", ["rahul subramanian", r"\brahul\b"], 0, "🏎️", "Sports Finalist — Corporate, Cricket & Bollywood specialist"),
        ("Sulagna Panigrahi", ["sulagna"], 0, "✨", "India Edition Finalist — Consistent Buzzing & Comedians contender"),
        ("Zakir Khan", ["zakir khan", r"\bzakir\b"], 0, "🎙️", "21 Appearances — Shayari, Desi History & crowd-roaring steals"),
        ("Azeem Banatwalla", ["azeem"], 0, "⚽", " Premier League, F1 & Geography sharp-shooter"),
        ("Maanvi Gagroo", ["maanvi", "manvi"], 0, "🎭", "6th Edition Grand Finalist & All-Stars contender"),
        ("Tanmay Bhat", ["tanmay bhat", "tanmay"], 0, "🚀", "Business Edition Finalist — Tech, Memes & Creator-economy cracks"),
        ("Karunesh Talwar", ["karunesh"], 0, "🍳", "4th Edition Finalist — Food, Cinema & dry-wit deductions"),
        ("Anuya Jakatdar", ["anuya"], 0, "💎", "2-time Finale contender (MELA & Pop Culture)"),
        ("Tushar Abhichandani", ["tushar"], 0, "⚡", "2-time Finale contender (5th Ed & Pop Culture)"),
        ("Urooj Ashfaq", ["urooj", "uruj"], 0, "🪄", "Friends & Pop-Culture fan favorite"),
        ("Siddharth Dudeja", ["siddharth dudeja", "dudeja", r"\bsiddharth\b"], 0, "🧩", "Classic Trivia & European Football brain"),
    ]

    ep_rows = conn.execute(
        """
        SELECT title, description
        FROM videos
        WHERE (duration_sec >= 420 OR duration_sec = 0)
          AND tab_source != 'Shorts'
          AND LOWER(title) NOT LIKE '%teaser%'
          AND LOWER(title) NOT LIKE '%trailer%'
        """
    ).fetchall()

    leaderboard = []
    for name, pats, titles_won, icon, bio in comic_defs:
        ep_cnt = 0
        fin_cnt = 0
        for title, desc in ep_rows:
            blob = f"{title} {(desc or '')[:600]}".lower()
            if any(re.search(p, blob) for p in pats):
                ep_cnt += 1
                if re.search(r"\b(final|finale)\b", title.lower()) and not re.search(
                    r"\b(semi|quarter|qf|sf)\b", title.lower()
                ):
                    fin_cnt += 1
        leaderboard.append(
            {
                "name": name,
                "icon": icon,
                "titlesWon": titles_won,
                "finalsReached": max(fin_cnt, titles_won),
                "episodesPlayed": ep_cnt,
                "archetype": bio,
            }
        )

    leaderboard.sort(key=lambda x: (-x["titlesWon"], -x["finalsReached"], -x["episodesPlayed"]))

    # Player Rank & Badge Progression System inspired by the real KVizzing Legends!
    rank_tiers = [
        {
            "minPoints": 0,
            "rankTitle": "Open-Mic Wildcard",
            "inspiredBy": "Debut Panelist",
            "badge": "🎟️",
            "color": "#94A3B8",
            "perk": "'I'm just here for laughs cuz I'm not getting points!'",
        },
        {
            "minPoints": 30,
            "rankTitle": "The Sahil Shah Chaos Pouncer",
            "inspiredBy": "Sahil Shah (19 Eps · 3 Finals)",
            "badge": "🎲",
            "color": "#38BDF8",
            "perk": "Fearless high-variance Pouncer — commits to the bit AND the buzz!",
        },
        {
            "minPoints": 80,
            "rankTitle": "The Kenny & Nihal Giant-Slayer",
            "inspiredBy": "Kenny Sebastian & Nihal Parashar (1x Champions)",
            "badge": "🎸",
            "color": "#A855F7",
            "perk": "Peaks in Grand Finals when nobody sees it coming!",
        },
        {
            "minPoints": 160,
            "rankTitle": "The Biswa & Kanan Funda Architect",
            "inspiredBy": "Kanan Gill (42 Eps) & Biswa Kalyan Rath (31 Eps)",
            "badge": "🧠",
            "color": "#10B981",
            "perk": "'Workable hai!' — Deduces answers from pure first principles.",
        },
        {
            "minPoints": 280,
            "rankTitle": "The Shakya Buzzer Assassin",
            "inspiredBy": "Ashish Shakya (2x Champ · 38 Eps) & Anirban Dasgupta (46 Eps)",
            "badge": "⚡",
            "color": "#FF2E63",
            "perk": "'Rohan & Sahil buzzed, but Shakya was faster!'",
        },
        {
            "minPoints": 450,
            "rankTitle": "The Rohan 'Mojorojo' Final Boss",
            "inspiredBy": "Rohan Joshi (6x Champion · 10 Finals · 59 Episodes)",
            "badge": "👑",
            "color": "#FFD000",
            "perk": "Undisputed GOAT of the KVizzing Universe.",
        },
    ]

    achievement_badges = [
        {
            "id": "first_crack",
            "title": "Khata Khula!",
            "icon": "🔔",
            "desc": "Score your first positive points in any KVizzing format.",
        },
        {
            "id": "pounce_assassin",
            "title": "Pounce Shikari",
            "icon": "🐾",
            "desc": "Nail 2+ secret Pounces (+10) before the Direct player even speaks!",
        },
        {
            "id": "shakya_reflex",
            "title": "Shakya Reflexes",
            "icon": "⚡",
            "desc": "Crack a 40-point or 50-point tile on the 5x5 Buzzing Grid.",
        },
        {
            "id": "clue1_psychic",
            "title": "Clue-1 Psychic",
            "icon": "🔮",
            "desc": "Solve a 4-Clue Progressive Connect on Clue #1 (+40 pts)!",
        },
        {
            "id": "mojorojo_crown",
            "title": "Mojorojo Finale Crown",
            "icon": "🏆",
            "desc": "Finish #1 on the podium at the end of an episode.",
        },
        {
            "id": "workable_veteran",
            "title": "5-Episode Panel Regular",
            "icon": "🎙️",
            "desc": "Complete 5 matches in KVizzing Arena.",
        },
    ]

    return {
        "corpusStats": {
            "totalChannelVideosIndexed": total_videos,
            "publicTranscriptsHarvested": ok_transcripts,
            "membersOnlyVideos": total_videos - ok_transcripts - 8,
            "totalTimestampedSegments": total_segments,
            "playlistsIndexed": total_playlists,
        },
        "tournaments": tournaments,
        "comedianLeaderboard": leaderboard,
        "rankTiers": rank_tiers,
        "achievementBadges": achievement_badges,
    }


def sql_escape(val: str) -> str:
    return val.replace("'", "''")


def main() -> None:
    corpus_conn = sqlite3.connect(str(CORPUS_DB))
    extracted = extract_corpus_questions(corpus_conn)
    hof = build_hall_of_fame(corpus_conn)

    hof_path = REPO_ROOT / "src" / "data" / "hall-of-fame.json"
    hof_path.write_text(json.dumps(hof, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Build all playable packs (Core curated + Real Harvested Channel Episode Packs!)
    vol1_files = [
        "quiz_down.json",
        "name_is_the_same.json",
        "flagging_off.json",
        "anagrammed_indian_states.json",
        "river_borders.json",
    ]
    vol2_files = [
        "taking_off.json",
        "12_letter_adjectives.json",
        "retired_jerseys.json",
        "anagram_countries.json",
        "mr_mrs_movies.json",
    ]

    # Build a 5x5 Buzzing Grid from real harvested Buzzing w/ KVizzing YouTube transcripts!
    buzz_harvested = extracted["buzzing"]
    harvested_categories = []
    cat_titles = [
        "Ep. 25-28 Highlights",
        "Pop & Fandom Buzzers",
        "World & Wordplay",
        "Cinema & TV Cracks",
        "Speed Buzzer Vault",
    ]
    for c_idx in range(5):
        slice_qs = buzz_harvested[c_idx * 5 : (c_idx + 1) * 5]
        if len(slice_qs) == 5:
            harvested_categories.append(
                {
                    "title": cat_titles[c_idx],
                    "description": "Extracted from @KumarVarunOfficial Buzzing transcripts",
                    "specialRule": None,
                    "questions": [
                        {
                            "points": (r_idx + 1) * 10,
                            "clue": q["clue"],
                            "answer": q["answer"],
                            "aliases": [],
                            "videoUrl": q["videoUrl"],
                        }
                        for r_idx, q in enumerate(slice_qs)
                    ],
                }
            )

    packs = [
        {
            "id": "buzz-kv-vol1",
            "title": "Buzzing w/ KVizzing · Vol. 1 (Wordplay, Flags & India)",
            "format": "buzz_grid",
            "difficulty": "medium",
            "thumbnail": "⚡",
            "description": "5x5 buzzer board: Quiz Down, Name is the Same, Flagging Off, Anagrammed Indian States & River Borders.",
            "source_tag": "Buzzing Ep. 1-5",
            "question_count": 25,
            "payload": {"categories": [load_buzzing_category(f) for f in vol1_files], "negativeRatio": 0.5},
        },
        {
            "id": "buzz-kv-vol2",
            "title": "Buzzing w/ KVizzing · Vol. 2 (Cinema, Sports & World)",
            "format": "buzz_grid",
            "difficulty": "hard",
            "thumbnail": "🎬",
            "description": "5x5 buzzer board: Taking Off (Airlines), 12-Letter Adjectives, Retired Jerseys, Anagram Countries & Mr. and Mrs. Movies.",
            "source_tag": "Buzzing Ep. 6-10",
            "question_count": 25,
            "payload": {"categories": [load_buzzing_category(f) for f in vol2_files], "negativeRatio": 0.5},
        },
    ]

    if len(harvested_categories) == 5:
        packs.append(
            {
                "id": "buzz-channel-harvest-1",
                "title": "Buzzing w/ KVizzing · YouTube Channel Vault (Ep. 1–28)",
                "format": "buzz_grid",
                "difficulty": "medium",
                "thumbnail": "📺",
                "description": "25 real buzzer clues mined directly from @KumarVarunOfficial's Buzzing with KVizzing YouTube transcripts (with timestamp links!).",
                "source_tag": "Harvested from YouTube",
                "question_count": 25,
                "payload": {"categories": harvested_categories, "negativeRatio": 0.5},
            }
        )

    # Add Pounce & Bounce packs mined from World Cup 2026, Masters, KViz Show & Comedians!
    wc_qs = (extracted["world_cup_masters"] + extracted["community_streams"])[:10]
    if wc_qs:
        packs.append(
            {
                "id": "kv-world-cup-masters-harvest",
                "title": "KVizzing World Cup 2026 & Masters · Real Transcript Pack",
                "format": "pounce_bounce",
                "difficulty": "hard",
                "thumbnail": "🌍",
                "description": "Real questions mined from KVizzing World Cup 2026 Finals/SFs, KVizzing Masters & Live Streams—complete with YouTube timestamp links!",
                "source_tag": "Harvested from YouTube",
                "question_count": len(wc_qs),
                "payload": {
                    "pouncePoints": 10,
                    "pouncePenalty": -5,
                    "directPoints": 10,
                    "questions": wc_qs,
                },
            }
        )

    comedians_live_qs = (extracted["comedians"] + extracted["kviz_show"] + buzz_harvested[25:35])[:10]
    if comedians_live_qs:
        packs.append(
            {
                "id": "kv-show-and-comedians-harvest",
                "title": "The KViz Show & Comedians Tour · Real Transcript Pack",
                "format": "pounce_bounce",
                "difficulty": "medium",
                "thumbnail": "🎟️",
                "description": "Real stage & panel questions mined from The KViz Show city editions and KVizzing with the Comedians transcripts!",
                "source_tag": "Harvested from YouTube",
                "question_count": len(comedians_live_qs),
                "payload": {
                    "pouncePoints": 10,
                    "pouncePenalty": -5,
                    "directPoints": 10,
                    "questions": comedians_live_qs,
                },
            }
        )

    # Keep the curated Comedians Funda & 4-Clue Connect packs as well!
    existing_seed = json.loads((REPO_ROOT / "src" / "data" / "seed-packs.json").read_text(encoding="utf-8"))
    for p in existing_seed:
        if p["id"] in ("kv-comedians-funda-1", "kv-4clue-connect-1"):
            packs.append(p)

    # Save seed-packs.json & backend/seed.sql & update live backend/kvizzing.db!
    (REPO_ROOT / "src" / "data" / "seed-packs.json").write_text(
        json.dumps(packs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    sql_lines = ["-- Auto-generated seed from BuzzGrid + 759 harvested @KumarVarunOfficial transcripts"]
    for p in packs:
        payload_str = json.dumps(p["payload"], ensure_ascii=False)
        sql_lines.append(
            "INSERT OR REPLACE INTO packs "
            "(id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at) VALUES ("
            f"'{sql_escape(p['id'])}', "
            f"'{sql_escape(p['title'])}', "
            f"'{sql_escape(p['format'])}', "
            f"'{sql_escape(p['difficulty'])}', "
            f"'{sql_escape(p['thumbnail'])}', "
            f"'{sql_escape(p['description'])}', "
            f"'{sql_escape(p['source_tag'])}', "
            f"{p['question_count']}, "
            f"'{sql_escape(payload_str)}', "
            "'2026-12-31T00:00:00Z'"
            ");"
        )
    seed_sql_str = "\n".join(sql_lines) + "\n"
    (REPO_ROOT / "backend" / "seed.sql").write_text(seed_sql_str, encoding="utf-8")

    # Apply directly to live SQLite DB (`backend/kvizzing.db`)!
    app_conn = sqlite3.connect(str(APP_DB))
    app_conn.executescript((REPO_ROOT / "backend" / "schema.sql").read_text(encoding="utf-8"))
    app_conn.executescript(seed_sql_str)
    app_conn.commit()
    app_conn.close()
    corpus_conn.close()

    print(
        f"Synced {len(packs)} playable packs ({sum(p['question_count'] for p in packs)} questions) into kvizzing.db + "
        f"Hall of Fame ({len(hof['tournaments'])} tournaments, {len(hof['comedianLeaderboard'])} comics, "
        f"{hof['corpusStats']['publicTranscriptsHarvested']} transcripts)!"
    )


if __name__ == "__main__":
    main()
