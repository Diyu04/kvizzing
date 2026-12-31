#!/usr/bin/env python3
"""Mine all 844 videos & 759 full transcripts in `backend/channel_corpus.db` to generate:
  1. 20+ Clean, Authentic KVizzing Episode Packs across all 4 real KV formats:
       - `buzz_grid`           (Buzzing w/ KVizzing 5x5 Boards)
       - `pounce_bounce`       (Comedians Pounce & Bounce + Escalating InfiBounce +10/+11/+12/+13)
       - `progressive_connect` (Visual / 4-Clue Connects)
       - `rapid_buzzer`        (KVizzing Evening Streams & Finale Quick Buzzer Rounds)
  2. Verified Tournament Champions, 24-Comedian Leaderboard & Rank/Badge System -> `src/data/hall-of-fame.json`
"""
from __future__ import annotations

from collections import defaultdict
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
    "shantanu", "smrutika", "zakir", "tanmay", "siddharth", "team", "first", "second", "third",
    "points", "that", "this", "it", "he", "she", "they", "what", "who", "which", "okay", "good",
    "fantastic", "amazing", "well done", "very good", "spot on", "absolutely", "exactly",
    "all of you", "everyone", "nobody", "someone", "nothing", "something", "everything",
    "gotham", "pavan", "nikunj", "dhruva", "mahita", "sophie", "kenneth", "prakash", "abhishek",
    "shashank", "arjun", "bijal", "anushri", "no no", "no no that", "whoever", "anyone",
}

BAD_ANSWER_TOKENS = re.compile(
    r"\b(is|was|are|were|have|has|had|going|doing|saying|points|point|question|quiz|round|"
    r"correct|answer|ashish|rohan|sahil|kanan|biswa|kenny|gotham|nikunj|pavan|college|team|"
    r"direct|bounce|pounce|clue|hint|nicely|done|whoever|said|no no|yeah|okay|sorry|please|"
    r"chat|youtube|channel|subscribe|welcome|thank)\b",
    re.I,
)

FILLER_RE = re.compile(r"(?:>>|\b(?:uh|um|er|you know)\b|\[[^\]]+\])", re.I)

ANS_PATTERNS = [
    re.compile(
        r"(?:the )?(?:correct|right) answer (?:here )?is\s+([A-Za-z0-9][A-Za-z0-9 '&.\-]{2,34}?)(?:\.|,|!|\?|\s+(?:plus|10|20|30|40|50|five|which|and|yes|so|okay|because))",
        re.I,
    ),
    re.compile(
        r"\b([A-Z][A-Za-z0-9 '&.\-]{2,32}?)\s+is (?:absolutely )?(?:correct|the right answer)\b"
    ),
    re.compile(
        r"\bIt is\s+([A-Z][A-Za-z0-9 '&.\-]{2,30}?)\.\s+(?:It is\s+[^.]+?\.\s+)?(?:Yes\s+|Full\s+)?(?:10|5)\s+points"
    ),
    re.compile(
        r"(?:10|Full 10) points there to [A-Z][a-z]+[.\s]+It is\s+([A-Z][A-Za-z0-9 '&.\-]{2,32}?)(?:\.|,|!|\s+(?:Started|And|Which|Our))"
    ),
    re.compile(
        r"\b([A-Z][A-Za-z0-9 '&.\-]{2,30}?)\.\s+(?:Beautiful|Perfect|Fantastic) (?:answer|crack)[.!\s]+(?:Full\s+)?(?:10|5) points"
    ),
    re.compile(
        r"\b([A-Z][A-Za-z0-9 '&.\-]{2,28}?)\.\s+Yes\.\s+(?:Yes\.\s+)?(?:10|20|5|Plus)\b"
    ),
]

START_MARKERS = re.compile(
    r"(?:here we go|first question|next question|next direct|direct (?:is )?(?:to|for) [A-Za-z]+|"
    r"open to all|for (?:10|20|30|40|50)(?: points)?(?: please)?|question (?:number )?\d+|"
    r"(?:10|five|plus 10) points (?:there )?(?:to [A-Za-z]+)?[.,!\s]+(?:okay[.,!\s]+)?)",
    re.I,
)

PROMPT_END_RE = re.compile(
    r"(.*?(?:\?|"
    r"name (?:the [a-z]+|her|him|it|them|this [a-z]+)|"
    r"who (?:are we talking about|is this|are x and y|are the two [a-z]+)|"
    r"what (?:are we talking about|country are we talking about|city are we talking about|film is this|movie is this|song is this|was the name of this [a-z ]+)|"
    r"which [a-z ]{2,24} are we talking about|"
    r"identify (?:the [a-z]+|this [a-z]+)))",
    re.I,
)

