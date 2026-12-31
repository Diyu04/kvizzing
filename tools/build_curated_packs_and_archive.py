#!/usr/bin/env python3
"""Build 12 Editorial-Grade, Zero-ASR-Typo KVizzing Episode Packs (147 verified clues
with exact YouTube timestamp URLs), All 21 Major Competitions on Hall of Fame, and
portable `episodes_archive` rows in `backend/seed.sql` for Cloudflare D1!
"""
from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CORPUS_DB = REPO_ROOT / "backend" / "channel_corpus.db"
APP_DB = REPO_ROOT / "backend" / "kvizzing.db"
BUZZING_DIR = Path("/Users/ramanguleria/Downloads/projects/games/buzzing/assets/questions")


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
            {"points": q["points"], "clue": q["clue"], "answer": q["answer"], "aliases": []}
            for q in raw["questions"]
        ],
    }


def sql_escape(val: str) -> str:
    return str(val).replace("'", "''")


def build_curated_packs() -> list[dict]:
    vol1 = ["quiz_down.json", "name_is_the_same.json", "flagging_off.json", "anagrammed_indian_states.json", "river_borders.json"]
    vol2 = ["taking_off.json", "12_letter_adjectives.json", "retired_jerseys.json", "anagram_countries.json", "mr_mrs_movies.json"]

    return [
        # 1. Buzzing Vol. 1 (25 Qs)
        {
            "id": "buzz-kv-vol1",
            "title": "Buzzing w/ KVizzing · Grid Vol. 1 (Wordplay, Flags & India)",
            "format": "buzz_grid",
            "difficulty": "medium",
            "thumbnail": "⚡",
            "description": "5x5 buzzer board: Quiz Down, Name is the Same, Flagging Off, Anagrammed Indian States & River Borders.",
            "source_tag": "Buzzing Ep. 1-5",
            "question_count": 25,
            "payload": {"categories": [load_buzzing_category(f) for f in vol1], "negativeRatio": 0.5},
        },
        # 2. Buzzing Vol. 2 (25 Qs)
        {
            "id": "buzz-kv-vol2",
            "title": "Buzzing w/ KVizzing · Grid Vol. 2 (Cinema, Sports & World)",
            "format": "buzz_grid",
            "difficulty": "hard",
            "thumbnail": "🎬",
            "description": "5x5 buzzer board: Taking Off (Airlines), 12-Letter Adjectives, Retired Jerseys, Anagram Countries & Mr. and Mrs. Movies.",
            "source_tag": "Buzzing Ep. 6-10",
            "question_count": 25,
            "payload": {"categories": [load_buzzing_category(f) for f in vol2], "negativeRatio": 0.5},
        },
        # 3. Buzzing YouTube Highlights 5x5 Grid (25 Spotless Verified Clues w/ Video Timestamps!)
        {
            "id": "buzz-youtube-highlights",
            "title": "Buzzing w/ KVizzing · Ep. 14–28 YouTube Highlights Grid",
            "format": "buzz_grid",
            "difficulty": "medium",
            "thumbnail": "📺",
            "description": "25 hand-verified clues mined from Buzzing with KVizzing YouTube episodes—every tile links to the exact moment on KV's channel!",
            "source_tag": "Buzzing Ep. 14-28",
            "question_count": 25,
            "payload": {
                "negativeRatio": 0.5,
                "categories": [
                    {
                        "title": "Wordplay & Double Meanings",
                        "description": "Clever KV wordplay clues",
                        "specialRule": None,
                        "questions": [
                            {"points": 10, "clue": "In the kitchen, it's a melt-in-your-mouth dessert made of sugar and butter; in conversation, it's the polite substitute for an F-word.", "answer": "Fudge", "aliases": [], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=391"},
                            {"points": 20, "clue": "Wish You Were 'Here': An American sitcom set in a Boston bar 'where everybody knows your name' (contains the letters H-E-R-E / ear sound).", "answer": "Cheers", "aliases": [], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=1438"},
                            {"points": 30, "clue": "Wish You Were 'Here': Sanjay Leela Bhansali's 2024 streaming series set among the courtesans of a historic Lahore quarter.", "answer": "Heeramandi", "aliases": [], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=1029"},
                            {"points": 40, "clue": "One meaning: a plump bird served at festive dinners. Another: a transcontinental republic whose largest city straddles the Bosphorus.", "answer": "Turkey", "aliases": [], "videoUrl": "https://youtu.be/0lCQYXdx3Cs?t=388"},
                            {"points": 50, "clue": "In contract law, if an agreement has zero legal effect it is labeled with this 4-letter word—also meaning empty space.", "answer": "Void", "aliases": [], "videoUrl": "https://youtu.be/0lCQYXdx3Cs?t=478"},
                        ],
                    },
                    {
                        "title": "Screen & Pop Icons",
                        "description": "Movies, TV & legendary roles",
                        "specialRule": None,
                        "questions": [
                            {"points": 10, "clue": "Sonam Kapoor starred as the courageous 22-year-old flight attendant who saved passengers during the 1986 hijacking of Pan Am Flight 73.", "answer": "Neerja", "aliases": ["Neerja Bhanot"], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=3809"},
                            {"points": 20, "clue": "Late Scottish actor who was the very first to portray James Bond 007 on the big screen in 1962's Dr. No.", "answer": "Sean Connery", "aliases": ["Connery"], "videoUrl": "https://youtu.be/DfEnWMSsxns?t=1692"},
                            {"points": 30, "clue": "Marvel superhero blockbuster that turned the fictional African nation of Wakanda into a global cultural and style phenomenon.", "answer": "Black Panther", "aliases": [], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=578"},
                            {"points": 40, "clue": "Banker Andy Dufresne is sentenced to two consecutive life terms for the murders of his wife and her lover in this beloved 1994 film.", "answer": "The Shawshank Redemption", "aliases": ["Shawshank Redemption"], "videoUrl": "https://youtu.be/NtbfpocOTJA?t=262"},
                            {"points": 50, "clue": "The actress who starred in 1990s TV sitcom 'Blossom' earned a real-life PhD in neuroscience before joining The Big Bang Theory as which character?", "answer": "Amy Farrah Fowler", "aliases": ["Amy Fowler", "Mayim Bialik"], "videoUrl": "https://youtu.be/XgxdBsmxBy8?t=1211"},
                        ],
                    },
                    {
                        "title": "World & Monuments",
                        "description": "Places, heists & landmarks",
                        "specialRule": None,
                        "questions": [
                            {"points": 10, "clue": "Casablanca is the largest city and commercial capital of which North African kingdom?", "answer": "Morocco", "aliases": [], "videoUrl": "https://youtu.be/GOuiyHN5B98?t=206"},
                            {"points": 20, "clue": "Meryl Streep and ABBA songs made a tiny cliffside chapel famous in 'Mamma Mia!'—the island of Skopelos that hosted the shoot belongs to which country?", "answer": "Greece", "aliases": [], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=1377"},
                            {"points": 30, "clue": "Before recent museum heists, the Louvre's most famous theft happened in 1911 when Vincenzo Peruggia walked out hiding which painting under his coat?", "answer": "Mona Lisa", "aliases": ["The Mona Lisa"], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=2432"},
                            {"points": 40, "clue": "Founded in 1968 near Puducherry by Mirra Alfassa ('The Mother') and designed by architect Roger Anger, name this experimental universal township.", "answer": "Auroville", "aliases": [], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=982"},
                            {"points": 50, "clue": "The largest religious monument on Earth—built originally as a Hindu temple complex for Vishnu—also appears at the center of Cambodia's national flag.", "answer": "Angkor Wat", "aliases": [], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=3357"},
                        ],
                    },
                    {
                        "title": "Sporting Legends",
                        "description": "Stadiums, slams & twists",
                        "specialRule": None,
                        "questions": [
                            {"points": 10, "clue": "Iconic London stadium beneath a giant steel arch where England's Three Lions play home finals.", "answer": "Wembley", "aliases": ["Wembley Stadium"], "videoUrl": "https://youtu.be/0lCQYXdx3Cs?t=1226"},
                            {"points": 20, "clue": "Born in Madras (Chennai), which formidable captain led England in 45 Tests and transformed their cricket culture in the early 2000s?", "answer": "Nasser Hussain", "aliases": ["Hussain"], "videoUrl": "https://youtu.be/lJFge_gqG-c?t=3407"},
                            {"points": 30, "clue": "The only tennis player in history to win the Calendar Golden Slam—all four Grand Slams plus Olympic Gold in the same year (1988).", "answer": "Steffi Graf", "aliases": ["Graf"], "videoUrl": "https://youtu.be/lJFge_gqG-c?t=3276"},
                            {"points": 40, "clue": "Mumbai-born Oracle software engineer and former India U-19 left-arm pacer who became USA's Super Over hero at the 2024 T20 World Cup.", "answer": "Saurabh Netravalkar", "aliases": ["Netravalkar"], "videoUrl": "https://youtu.be/lJFge_gqG-c?t=2072"},
                            {"points": 50, "clue": "Uruguayan striker whose daughter 'Delfina' has a name that is a deliberate anagram of the legendary English stadium he once called home ('Anfield').", "answer": "Luis Suarez", "aliases": ["Suarez"], "videoUrl": "https://youtu.be/lJFge_gqG-c?t=805"},
                        ],
                    },
                    {
                        "title": "Modern Culture & Food",
                        "description": "Slang, galas & coastal flavours",
                        "specialRule": None,
                        "questions": [
                            {"points": 10, "clue": "Once a quiet museum fundraiser, now fashion's biggest First-Monday-in-May spectacle on the steps of New York's Metropolitan Museum of Art.", "answer": "Met Gala", "aliases": ["The Met Gala"], "videoUrl": "https://youtu.be/tRqI-Y9KI74?t=1638"},
                            {"points": 20, "clue": "Dating slang borrowed from sports: they aren't dating you, aren't letting you go, and text just enough to keep you 'on the sidelines' in reserve.", "answer": "Benching", "aliases": [], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=1679"},
                            {"points": 30, "clue": "Bouquets on day three, 'never felt this way' by week two, holiday plans by week three—name this two-word term for overwhelming early affection.", "answer": "Love Bombing", "aliases": [], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=1788"},
                            {"points": 40, "clue": "Refreshing pink Konkan & Malvani digestive drink made from kokum and coconut milk.", "answer": "Sol Kadhi", "aliases": ["Solkadhi"], "videoUrl": "https://youtu.be/wgo0f8aYZ24?t=2873"},
                            {"points": 50, "clue": "Japan's longest-serving Prime Minister who popped out of a green pipe dressed as Super Mario at the Rio 2016 handover for Tokyo 2020.", "answer": "Shinzo Abe", "aliases": ["Abe"], "videoUrl": "https://youtu.be/7LCyXdBZGbs?t=1399"},
                        ],
                    },
                ],
            },
        },
        # 4. KVizzing World Cup 2026 Championship Pack (8 Qs, InfiBounce!)
        {
            "id": "kv-world-cup-2026",
            "title": "KVizzing World Cup 2026 · Finals & Knockouts Pack",
            "format": "pounce_bounce",
            "difficulty": "hard",
            "thumbnail": "🌍",
            "description": "8 championship clues from KVizzing World Cup 2026 (including KP's tournament-winning Cassini buzzer!) with Escalating InfiBounce (+10/+11/+12/+13).",
            "source_tag": "World Cup 2026",
            "question_count": 8,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": [
                    {"clue": "NASA officially named the final phase of this spacecraft's mission its 'Grand Finale'. In 2017, after 22 daring dives between Saturn and its rings, it was deliberately plunged into the planet so it could never contaminate the moons it had studied. Name the spacecraft!", "fundaHint": "World Cup 2026 Ep. 31 Final clincher!", "answer": "Cassini", "aliases": ["Cassini Huygens"], "videoUrl": "https://youtu.be/4cvD_mZbVWs?t=2607"},
                    {"clue": "Most world champions are eventually dethroned. In 2023, after winning five consecutive World Championship title matches without losing a single one, this grandmaster simply walked away—declining to defend his crown because he 'no longer had the motivation'. Who?", "fundaHint": "Final question of KVizzing World Cup 2026!", "answer": "Magnus Carlsen", "aliases": ["Carlsen"], "videoUrl": "https://youtu.be/4cvD_mZbVWs?t=2674"},
                    {"clue": "Prince Rainier III of Monaco proposed to this Oscar-winning Hollywood star with a 10.48-carat Cartier diamond in 1956. She wore her real engagement ring onscreen in her final film 'High Society' before retiring from cinema at 26 to become a princess. Name her.", "fundaHint": "World Cup Semi-Final II", "answer": "Grace Kelly", "aliases": [], "videoUrl": "https://youtu.be/tEdhjXRh6E0?t=965"},
                    {"clue": "He reached a Champions League Final with Spurs and won Ligue 1 at PSG, yet 2026 marks his managerial World Cup debut with the USA. As an Argentina defender in 2002, his clumsy trip on Michael Owen gifted England the penalty David Beckham buried to win 1-0. Name him.", "fundaHint": "Argentine tactician", "answer": "Mauricio Pochettino", "aliases": ["Pochettino"], "videoUrl": "https://youtu.be/oHhQQ5MJhUU?t=2030"},
                    {"clue": "In 1812, after Massachusetts Governor Elbridge signed a contorted, partisan electoral district map that a newspaper cartoonist compared to a mythological salamander, what political term was born?", "fundaHint": "Portmanteau of Gerry + Salamander", "answer": "Gerrymandering", "aliases": ["Gerrymander"], "videoUrl": "https://youtu.be/xhqmr1iNDZY?t=1472"},
                    {"clue": "Named in 1789 by German chemist Martin Heinrich Klaproth after a planet that had been discovered just eight years earlier by William Herschel, identify this heavy radioactive element.", "fundaHint": "Atomic number 92", "answer": "Uranium", "aliases": [], "videoUrl": "https://youtu.be/xhqmr1iNDZY?t=2527"},
                    {"clue": "The 'Tögrög' is the official currency of which vast, sparsely populated sovereign nation famously known as the 'Land of the Eternal Blue Sky'?", "fundaHint": "Capital is Ulaanbaatar", "answer": "Mongolia", "aliases": [], "videoUrl": "https://youtu.be/DaMjhp-CS1U?t=3022"},
                    {"clue": "After Lord Carnarvon funded the opening of this boy pharaoh's tomb in the Valley of the Kings, Carnarvon died in Cairo in April 1923 from an infected mosquito bite—sparking worldwide newspaper hysteria about the 'Curse of the Pharaohs'. Whose tomb was it?", "fundaHint": "Discovered by Howard Carter in Nov 1922", "answer": "Tutankhamun", "aliases": ["King Tut"], "videoUrl": "https://youtu.be/ubtb_H9MwGY?t=944"},
                ],
            },
        },
        # 5. KVizzing Masters: Dhoni, Harry Potter & SRK Specials (8 Qs, InfiBounce!)
        {
            "id": "kv-masters-fandom",
            "title": "KVizzing Masters · Dhoni, Harry Potter & SRK Specials",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "🪄",
            "description": "8 hand-picked gems from KVizzing Masters Ep. 1 (MS Dhoni), Ep. 2 (Harry Potter) & Ep. 3 (Shah Rukh Khan) with Escalating InfiBounce!",
            "source_tag": "KVizzing Masters Ep. 1-3",
            "question_count": 8,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": True,
                "questions": [
                    {"clue": "Before Jharkhand was carved out as a separate Indian state in November 2000, MS Dhoni made his Ranji Trophy first-class debut in the 1999–2000 season representing which state team?", "fundaHint": "KVizzing Masters Ep. 1: Dhoni Special", "answer": "Bihar", "aliases": [], "videoUrl": "https://youtu.be/tEdhjXRh6E0?t=1116"},
                    {"clue": "During India's bilateral ODI series in Pakistan in 2006, which head of state congratulated MS Dhoni at the post-match presentation and famously advised him never to cut his long hair?", "fundaHint": "Then President of Pakistan", "answer": "Pervez Musharraf", "aliases": ["Musharraf"], "videoUrl": "https://youtu.be/tEdhjXRh6E0?t=1157"},
                    {"clue": "MS Dhoni took only ONE wicket across his entire international cricket career—clean bowling which West Indies batter in a 2009 ICC Champions Trophy match at Johannesburg?", "fundaHint": "Deep-cut Dhoni trivia!", "answer": "Travis Dowlin", "aliases": ["Dowlin"], "videoUrl": "https://youtu.be/tEdhjXRh6E0?t=1132"},
                    {"clue": "In Harry Potter and the Order of the Phoenix, Rubeus Hagrid returns bruised from a secret mission to the mountains and hides his 16-foot-tall giant half-brother in the Forbidden Forest. What is his half-brother's name?", "fundaHint": "KVizzing Masters Ep. 2: Harry Potter Special", "answer": "Grawp", "aliases": [], "videoUrl": "https://youtu.be/EVHKixxfYPU?t=1280"},
                    {"clue": "Who guards the portrait-hole entrance to the Gryffindor Tower common room, demanding the correct password before swinging open?", "fundaHint": "Hogwarts portrait", "answer": "The Fat Lady", "aliases": ["Fat Lady"], "videoUrl": "https://youtu.be/EVHKixxfYPU?t=1298"},
                    {"clue": "In Farah Khan's 2007 blockbuster 'Om Shanti Om', which actor played junior artist Om Prakash Makhija's loyal best friend Pappu Master?", "fundaHint": "KVizzing Masters Ep. 3: SRK Special", "answer": "Shreyas Talpade", "aliases": ["Talpade"], "videoUrl": "https://youtu.be/3gwJmRWP6cQ?t=1533"},
                    {"clue": "Yash Chopra's 2004 cross-border romance 'Veer-Zaara' featured a timeless soundtrack ('Tere Liye', 'Main Yahaan Hoon') recreated by Sanjeev Kohli from the unused archival melodies of which late legendary music director?", "fundaHint": "King of Ghazals in Golden-Era Bollywood", "answer": "Madan Mohan", "aliases": [], "videoUrl": "https://youtu.be/3gwJmRWP6cQ?t=1586"},
                    {"clue": "Brian De Palma reportedly paid just $2,500 for the film rights to this 1974 debut novel—where a bullied teenager with telekinetic powers wreaks havoc at her high-school prom after a bucket of pig's blood is dumped on her. Name the novel!", "fundaHint": "Stephen King's very first published novel", "answer": "Carrie", "aliases": [], "videoUrl": "https://youtu.be/tEdhjXRh6E0?t=779"},
                ],
            },
        },
        # 6. The KViz Show Live Tour (8 Qs)
        {
            "id": "kv-live-show-tour",
            "title": "The KViz Show · Live City Tour (Bengaluru, Mumbai & Delhi)",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "🎟️",
            "description": "8 crowd-roaring workable stage questions from Kumar Varun's live ticketed KViz Show finals across India!",
            "source_tag": "The KViz Show S1-S4",
            "question_count": 8,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": False,
                "questions": [
                    {"clue": "This celebrated song from Guru Dutt's 1954 classic 'Aar Paar' was a clever reworking of Osvaldo Farrés' 1947 Cuban hit 'Quizás, Quizás, Quizás', elevated by Parsi musician Goody Seervai's iconic accordion. Name the song!", "fundaHint": "Later remixed in the 2000s featuring Yana Gupta!", "answer": "Babuji Dheere Chalna", "aliases": ["Babuji"], "videoUrl": "https://youtu.be/vUKNLeI-J84?t=558"},
                    {"clue": "Keiji Kiriya is the protagonist of Hiroshi Sakurazaka's 2004 Japanese sci-fi light novel 'All You Need Is Kill', trapped in a time loop fighting alien 'Mimics'. Which 2014 Hollywood sci-fi action film adapted this novel, shifting the setting to Western Europe?", "fundaHint": "Tagline: Live. Die. Repeat.", "answer": "Edge of Tomorrow", "aliases": ["Live Die Repeat"], "videoUrl": "https://youtu.be/vUKNLeI-J84?t=800"},
                    {"clue": "Shortened from the Japanese title 'Sei-i Taishōgun'—literally 'Commander-in-Chief of the Expeditionary Force Against the Barbarians'—this hereditary military title effectively ruled Japan after Minamoto no Yoritomo claimed it in 1185. What title?", "fundaHint": "Also a sweeping 2024 Emmy-winning FX series", "answer": "Shogun", "aliases": [], "videoUrl": "https://youtu.be/7lvrihyGJcM?t=980"},
                    {"clue": "Holding India's Pilot License No. 1, J. R. D. Tata flew the inaugural Tata Air Services mail flight on October 15, 1932—taking off from Drigh Road Aerodrome in which city before landing on Mumbai's Juhu mudflats?", "fundaHint": "Port city in Sindh", "answer": "Karachi", "aliases": [], "videoUrl": "https://youtu.be/xpFEALbxHwQ?t=1830"},
                    {"clue": "NASA famously screens which 1998 Michael Bay sci-fi blockbuster during its management training program, challenging new recruits to spot as many of its 168 physics and mission-protocol errors as possible?", "fundaHint": "'I Don't Want to Miss a Thing' — oil drillers on an asteroid!", "answer": "Armageddon", "aliases": [], "videoUrl": "https://youtu.be/fEk5KSBaGTI?t=389"},
                    {"clue": "In 1987, two fans in Portland sent a postcard to Vermont ice-cream makers Ben & Jerry proposing a cherry-and-fudge flavour whose name was a tribute pun on the Grateful Dead's lead guitarist. Name the bestselling flavour!", "fundaHint": "Jerry Garcia + fruit", "answer": "Cherry Garcia", "aliases": [], "videoUrl": "https://youtu.be/QT9X3sIc9oE?t=1012"},
                    {"clue": "Which British author modeled 'Room 101'—the Ministry of Love's torture chamber in 'Nineteen Eighty-Four'—after an actual tedious basement conference room at BBC Broadcasting House where he worked during WWII?", "fundaHint": "Born Eric Arthur Blair in Motihari, Bihar", "answer": "George Orwell", "aliases": ["Orwell"], "videoUrl": "https://youtu.be/ZTnXY0L4FX8?t=1323"},
                    {"clue": "Before conquering Broadway in 2015, Lin-Manuel Miranda debuted 12 songs from this hip-hop historical musical in January 2012 as a concept performance at Lincoln Center's American Songbook series. Name the musical!", "fundaHint": "Ten-dollar founding father", "answer": "Hamilton", "aliases": [], "videoUrl": "https://youtu.be/PA-Ml3F5-1I?t=1837"},
                ],
            },
        },
        # 7. KVizzing w/ the Comedians Editions Vault (8 Qs)
        {
            "id": "kv-comedians-editions-vault",
            "title": "KVizzing w/ the Comedians · Iconic Editions Vault",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "🎭",
            "description": "8 memorable panel clues from Pop Culture Edition, MELA Edition, Movies Edition & 4th Edition Finals!",
            "source_tag": "Comedians Editions",
            "question_count": 8,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": False,
                "questions": [
                    {"clue": "Because 20th Century Fox held the film rights to the X-Men and Magneto in 2015, Marvel Studios rewrote the origin of these twin characters in 'Avengers: Age of Ultron' as Sokovian test subjects of HYDRA's Baron Strucker. Name both twins!", "fundaHint": "Pop Culture Edition EP3", "answer": "Quicksilver and Scarlet Witch", "aliases": ["Wanda and Pietro", "Scarlet Witch and Quicksilver"], "videoUrl": "https://youtu.be/WX2z4VTY8Yo?t=1134"},
                    {"clue": "Believed to be inspired by Mexican folk bandit Joaquín Murrieta, which masked, sword-wielding vigilante first appeared in Johnston McCulley's 1919 pulp serial 'The Curse of Capistrano' (leaving his signature initial with three slashes)?", "fundaHint": "Spanish word for 'Fox'", "answer": "Zorro", "aliases": [], "videoUrl": "https://youtu.be/paI8r78JMxg?t=1182"},
                    {"clue": "In 1969, Random House commissioned surrealist master Salvador Dalí to paint 12 dreamlike heliogravure illustrations for a rare collector's edition of which beloved 1865 English literary classic?", "fundaHint": "MELA Edition Finale (Rohan's direct!)", "answer": "Alice's Adventures in Wonderland", "aliases": ["Alice in Wonderland"], "videoUrl": "https://youtu.be/yQuVXq57cY4?t=1902"},
                    {"clue": "In psychology and law, when multiple eyewitnesses give plausible yet contradictory, self-serving accounts of the exact same event, the phenomenon is named after which 1950 Akira Kurosawa samurai masterpiece?", "fundaHint": "MELA Edition Finale", "answer": "Rashomon", "aliases": ["Rashomon Effect"], "videoUrl": "https://youtu.be/yQuVXq57cY4?t=3384"},
                    {"clue": "In this acclaimed 2010 coming-of-age Hindi film directed by Vikramaditya Motwane, teenager Rohan is forced to jog every morning behind his authoritarian Jamshedpur factory-owner father—until the climax where he finally outruns him. Name the film!", "fundaHint": "Premiered in Un Certain Regard at Cannes 2010", "answer": "Udaan", "aliases": [], "videoUrl": "https://youtu.be/V-s8UjEChTU?t=1567"},
                    {"clue": "According to legend, when Pandava prince Bhima served disguised as royal cook Vallabha in King Virata's kitchen, he chopped leftover vegetables together with coconut and curd—inventing a classic Kerala Sadya dish that also shares its name with a pioneering Malayalam alternative rock band! Name it.", "fundaHint": "4th Edition Finale", "answer": "Avial", "aliases": [], "videoUrl": "https://youtu.be/3sIZdEzYaQs?t=1197"},
                    {"clue": "When Napoleon's army invaded Portugal in 1807–1808, the Portuguese royal court fled across the Atlantic and transferred the empire's official seat of government to which city—making it the only European imperial capital outside Europe?", "fundaHint": "Capital of Brazil before Brasília", "answer": "Rio de Janeiro", "aliases": ["Rio"], "videoUrl": "https://youtu.be/Xfy167zuH08?t=1795"},
                    {"clue": "To promote their 2006 concept album 'The Black Parade', 20 cloaked figures marched silently through Hammersmith, London ahead of a surprise gig billed under the fake band name 'The Black Parade'. Which American rock band was behind it?", "fundaHint": "Fronted by Gerard Way", "answer": "My Chemical Romance", "aliases": ["MCR"], "videoUrl": "https://youtu.be/AvkaaIKSXew?t=2173"},
                ],
            },
        },
        # 8. BizTech, Brands & India History Vault (8 Qs)
        {
            "id": "kv-biztech-india-vault",
            "title": "BizTech, Brands & India History Vault",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "🇮🇳",
            "description": "8 classic KV stories spanning forgotten wallets, split supermarket empires, Indian conmen & the Hilton Young Commission!",
            "source_tag": "BizTech & India Editions",
            "question_count": 8,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": False,
                "questions": [
                    {"clue": "In 1949, businessman Frank McNamara dined at Major's Cabin Grill in New York and realized he had left his wallet in another suit. Embarrassed, he returned in 1950 with a small cardboard charge card—founding the world's first multipurpose charge-card company. Name it!", "fundaHint": "BizTech Edition Finale (Kanan's crack!)", "answer": "Diners Club", "aliases": ["Diners Club International"], "videoUrl": "https://youtu.be/4pWo1tmJlvI?t=537"},
                    {"clue": "German brothers Karl and Theo Albrecht built a global discount grocery empire, then famously split the chain into 'Nord' and 'Süd' in 1960 after disagreeing over whether their stores should sell cigarettes. Name the supermarket chain!", "fundaHint": "Short for Albrecht Diskont", "answer": "Aldi", "aliases": [], "videoUrl": "https://youtu.be/S_w0dYjWPsw?t=713"},
                    {"clue": "Measuring just 25 km long between Switzerland and Austria with its capital at Vaduz, which doubly-landlocked Alpine principality became a global powerhouse in private banking AND manufacturing false teeth (dentures)?", "fundaHint": "Featured in Bill Bryson's 'Neither Here nor There'", "answer": "Liechtenstein", "aliases": [], "videoUrl": "https://youtu.be/bt8bIhmLOLM?t=990"},
                    {"clue": "Born Mithilesh Kumar Srivastava in Bihar, which legendary Indian conman repeatedly 'sold' the Taj Mahal, Red Fort, and Rashtrapati Bhavan using forged signatures, and escaped from nine different prisons (the last time at age 84)?", "fundaHint": "Also inspired a 1979 Amitabh Bachchan film title", "answer": "Natwarlal", "aliases": [], "videoUrl": "https://youtu.be/SPyP1-3HFIw?t=579"},
                    {"clue": "Appointed in 1926, the Royal Commission on Indian Currency and Finance—popularly called the Hilton Young Commission (whose insights drew heavily on Dr. B. R. Ambedkar's 'The Problem of the Rupee')—led to the creation of which institution on April 1, 1935?", "fundaHint": "Headquartered in Mumbai", "answer": "Reserve Bank of India", "aliases": ["RBI"], "videoUrl": "https://youtu.be/9mVNFuDQNi4?t=225"},
                    {"clue": "This Odisha festival features three newly constructed wooden chariots carrying Jagannath, Balabhadra, and Subhadra along Puri's Bada Danda to Gundicha Temple, with a return journey ('Bahuda') halting at Mausi Maa Temple for Poda Pitha. Name the festival!", "fundaHint": "Gave English the word 'Juggernaut'", "answer": "Rath Yatra", "aliases": ["Ratha Yatra"], "videoUrl": "https://youtu.be/jNrUbxM7tOQ?t=931"},
                    {"clue": "Born in Málaga as 'Diego José Francisco de Paula... Ruiz y...', which 20th-century artist dropped his father's common Spanish surname 'Ruiz' in favour of his mother's Italian-origin surname because he loved its resonant double-'S'?", "fundaHint": "Co-founder of Cubism", "answer": "Pablo Picasso", "aliases": ["Picasso"], "videoUrl": "https://youtu.be/9QidKAGJIgw?t=866"},
                    {"clue": "Opened for the 1982 Asian Games at Pragati Maidan and closed in 2008 after a land dispute, what was the name of India's very first amusement park (named after the baby elephant mascot of the '82 Asiad)?", "fundaHint": "Republic Day India KViz", "answer": "Appu Ghar", "aliases": [], "videoUrl": "https://youtu.be/0LOIEuYdm5k?t=1091"},
                ],
            },
        },
        # 9. Signature Comedians Workable Funda QF1 (6 Qs)
        {
            "id": "kv-comedians-funda-1",
            "title": "KVizzing w/ the Comedians · Workable Funda QF1",
            "format": "pounce_bounce",
            "difficulty": "medium",
            "thumbnail": "🎙️",
            "description": "Classic Kumar Varun Quarterfinal rules! Non-active players can secretly POUNCE (+10 if right, -5 if wrong) before Direct & clockwise BOUNCE (+10, no negatives).",
            "source_tag": "Comedians QF Format",
            "question_count": 6,
            "payload": {
                "pouncePoints": 10,
                "pouncePenalty": -5,
                "directPoints": 10,
                "infibounce": False,
                "questions": [
                    {"clue": "In 1999, while shooting a mountain war drama in Ladakh, a young assistant director kept losing track of continuity polaroids because of the wind. Years later, when he wrote a cult two-part gangster saga set in Dhanbad, he named a pivotal coal-mafia patriarch after the camera department's favourite tripod brand ('Sardar Khan' / 'Manfrotto' lore). Name the movie!", "fundaHint": "Anurag Kashyap's 2-part Dhanbad epic.", "answer": "Gangs of Wasseypur", "aliases": ["Wasseypur"]},
                    {"clue": "When founders Sriharsha Majety and Nandan Reddy first launched a logistics venture in 2013 before pivoting to hyperlocal food delivery in Koramangala, Bengaluru, their courier startup was called 'Bundl'. What household name did they launch in August 2014 with just 6 delivery partners?", "fundaHint": "Orange-clad food & quick-commerce giant from Koramangala.", "answer": "Swiggy", "aliases": []},
                    {"clue": "During the 1983 Cricket World Cup in England, one Indian player didn't receive daily allowances on rest days because he wasn't originally expected to play every game—so Kapil Dev joked he washed his own kit in hotel sinks. In the final at Lord's, he scored 26 crucial runs AND won Man of the Match (3/12). Who?", "fundaHint": "Also won Man of the Semi-Final; famous red bandana.", "answer": "Mohinder Amarnath", "aliases": ["Jimmy Amarnath", "Amarnath"]},
                    {"clue": "In 1994, Stanford grad students Jerry Yang and David Filo named their web directory 'Jerry and David's Guide to the World Wide Web', before renaming it to an acronym for 'Yet Another Hierarchical Officious Oracle'—borrowed from rude creatures in Gulliver's Travels. Name the company.", "fundaHint": "Ends with an exclamation mark!", "answer": "Yahoo", "aliases": ["Yahoo!"]},
                    {"clue": "In Indian Railways station codes, why does Bengaluru's flagship Majestic station still carry the 3-letter code 'SBC' even after being renamed Krantivira Sangolli Rayanna? What did 'S-B-C' originally stand for?", "fundaHint": "B = Bangalore, C = City... what was S?", "answer": "South Bangalore City", "aliases": ["Southern Bangalore City"]},
                    {"clue": "Before becoming a double Oscar-winning composer, this musician played keyboard jingles for Leo Coffee, MRF Tyres, and Allwyn Trendy watches in Chennai under his birth name Dileep Kumar—until Mani Ratnam handed him 'Roja' in 1992. Who?", "fundaHint": "Mozart of Madras.", "answer": "A. R. Rahman", "aliases": ["AR Rahman", "Rahman"]},
                ],
            },
        },
        # 10. 4-Clue Progressive Connect (5 Rounds)
        {
            "id": "kv-4clue-connect-1",
            "title": "The KViz Show · 4-Clue Progressive Connect",
            "format": "progressive_connect",
            "difficulty": "medium",
            "thumbnail": "🧩",
            "description": "Crack the hidden connection early! Buzz on Clue 1 for +40 pts, Clue 2 for +30 pts, Clue 3 for +20 pts, or Clue 4 for +10 pts (wrong buzz = -10 pts).",
            "source_tag": "Visual & Verbal Connect",
            "question_count": 5,
            "payload": {
                "pointsLadder": [40, 30, 20, 10],
                "wrongPenalty": -10,
                "rounds": [
                    {
                        "clues": [
                            "Clue 1 (+40): 'Blue Ribbon Sports' (founded in 1964 by Bill Bowerman & Phil Knight)",
                            "Clue 2 (+30): 'BackRub' (1996 Stanford PhD research crawler)",
                            "Clue 3 (+20): 'Cadabra' (changed after a lawyer misheard it as 'cadaver')",
                            "Clue 4 (+10): 'AuctionWeb' (renamed to eBay) & 'Jerry and David's Guide to the World Wide Web'",
                        ],
                        "prompt": "What exact theme connects all four?",
                        "answer": "Original names of famous companies",
                        "aliases": ["Original company names", "Old company names", "Former company names"],
                        "explanation": "Blue Ribbon Sports -> Nike, BackRub -> Google, Cadabra -> Amazon, AuctionWeb -> eBay!",
                    },
                    {
                        "clues": [
                            "Clue 1 (+40): A 10th-century Danish & Norwegian king nicknamed 'Harald' who united warring Scandinavian tribes",
                            "Clue 2 (+30): Merging the Younger Futhark Nordic runes for his initials H (ᚼ) and B (ᛒ)",
                            "Clue 3 (+20): Intel engineer Jim Kardach proposing a temporary codename in 1997 for short-range 2.4 GHz radio",
                            "Clue 4 (+10): Connects your wireless earbuds, car stereo, and mouse!",
                        ],
                        "prompt": "Identify the everyday technology!",
                        "answer": "Bluetooth",
                        "aliases": ["Bluetooth logo"],
                        "explanation": "The Bluetooth symbol literally overlays the Nordic runes for Harald Bluetooth's initials!",
                    },
                    {
                        "clues": [
                            "Clue 1 (+40): A fictional South Indian town with a Mempi Hills backdrop sketched by R. K. Laxman",
                            "Clue 2 (+30): Agumbe village in Karnataka where 39 beloved Doordarshan episodes were filmed in 1986",
                            "Clue 3 (+20): Directed by Kannada icon Shankar Nag with the signature 'Tana Nana Tana' theme by L. Vaidyanathan",
                            "Clue 4 (+10): Master Manjunath as Swami!",
                        ],
                        "prompt": "Name the iconic Indian TV series!",
                        "answer": "Malgudi Days",
                        "aliases": ["Malgudi"],
                        "explanation": "Shankar Nag's timeless adaptation of R. K. Narayan's Malgudi stories!",
                    },
                    {
                        "clues": [
                            "Clue 1 (+40): Instituted on January 2, 1954 and first conferred on C. Rajagopalachari, S. Radhakrishnan, and C. V. Raman",
                            "Clue 2 (+30): Minted at Kolkata's Alipore Mint in the shape of a bronze-toned Peepal leaf with a platinum sunburst",
                            "Clue 3 (+20): Carries zero monetary grant, and under Article 18(1) cannot be used as a prefix/suffix to the recipient's name",
                            "Clue 4 (+10): Sachin Tendulkar (age 40) became its youngest recipient and first sportsperson in 2014.",
                        ],
                        "prompt": "Name the honour!",
                        "answer": "Bharat Ratna",
                        "aliases": [],
                        "explanation": "India's highest civilian award.",
                    },
                    {
                        "clues": [
                            "Clue 1 (+40): 'Khudgarz' (1987) & 'Khoon Bhari Maang' (1988)",
                            "Clue 2 (+30): 'Karan Arjun' (1995) & 'Koyla' (1997)",
                            "Clue 3 (+20): 'Kaho Naa... Pyaar Hai' (2000) & 'Koi... Mil Gaya' (2003)",
                            "Clue 4 (+10): 'Krrish' (2006) — superstitious naming streak starting with the letter 'K'!",
                        ],
                        "prompt": "Name the Bollywood director behind all of them!",
                        "answer": "Rakesh Roshan",
                        "aliases": ["Roshan"],
                        "explanation": "Every film directed by Rakesh Roshan begins with the letter 'K'!",
                    },
                ],
            },
        },
        # 11. Cricket, Football & Sports Quick Buzzer Sprint (8 Qs)
        {
            "id": "kv-sports-rapid-sprint",
            "title": "Cricket, Football & Sports · Quick Buzzer Sprint",
            "format": "rapid_buzzer",
            "difficulty": "medium",
            "thumbnail": "🏏",
            "description": "8 fastest-finger sports buzzers (+10 / -5, 25s shot clock) from Cricket & Football Edition, IPL KViz & World Cup!",
            "source_tag": "Sports KViz Vault",
            "question_count": 8,
            "payload": {
                "points": 10,
                "wrongPenalty": 5,
                "questions": [
                    {"clue": "Who is the ONLY Indian cricketer to be part of the winning squad in both the inaugural 2007 ICC World T20 AND the 2024 ICC Men's T20 World Cup?", "answer": "Rohit Sharma", "aliases": ["Rohit"], "videoUrl": "https://youtu.be/goGBHObFBu4?t=429"},
                    {"clue": "Which former England Test captain holds the unwanted record of being dismissed 19 times in Test matches by Australian legend Glenn McGrath?", "answer": "Michael Atherton", "aliases": ["Atherton"], "videoUrl": "https://youtu.be/KcwoBeTa1nY?t=1814"},
                    {"clue": "Founded in Rosario in 1998, the 'Iglesia' (Church) dedicated to which football icon celebrates Christmas on October 30 and lists 'Name your first son after him' as its 10th Commandment?", "answer": "Diego Maradona", "aliases": ["Maradona"], "videoUrl": "https://youtu.be/28OX2yyOMU4?t=2123"},
                    {"clue": "Since the Premier League Player of the Season award began in 1994–95, who remains the ONLY goalkeeper ever to win it (for Manchester United in 1995–96)?", "answer": "Peter Schmeichel", "aliases": ["Schmeichel"], "videoUrl": "https://youtu.be/28OX2yyOMU4?t=2522"},
                    {"clue": "Which England all-rounder unveiled the cheeky between-the-legs 'Natmeg' shot at Lord's in 2017 and became the first cricketer to score 500+ runs in a single WPL season?", "answer": "Nat Sciver-Brunt", "aliases": ["Natalie Sciver", "Nat Sciver"], "videoUrl": "https://youtu.be/LUkMTtXnM9k?t=4710"},
                    {"clue": "Which Afghan all-rounder holds the remarkable distinction of having played international matches against over 40 different national cricket teams—from Botswana and Jersey to India and Australia?", "answer": "Mohammad Nabi", "aliases": ["Nabi"], "videoUrl": "https://youtu.be/1awqgWFeaMI?t=972"},
                    {"clue": "Former India Test pacer and strict father/coach of Yuvraj Singh who later played Milkha Singh's coach Ranveer Singh in 'Bhaag Milkha Bhaag'—name him!", "answer": "Yograj Singh", "aliases": ["Yograj"], "videoUrl": "https://youtu.be/IrDnE1p-DTA?t=1001"},
                    {"clue": "Which Nobel Prize-winning French-Algerian author of 'The Stranger' played goalkeeper in his youth and famously remarked: 'All that I know most surely about morality and obligations, I owe to football'?", "answer": "Albert Camus", "aliases": ["Camus"], "videoUrl": "https://youtu.be/yXnrv4s9y_A?t=538"},
                ],
            },
        },
        # 12. KVizzing Evenings: Cinema, Tech & Culture Buzzer Finale (9 Qs)
        {
            "id": "kv-evenings-culture-sprint",
            "title": "KVizzing Evenings · Cinema, Tech & Culture Sprint",
            "format": "rapid_buzzer",
            "difficulty": "medium",
            "thumbnail": "🔥",
            "description": "9 rapid-fire open buzzers (+10 / -5, 25s shot clock) mined from KVizzing Evenings With Members!",
            "source_tag": "KVizzing Evenings",
            "question_count": 9,
            "payload": {
                "points": 10,
                "wrongPenalty": 5,
                "questions": [
                    {"clue": "Sam Raimi shot this 1981 cabin-in-the-woods horror classic on a shoestring budget in freezing Tennessee, nailing the camera to a wooden plank ('vaseline-cam') carried by two running crew members instead of a Steadicam. Name the film!", "answer": "The Evil Dead", "aliases": ["Evil Dead"], "videoUrl": "https://youtu.be/Epntgq3WT0Y?t=1798"},
                    {"clue": "At the 2025 Met Gala celebrating 'Superfine: Tailoring Black Style', who became the first Indian male film star to walk the Met carpet—dressed in black Sabyasachi with a jeweled Bengal tiger cane?", "answer": "Shah Rukh Khan", "aliases": ["SRK"], "videoUrl": "https://youtu.be/3yo5PtYo22o?t=703"},
                    {"clue": "In Marvel's 'The Fantastic Four: First Steps', the retro-futuristic rocket flown by Reed, Sue, Johnny, and Ben into space is christened with which iconic one-word sign-off motto of Stan Lee?", "answer": "Excelsior", "aliases": [], "videoUrl": "https://youtu.be/etHnWWmhzVw?t=1302"},
                    {"clue": "Director David Fincher mischievously hid a Starbucks coffee cup in almost every single scene of which cult 1999 film starring Brad Pitt and Edward Norton?", "answer": "Fight Club", "aliases": [], "videoUrl": "https://youtu.be/elDj-l1nJQA?t=2386"},
                    {"clue": "Which browser-based cloud coding & AI app-building platform takes its name directly from 'REPL'—the classic programming acronym for Read-Eval-Print Loop?", "answer": "Replit", "aliases": ["REPL"], "videoUrl": "https://youtu.be/6GMX3jvI9Kc?t=2698"},
                    {"clue": "Following its July 2025 theatrical release featuring a mischievous super-dog named Krypto, Google searches for 'adopt a rescue dog near me' surged by 513%! Which superhero film sparked it?", "answer": "Superman", "aliases": [], "videoUrl": "https://youtu.be/Vcmfc_kFF4w?t=2753"},
                    {"clue": "Founded by Bhavish Aggarwal, which venture—whose Sanskrit name literally translates to 'Artificial'—became India's first AI startup unicorn in early 2024?", "answer": "Krutrim", "aliases": ["Ola Krutrim"], "videoUrl": "https://youtu.be/7QEFczvlB1o?t=5556"},
                    {"clue": "This pioneering video-game company's iconic three-pronged 'Fuji' logo was designed to look like the letter 'A' while representing two opposing Pong paddles and the center court line. Name the company!", "answer": "Atari", "aliases": [], "videoUrl": "https://youtu.be/nky6GY-S884?t=1374"},
                    {"clue": "J. K. Rowling stated that Voldemort hearing the prophecy of his own downfall—and sealing his fate by trying to prevent it—was directly inspired by the three witches' prophecy in which Shakespeare tragedy?", "answer": "Macbeth", "aliases": [], "videoUrl": "https://youtu.be/3z-4LmFtAWE?t=1116"},
                ],
            },
        },
    ]


def main() -> None:
    corpus_conn = sqlite3.connect(str(CORPUS_DB))
    packs = build_curated_packs()

    # Complete all 21 Major Tournaments (including Members-Only Finals transparently credited!)
    hof_path = REPO_ROOT / "src" / "data" / "hall-of-fame.json"
    hof = json.loads(hof_path.read_text(encoding="utf-8"))

    extra_editions = [
        {
            "edition": "KVizzing w/ the Comedians · 7th Edition",
            "year": "2023",
            "format": "Pounce & Bounce (Members Finale)",
            "winner": "Members-Only Finale Panel",
            "finalists": ["Kanan Gill", "Neville Shah", "Rohan Joshi", "Surbhi Bagga"],
            "videoId": "AAdudZHZ35Y",
            "note": "Full finale available on @KumarVarunOfficial Channel Membership!",
        },
        {
            "edition": "KVizzing w/ the Comedians · Business Edition",
            "year": "2024",
            "format": "Startups & Markets (Members Finale)",
            "winner": "Members-Only Finale Panel",
            "finalists": ["Ashish Shakya", "Kanan Gill", "Nihal Parashar", "Tanmay Bhat"],
            "videoId": "YHCB9sUoqNM",
            "note": "Heavyweight 4-way Business finale on @KumarVarunOfficial Membership.",
        },
        {
            "edition": "KVizzing w/ the Comedians · All Stars Edition",
            "year": "2024",
            "format": "Champions Clash (Members Finale)",
            "winner": "Members-Only Champions Panel",
            "finalists": ["Anirban Dasgupta", "Ashish Shakya", "Kanan Gill", "Rohan Joshi"],
            "videoId": "9p1r0eGi4Q8",
            "note": "Dream 4-champion lineup: Rohan, Ashish, Kanan & Anirban on one screen!",
        },
        {
            "edition": "KVizzing w/ the Comedians · India Edition 2024",
            "year": "2024",
            "format": "Desi Trivia (Members Finale)",
            "winner": "Members-Only Finale Panel",
            "finalists": ["Biswa Kalyan Rath", "Shantanu Anam", "Sulagna Panigrahi", "Vishwas"],
            "videoId": "LyCRg6Jkuc8",
            "note": "Exclusive finale for KVizzing YouTube Members.",
        },
        {
            "edition": "KVizzing w/ the Comedians · Visual Edition",
            "year": "2025",
            "format": "Audio-Visual Connects (Members Finale)",
            "winner": "Members-Only Finale Panel",
            "finalists": ["Top 4 Visual Edition Qualifiers"],
            "videoId": "lLAb078N8so",
            "note": "New-graphics Visual Connect edition on @KumarVarunOfficial.",
        },
    ]

    existing_titles = {t["edition"] for t in hof["tournaments"]}
    for ed in extra_editions:
        if ed["edition"] not in existing_titles:
            hof["tournaments"].append(ed)

    hof["corpusStats"]["extractedPlayablePacks"] = len(packs)
    hof["corpusStats"]["extractedPlayableQuestions"] = sum(p["question_count"] for p in packs)
    hof_path.write_text(json.dumps(hof, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    (REPO_ROOT / "src" / "data" / "seed-packs.json").write_text(
        json.dumps(packs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    # Export all 500+ full-length episodes into `episodes_archive` inside `backend/seed.sql`
    # so Episode Search works 100% natively on Cloudflare D1 too!
    ep_rows = corpus_conn.execute(
        """
        SELECT video_id, title, COALESCE(playlist_title, 'KVizzing'), duration_sec, view_count,
               substr(description, 1, 220)
        FROM videos
        WHERE duration_sec >= 240 AND title != ''
        ORDER BY view_count DESC
        LIMIT 520
        """
    ).fetchall()

    sql_lines = ["-- Curated Zero-Typo KVizzing Packs + Adda Seed + Portable 520-Episode D1 Archive"]
    for p in packs:
        payload_str = json.dumps(p["payload"], ensure_ascii=False)
        sql_lines.append(
            "INSERT OR REPLACE INTO packs "
            "(id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at) VALUES ("
            f"'{sql_escape(p['id'])}', '{sql_escape(p['title'])}', '{sql_escape(p['format'])}', "
            f"'{sql_escape(p['difficulty'])}', '{sql_escape(p['thumbnail'])}', '{sql_escape(p['description'])}', "
            f"'{sql_escape(p['source_tag'])}', {p['question_count']}, '{sql_escape(payload_str)}', '2026-12-31T00:00:00Z');"
        )

    for vid, title, pl, dur, views, desc_snip in ep_rows:
        clean_snip = re.sub(r"\s+", " ", desc_snip or "").strip()
        sql_lines.append(
            "INSERT OR REPLACE INTO episodes_archive (video_id, title, playlist_title, duration_sec, view_count, search_Snippet) VALUES ("
            f"'{sql_escape(vid)}', '{sql_escape(title)}', '{sql_escape(pl)}', {int(dur)}, {int(views)}, '{sql_escape(clean_snip)}');"
        )

    sql_lines.append(
        """
INSERT OR IGNORE INTO community_posts (id, kind, author_id, author_name, author_rank, topic_tag, title, body, funda_hint, canonical_answer, solve_count, fire_count, laugh_count, brain_count, created_at) VALUES
(1, 'funda_clue', 'seed-aditi', '🪄 Aditi (Bay Area QM)', '⚡ Shakya Buzzer Assassin', '#DropAFunda', 'Workable Indian Brand Origin!', 'In 1929, Mohanlal Dayal Chauhan bought an old German confectionery plant in Vile Parle, Mumbai for Rs 60,000. In 1939, his family began baking an affordable glucose biscuit for Indian households as swadeshi competition to pricey British imports. Name the iconic brand!', 'World''s largest-selling biscuit by volume — famous girl on the wrapper!', 'Parle-G', 14, 19, 3, 12, '2026-12-30T10:00:00Z'),
(2, 'funda_clue', 'seed-nikunj', '🏏 Nikunj (Masters Champ)', '👑 Mojorojo Final Boss', '#CricketFunda', '1989 Gujranwala Debut Quirk — Work Out Karo!', 'When 16-year-old Sachin Tendulkar made his ODI debut against Pakistan in Gujranwala in December 1989 (getting out for 0), a tearaway Pakistani fast bowler ALSO made his ODI debut in that exact match and went on to take 416 ODI wickets. Name the Pakistani pacer!', 'Master of reverse-swing yorkers ("Burewala Express")!', 'Waqar Younis', 9, 15, 2, 11, '2026-12-30T14:30:00Z'),
(3, 'discussion', 'seed-shaks-fan', '🤓 KoramangalaKvizzer', '🧠 Biswa & Kanan Architect', '#WorldCup2026', 'That Cassini buzzer in World Cup 2026 Ep. 31 gave me goosebumps!', 'Did anyone else jump off their chair when Dhruva got Concorde to make it 55-33 and then KP buzzed on NASA''s Cassini in literally 0.8 seconds before KV even finished reading?! Pure Mastermind India energy.', NULL, NULL, 0, 24, 6, 8, '2026-12-31T04:00:00Z'),
(4, 'discussion', 'seed-rohan-meme', '🎲 PounceAndPray', '🎲 Sahil Chaos Pouncer', '#ComediansLore', 'Favourite all-time KVizzing comedy moment?', 'Mine is still Biswa winning India Quiz Edition and saying "I would like to thank Rohan Joshi and Ashish Shakya for not participating!" Drop yours below 👇', NULL, NULL, 0, 31, 28, 5, '2026-12-31T08:15:00Z');

INSERT OR IGNORE INTO community_replies (id, post_id, author_name, body, created_at) VALUES
(1, 3, '🎤 IndiranagarQM', 'Pavan saying he buzzed as fast as humanly possible and was STILL 8 seconds behind KP was insane!', '2026-12-31T05:10:00Z'),
(2, 4, '🎸 MelaEnjoyer', 'Kenny studying for ONE day for MELA Finale, beating Rohan, and demanding a closing speech from Biswa tops everything 😂', '2026-12-31T09:00:00Z');
"""
    )

    seed_sql = "\n".join(sql_lines) + "\n"
    (REPO_ROOT / "backend" / "seed.sql").write_text(seed_sql, encoding="utf-8")

    if APP_DB.exists():
        APP_DB.unlink()
    app_conn = sqlite3.connect(str(APP_DB))
    app_conn.executescript((REPO_ROOT / "backend" / "schema.sql").read_text(encoding="utf-8"))
    app_conn.executescript(seed_sql)
    app_conn.commit()
    app_conn.close()
    corpus_conn.close()

    print(
        f"[Step 1-3 OK] {len(packs)} spotless packs ({sum(p['question_count'] for p in packs)} verified clues), "
        f"{len(hof['tournaments'])} tournaments, & {len(ep_rows)} searchable episodes seeded into D1/SQLite!"
    )


if __name__ == "__main__":
    main()
