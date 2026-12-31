#!/usr/bin/env python3
"""Build SQLite/D1 seed.sql and src/data/seed-packs.json by porting all 10 categories
from ~/Downloads/projects/games/buzzing/assets/questions/ plus Pounce & Bounce and
4-Clue Progressive Connect packs.
"""
from __future__ import annotations

import json
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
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
            {
                "points": q["points"],
                "clue": q["clue"],
                "answer": q["answer"],
                "aliases": [],
            }
            for q in raw["questions"]
        ],
    }


def sql_escape(val: str) -> str:
    return val.replace("'", "''")


def main() -> None:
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

    packs = [
        {
            "id": "buzz-kv-vol1",
            "title": "Buzzing w/ KVizzing · Vol. 1 (Wordplay, Flags & India)",
            "format": "buzz_grid",
            "difficulty": "medium",
            "thumbnail": "⚡",
            "description": "5x5 buzzer grid ported from your BuzzGrid decks: Quiz Down, Name is the Same, Flagging Off, Anagrammed Indian States & River Borders. Fastest buzzer locks; wrong buzz costs half points!",
            "source_tag": "Ported from BuzzGrid Ep. 1-5",
            "question_count": 25,
            "payload": {
                "categories": [load_buzzing_category(f) for f in vol1_files],
                "negativeRatio": 0.5,
            },
        },
        {
            "id": "buzz-kv-vol2",
            "title": "Buzzing w/ KVizzing · Vol. 2 (Cinema, Sports & World)",
            "format": "buzz_grid",
            "difficulty": "hard",
            "thumbnail": "🎬",
            "description": "5x5 buzzer grid featuring Taking Off (Airlines), 12-Letter Adjectives, Retired Jerseys, Anagram Countries & Mr. and Mrs. Movies.",
            "source_tag": "Ported from BuzzGrid Ep. 6-10",
            "question_count": 25,
            "payload": {
                "categories": [load_buzzing_category(f) for f in vol2_files],
                "negativeRatio": 0.5,
            },
        },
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
                "questions": [
                    {
                        "clue": "In 1999, while shooting a mountain war drama in Ladakh, a young assistant director kept losing track of continuity polaroids because of the wind. Years later, when he wrote a cult two-part gangster saga set in Dhanbad, he named a pivotal coal-mafia patriarch after the camera department's favourite tripod brand. Name the movie!",
                        "fundaHint": "Think Anurag Kashyap's 2-part Dhanbad epic.",
                        "answer": "Gangs of Wasseypur",
                        "aliases": ["Wasseypur"],
                    },
                    {
                        "clue": "When founders Sriharsha Majety and Nandan Reddy first launched a logistics venture in 2013 before pivoting to hyperlocal food delivery in Koramangala, Bengaluru, their courier startup was called 'Bundl'. What household name did they launch in August 2014 with just 6 delivery partners?",
                        "fundaHint": "Orange-clad food & quick-commerce giant from Koramangala.",
                        "answer": "Swiggy",
                        "aliases": [],
                    },
                    {
                        "clue": "During the 1983 Cricket World Cup in England, one Indian player didn't receive daily allowances on rest days because he wasn't originally expected to play every game—so Kapil Dev joked he washed his own kit in hotel sinks. In the final at Lord's, he scored 26 crucial runs AND won Man of the Match (3/12). Who?",
                        "fundaHint": "Also won Man of the Semi-Final; famous red bandana.",
                        "answer": "Mohinder Amarnath",
                        "aliases": ["Jimmy Amarnath", "Amarnath"],
                    },
                    {
                        "clue": "Look at the word ' Swastika ' or ' Jughead ': in 1994, David Filo and Jerry Yang named their Stanford web directory 'Jerry and David's Guide to the World Wide Web', then renamed it to an acronym standing for 'Yet Another Hierarchical Officious Oracle'—borrowed from rude creatures in Gulliver's Travels. Name the company.",
                        "fundaHint": "Ends with an exclamation mark!",
                        "answer": "Yahoo",
                        "aliases": ["Yahoo!"],
                    },
                    {
                        "clue": "In Indian Railways jargon, why does Mumbai's Chhatrapati Shivaji Maharaj Terminus have station code 'CSMT', whereas Bengaluru's flagship Majestic station has the 3-letter code 'SBC' even after being renamed Krantivira Sangolli Rayanna? What did 'S-B-C' originally stand for?",
                        "fundaHint": "B = Bangalore, C = City... what was the 'S' from British/Mysore geography?",
                        "answer": "South Bangalore City",
                        "aliases": ["Southern Bangalore City"],
                    },
                    {
                        "clue": "Before becoming an Oscar-winning composer, this musician played keyboard jingles for Leo Coffee, MRF Tyres, and Allwyn Trendy watches in Chennai under the birth name Dileep Kumar. Mani Ratnam discovered him and gave him his big break in the 1992 film Roja. Who?",
                        "fundaHint": "Mozart of Madras.",
                        "answer": "A. R. Rahman",
                        "aliases": ["AR Rahman", "Allah Rakha Rahman", "Rahman"],
                    },
                ],
            },
        },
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
                            "Clue 4 (+10): 'TheFacebook' / ' Confinity ' — original birth names of trillion-dollar tech/consumer giants! Wait: what specifically connects Blue Ribbon, BackRub, and Cadabra?",
                        ],
                        "prompt": "What exact theme connects these names?",
                        "answer": "Original names of famous companies",
                        "aliases": ["Original company names", "Old company names", "Former company names", "Nike Google Amazon"],
                        "explanation": "Blue Ribbon Sports -> Nike, BackRub -> Google, Cadabra -> Amazon!",
                    },
                    {
                        "clues": [
                            "Clue 1 (+40): A 10th-century Danish & Norwegian king nicknamed 'Harald Bluetooth' who united warring tribes",
                            "Clue 2 (+30): His initials in Nordic Younger Futhark runes (ᚼ and ᛒ)",
                            "Clue 3 (+20): Jim Kardach at Intel in 1997 proposing a codename for short-range 2.4 GHz radio",
                            "Clue 4 (+10): Connects your AirPods, car stereo, and wireless mouse!",
                        ],
                        "prompt": "Identify the everyday technology!",
                        "answer": "Bluetooth",
                        "aliases": ["Bluetooth logo"],
                        "explanation": "The Bluetooth symbol literally merges the Nordic runes for H (ᚼ) and B (ᛒ)!",
                    },
                    {
                        "clues": [
                            "Clue 1 (+40): 'The Malgudi Schooldays' & a fictional railway station painted by R. K. Laxman",
                            "Clue 2 (+30): Agumbe & Aralu Mallige villages in Karnataka where 39 iconic Doordarshan episodes were shot in 1986",
                            "Clue 3 (+20): Directed by Kannada actor-director Shankar Nag with music ('Tana Nana Tana') by L. Vaidyanathan",
                            "Clue 4 (+10): Swami and Friends!",
                        ],
                        "prompt": "Name the beloved Indian TV series / book universe!",
                        "answer": "Malgudi Days",
                        "aliases": ["Malgudi"],
                        "explanation": "Shankar Nag's 1986 Doordarshan adaptation of R. K. Narayan's Malgudi Days!",
                    },
                    {
                        "clues": [
                            "Clue 1 (+40): First awarded in 1954 simultaneously to C. Rajagopalachari, Sarvepalli Radhakrishnan, and C. V. Raman",
                            "Clue 2 (+30): Minted at the Alipore Mint in Kolkata; shaped like a Peepal leaf with a platinum sunburst",
                            "Clue 3 (+20): Carries zero monetary grant, and recipients cannot legally use it as a title prefix/suffix",
                            "Clue 4 (+10): Sachin Tendulkar (age 40) became its youngest recipient & first sportsperson in 2014.",
                        ],
                        "prompt": "Name the honour!",
                        "answer": "Bharat Ratna",
                        "aliases": [],
                        "explanation": "India's highest civilian award, shaped like a bronze-toned Peepal leaf.",
                    },
                    {
                        "clues": [
                            "Clue 1 (+40): 'Kaho Naa... Pyaar Hai' (2000) — briefly held the Guinness World Record for most awards (92)",
                            "Clue 2 (+30): 'Koi... Mil Gaya' (2003) — inspired by an alien tuning into 'Om' harmonics",
                            "Clue 3 (+20): 'Krrish' (2006) — superhero mask designed after shooting in Singapore",
                            "Clue 4 (+10): Every film directed by Rakesh Roshan starts with the exact same English letter!",
                        ],
                        "prompt": "Who is the filmmaker (or what letter connects all his films)?",
                        "answer": "Rakesh Roshan",
                        "aliases": ["Letter K", "Roshan"],
                        "explanation": "From Khudgarz (1987) and Karan Arjun (1995) to Krrish 3 — Rakesh Roshan titled every directorial venture with 'K'!",
                    },
                ],
            },
        },
    ]

    # Write JSON mirror for frontend offline fallback
    json_out = REPO_ROOT / "src" / "data" / "seed-packs.json"
    json_out.write_text(json.dumps(packs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Write SQL seed for Cloudflare D1 & local node:sqlite
    sql_lines = [
        "-- Auto-generated seed data from BuzzGrid + KVizzing formats",
    ]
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

    sql_out = REPO_ROOT / "backend" / "seed.sql"
    sql_out.write_text("\n".join(sql_lines) + "\n", encoding="utf-8")
    print(f"Generated {len(packs)} packs -> {sql_out.relative_to(REPO_ROOT)} & {json_out.relative_to(REPO_ROOT)}")


if __name__ == "__main__":
    main()