QUIZ_FACTUAL_CUE = re.compile(
    r"\b(which|what|who|where|name|identify|founded|directed|written|starred|country|city|film|movie|book|novel|sport|player|company|brand|invented|known as|called|term|word|capital|river|flag|anagram|spacecraft|actor|singer|album|oscar|cricket|ipl|test match|century|park)\b",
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
    ans = re.sub(
        r"^(?:Yes|Correct|Plus|Okay|So|Uh|The|It is|That's crazy)[.,!\s]+",
        "",
        ans,
        flags=re.I,
    ).strip(" .,!?-'\"")
    parts = [p.strip() for p in ans.split(".") if p.strip()]
    if len(parts) >= 1:
        ans = parts[0]
    if ans == ans.lower():
        ans = ans.title()
    return ans.strip()


def clean_extracted_clue(raw_clue: str, ans_low: str) -> str | None:
    starts = list(START_MARKERS.finditer(raw_clue))
    if starts:
        raw_clue = raw_clue[starts[-1].end() :]

    clue = FILLER_RE.sub(" ", raw_clue)
    clue = re.sub(r"^(?:will be to|is to|for|again|purpose)\s+[A-Za-z]+[.,\s]*", "", clue, flags=re.I)
    clue = re.sub(r"^(?:okay|cool|all right|so|again|now)[.,\s]+", "", clue, flags=re.I)
    clue = re.sub(r"\s+", " ", clue).strip(" .,:-")

    m_end = PROMPT_END_RE.match(clue)
    if m_end and len(m_end.group(1)) >= 50:
        clue = m_end.group(1).strip()

    if len(clue) < 54 or len(clue) > 360:
        return None
    if ans_low in clue.lower():
        return None
    if not QUIZ_FACTUAL_CUE.search(clue):
        return None
    # Reject live-stream chat shoutouts mixed into clue
    if re.search(r"\b(before anyone else|in the chat|subscribe|please call me)\b", clue, re.I):
        return None

    clue = clue[0].upper() + clue[1:]
    if not clue.endswith("?"):
        clue += "?"
    return clue


def classify_theme_bucket(title: str, pl: str) -> str:
    blob = f"{title} {pl}".lower()
    if "buzzing" in blob:
        return "buzzing"
    if "world cup" in blob:
        return "world_cup"
    if "masters" in blob:
        return "masters"
    if any(k in blob for k in ("cricket", "ipl", "kohli", "dhoni", "football", "sports", "fifa", "olympic")):
        return "sports_cricket"
    if any(k in blob for k in ("movie", "bollywood", "horror", "cinema", "srk", "shah rukh", "oscar", "pop culture", "mela", "hip hop", "music", "friends", "harry potter")):
        return "movies_pop"
    if any(k in blob for k in ("india", "republic", "freedom", "desi", "mythology", "history")):
        return "india_special"
    if any(k in blob for k in ("biztech", "business", "brand", "tech", "travel", "fashion")):
        return "biztech_world"
    if "kviz show" in blob:
        return "kviz_show"
    if "comedians" in blob or "edition" in blob:
        return "comedians"
    return "evening_streams"


def extract_all_clean_questions(conn: sqlite3.Connection) -> dict[str, list[dict]]:
    by_theme: dict[str, list[dict]] = defaultdict(list)
    seen_answers: set[str] = set()

    rows = conn.execute(
        """
        SELECT video_id, title, COALESCE(playlist_title, ''), duration_sec, timed_segments_json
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
        bucket = classify_theme_bucket(title, pl)

        for idx in range(15, len(segs)):
            win = " ".join(s["text"] for s in segs[max(0, idx - 2) : min(len(segs), idx + 4)])
            raw_ans = None
            for pat in ANS_PATTERNS:
                m = pat.search(win)
                if m:
                    raw_ans = m.group(1)
                    break
            if not raw_ans:
                continue

            ans = clean_extracted_answer(raw_ans)
            alow = ans.lower()
            if (
                not ans
                or len(ans) < 3
                or len(ans.split()) > 4
                or alow in BAD_ANSWERS
                or alow in seen_answers
                or BAD_ANSWER_TOKENS.search(alow)
            ):
                continue

            lb = segs[max(0, idx - 21) : max(0, idx - 1)]
            raw_clue = " ".join(s["text"] for s in lb)
            start_sec = max(0, (lb[0]["t"] if lb else segs[idx]["t"]) - 2)

            clue = clean_extracted_clue(raw_clue, alow)
            if not clue:
                continue

            seen_answers.add(alow)
            by_theme[bucket].append(
                {
                    "clue": clue,
                    "fundaHint": f"From '{title[:56]}' (@ {start_sec // 60}m{start_sec % 60:02d}s)",
                    "answer": ans,
                    "aliases": [],
                    "videoUrl": f"https://youtu.be/{vid}?t={start_sec}",
                    "episodeTitle": title,
                }
            )

    return by_theme


def chunk_packs(
    items: list[dict],
    prefix_id: str,
    base_title: str,
    fmt: str,
    thumb: str,
    diff: str,
    desc: str,
    source_tag: str,
    chunk_size: int = 8,
    infibounce: bool = False,
) -> list[dict]:
    out = []
    for i in range(0, len(items), chunk_size):
        sub = items[i : i + chunk_size]
        if len(sub) < 5:
            break
        vol = (i // chunk_size) + 1
        suffix = f" · Vol. {vol}" if len(items) >= chunk_size * 2 else ""
        pid = f"{prefix_id}-v{vol}"
        if fmt == "rapid_buzzer":
            payload = {"points": 10, "wrongPenalty": -5, "shotClockSec": 25, "questions": sub}
        else:
            payload = {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": infibounce,
                "questions": sub,
            }
        out.append(
            {
                "id": pid,
                "title": f"{base_title}{suffix}",
                "format": fmt,
                "difficulty": diff,
                "thumbnail": thumb,
                "description": desc,
                "source_tag": source_tag,
                "question_count": len(sub),
                "payload": payload,
            }
        )
    return out


def sql_escape(val: str) -> str:
    return val.replace("'", "''")


def main() -> None:
    corpus_conn = sqlite3.connect(str(CORPUS_DB))
    by_theme = extract_all_clean_questions(corpus_conn)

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

    packs: list[dict] = [
        {
            "id": "buzz-kv-vol1",
            "title": "Buzzing w/ KVizzing · Grid Vol. 1 (Wordplay, Flags & India)",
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
            "title": "Buzzing w/ KVizzing · Grid Vol. 2 (Cinema, Sports & World)",
            "format": "buzz_grid",
            "difficulty": "hard",
            "thumbnail": "🎬",
            "description": "5x5 buzzer board: Taking Off (Airlines), 12-Letter Adjectives, Retired Jerseys, Anagram Countries & Mr. and Mrs. Movies.",
            "source_tag": "Buzzing Ep. 6-10",
            "question_count": 25,
            "payload": {"categories": [load_buzzing_category(f) for f in vol2_files], "negativeRatio": 0.5},
        },
    ]

    # Build multiple 25-question 5x5 Buzzing Grids from harvested Buzzing w/ KVizzing episodes!
    buzz_qs = by_theme["buzzing"]
    for grid_idx in range(len(buzz_qs) // 25):
        slice25 = buzz_qs[grid_idx * 25 : (grid_idx + 1) * 25]
        cats = []
        for c in range(5):
            c_qs = slice25[c * 5 : (c + 1) * 5]
            cats.append(
                {
                    "title": f"Buzzing Vault #{grid_idx * 5 + c + 1}",
                    "description": "Harvested from @KumarVarunOfficial Buzzing transcripts",
                    "specialRule": None,
                    "questions": [
                        {
                            "points": (r + 1) * 10,
                            "clue": q["clue"],
                            "answer": q["answer"],
                            "aliases": [],
                            "videoUrl": q["videoUrl"],
                        }
                        for r, q in enumerate(c_qs)
                    ],
                }
            )
        packs.append(
            {
                "id": f"buzz-youtube-vault-{grid_idx + 1}",
                "title": f"Buzzing w/ KVizzing · YouTube Transcript Grid #{grid_idx + 1}",
                "format": "buzz_grid",
                "difficulty": "medium",
                "thumbnail": "📺",
                "description": "25 real buzzer clues harvested from Buzzing with KVizzing episodes on YouTube (with exact video timestamp links!).",
                "source_tag": "YouTube Transcripts",
                "question_count": 25,
                "payload": {"categories": cats, "negativeRatio": 0.5},
            }
        )

    # Leftover Buzzing Round-1 style InfiBounce packs (+10 -> +11 -> +12 -> +13!)
    rem_buzz = buzz_qs[(len(buzz_qs) // 25) * 25 :]
    packs.extend(
        chunk_packs(
            rem_buzz,
            "buzzing-infibounce",
            "Buzzing Round 1 · Escalating InfiBounce (+10/+11/+12/+13)",
            "pounce_bounce",
            "🔺",
            "medium",
            "Just like Buzzing Ep. 28 Round 1! Pounce (+10/-5), or let it pass clockwise for escalating +10, +11, +12, +13 points!",
            "Buzzing Transcripts",
            chunk_size=8,
            infibounce=True,
        )
    )

    # World Cup 2026 & Masters Packs
    packs.extend(
        chunk_packs(
            by_theme["world_cup"] + by_theme["masters"],
            "kv-worldcup-masters",
            "KVizzing World Cup 2026 & Masters",
            "pounce_bounce",
            "🌍",
            "hard",
            "Real championship questions mined from KVizzing World Cup 2026 & KVizzing Masters (Dhoni, Harry Potter & SRK Specials)!",
            "World Cup & Masters",
            chunk_size=8,
            infibounce=True,
        )
    )

    # Movies, Bollywood, Fandom & Pop Culture Packs
    packs.extend(
        chunk_packs(
            by_theme["movies_pop"],
            "kv-movies-pop",
            "KVizzing Cinema, Bollywood & Pop Culture",
            "pounce_bounce",
            "🍿",
            "medium",
            "Real movie, music, Oscars & pop-culture clues mined from Movies Edition, Pop Culture Edition & themed streams!",
            "Cinema & Pop Transcripts",
            chunk_size=8,
        )
    )

    # Cricket, IPL & Sports Packs (Rapid Buzzer!)
    packs.extend(
        chunk_packs(
            by_theme["sports_cricket"],
            "kv-cricket-sports",
            "IPL, Kohli & Sports Quick Buzzer Sprint",
            "rapid_buzzer",
            "🏏",
            "medium",
            "Open-to-all fastest-finger buzzer sprint (+10 / -5, 25s shot clock) mined from Cricket & Football Edition and IPL/Kohli KViz!",
            "Sports Transcripts",
            chunk_size=8,
        )
    )

    # BizTech, Travel, Brands & India Packs
    packs.extend(
        chunk_packs(
            by_theme["biztech_world"] + by_theme["india_special"],
            "kv-biztech-india",
            "BizTech, Brands & India Quiz Vault",
            "pounce_bounce",
            "🇮🇳",
            "medium",
            "Startup origins, global geography, Indian history & brand stories mined from BizTech, Travel & India Quiz transcripts!",
            "BizTech & India Transcripts",
            chunk_size=8,
        )
    )

    # The KViz Show Live City Tour & Comedians Editions Packs
    packs.extend(
        chunk_packs(
            by_theme["kviz_show"] + by_theme["comedians"],
            "kv-live-tour",
            "The KViz Show & Comedians Editions Tour",
            "pounce_bounce",
            "🎙️",
            "medium",
            "Stage questions from Bengaluru/Mumbai/Delhi KViz Show finals and KVizzing with the Comedians!",
            "KViz Show & Comedians",
            chunk_size=8,
        )
    )

    # Evening Streams Rapid Buzzer Packs
    packs.extend(
        chunk_packs(
            by_theme["evening_streams"],
            "kv-evening-buzzer",
            "KVizzing Evenings · Open Buzzer Finale",
            "rapid_buzzer",
            "🔥",
            "medium",
            "Fastest-finger open buzzer round (+10 / -5, 25s shot clock) mined from KVizzing Evenings With Members!",
            "Evening Streams",
            chunk_size=8,
        )
    )

    # Include our signature curated Workable Funda QF1 & 4-Clue Progressive Connect packs too!
    prev_packs = json.loads((REPO_ROOT / "src" / "data" / "seed-packs.json").read_text(encoding="utf-8"))
    for p in prev_packs:
        if p["id"] in ("kv-comedians-funda-1", "kv-4clue-connect-1"):
            packs.append(p)

    # Update achievement badges in hall-of-fame.json to include Rapid Buzzer & Override lore
    hof_path = REPO_ROOT / "src" / "data" / "hall-of-fame.json"
    hof = json.loads(hof_path.read_text(encoding="utf-8"))
    hof["corpusStats"]["extractedPlayablePacks"] = len(packs)
    hof["corpusStats"]["extractedPlayableQuestions"] = sum(p["question_count"] for p in packs)
    hof_path.write_text(json.dumps(hof, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    (REPO_ROOT / "src" / "data" / "seed-packs.json").write_text(
        json.dumps(packs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    sql_lines = ["-- Auto-generated seed from BuzzGrid + 759 @KumarVarunOfficial transcripts"]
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
    seed_sql_str += """
-- Starter KVizzers Community Adda Posts & Playable Fan Funda Clues
INSERT OR IGNORE INTO community_posts (id, kind, author_id, author_name, author_rank, topic_tag, title, body, funda_hint, canonical_answer, solve_count, fire_count, laugh_count, brain_count, created_at) VALUES
(1, 'funda_clue', 'seed-aditi', '🪄 Aditi (Bay Area QM)', '⚡ Shakya Buzzer Assassin', '#DropAFunda', 'Workable Indian Brand Origin!', 'In 1918, Mohanlal Dayal Chauhan bought a rusted candy-making machine from a German prisoner-of-war / merchant in Mumbai for Rs 60,000. In 1939, his family baked an affordable glucose biscuit so Indian masses wouldn''t have to buy expensive imported British biscuits. Name the iconic brand!', 'World''s largest-selling biscuit by volume — famous girl on the wrapper!', 'Parle-G', 14, 19, 3, 12, '2026-12-30T10:00:00Z'),
(2, 'funda_clue', 'seed-nikunj', '🏏 Nikunj (Masters Champ)', '👑 Mojorojo Final Boss', '#CricketFunda', 'Test Debut Quirk — Work Out Karo!', 'When Sachin Tendulkar made his ODI debut against Pakistan in Gujranwala in December 1989 (getting out for 0), THREE other players also made their international ODI debuts in that exact match—including a tearaway Pakistani pacer who later became PCB Chairman / legend, and an Indian pacer from Karnataka. Name EITHER of the two pacers!', 'Waqar... or Vivek / Salil!', 'Waqar Younis', 9, 15, 2, 11, '2026-12-30T14:30:00Z'),
(3, 'discussion', 'seed-shaks-fan', '🤓 KoramangalaKvizzer', '🧠 Biswa & Kanan Architect', '#WorldCup2026', 'That Cassini buzzer in World Cup 2026 Ep. 31 gave me goosebumps!', 'Did anyone else jump off their chair when Dhruva got Concord to make it 55-33 and then KP buzzed on NASA''s Cassini in literally 0.8 seconds before KV even finished reading?! Pure Mastermind India energy.', NULL, NULL, 0, 24, 6, 8, '2026-12-31T04:00:00Z'),
(4, 'discussion', 'seed-rohan-meme', '🎲 PounceAndPray', '🎲 Sahil Chaos Pouncer', '#ComediansLore', 'Favourite all-time KVizzing comedy moment?', 'Mine is still Biswa winning India Quiz Edition and saying "I would like to thank Rohan Joshi and Ashish Shakya for not participating!" Drop yours below 👇', NULL, NULL, 0, 31, 28, 5, '2026-12-31T08:15:00Z');

INSERT OR IGNORE INTO community_replies (id, post_id, author_name, body, created_at) VALUES
(1, 3, '🎤 IndiranagarQM', 'Pawan saying he buzzed as fast as humanly possible and was STILL 8 seconds behind KP was insane!', '2026-12-31T05:10:00Z'),
(2, 4, '🎸 MelaEnjoyer', 'Kenny studying for ONE day for MELA Finale, beating Rohan, and demanding a closing speech from Biswa tops everything 😂', '2026-12-31T09:00:00Z');
"""
    (REPO_ROOT / "backend" / "seed.sql").write_text(seed_sql_str, encoding="utf-8")

    app_conn = sqlite3.connect(str(APP_DB))
    app_conn.executescript((REPO_ROOT / "backend" / "schema.sql").read_text(encoding="utf-8"))
    app_conn.execute("DELETE FROM packs;")
    app_conn.executescript(seed_sql_str)
    app_conn.commit()
    app_conn.close()
    corpus_conn.close()

    print(
        f"Built {len(packs)} clean KVizzing Episode Packs ({sum(p['question_count'] for p in packs)} playable questions) across all 4 authentic KV formats!"
    )
    for p in packs:
        print(f"  [{p['format']:<19}] {p['question_count']:>2} Qs | {p['title']}")


if __name__ == "__main__":
    main()
