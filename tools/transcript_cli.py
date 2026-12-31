#!/usr/bin/env python3
"""Offline Transcript Parser, Format Classifier & Pack Generator CLI for KVizzing Arena.

Workflow with YouTube videos:
  1. Download captions locally using yt-dlp:
       yt-dlp --write-auto-sub --sub-lang en --skip-download -o "ep.%(ext)s" "<youtube-url>"
  2. Parse & classify into a KVizzing Arena JSON pack:
       python3 tools/transcript_cli.py parse ep.en.vtt --title "KVizzing Ep 28" --out pack.json
  3. Import directly into the local SQLite database (or upload in the Web UI!):
       python3 tools/transcript_cli.py import-db pack.json --db backend/kvizzing.db
  4. Scaffold a fresh blank template for any of the 3 KV formats:
       python3 tools/transcript_cli.py scaffold --format pounce_bounce --title "IPL Special" --out ipl.json
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import re
import sqlite3
import sys
from pathlib import Path


VALID_FORMATS = ("buzz_grid", "pounce_bounce", "progressive_connect")


def clean_transcript_text(raw: str) -> list[str]:
    """Strip WebVTT/SRT headers, timestamps, HTML tags, and rolling caption duplicates."""
    lines: list[str] = []
    for raw_line in raw.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("WEBVTT") or line.startswith("Kind:") or line.startswith("Language:"):
            continue
        if re.match(r"^\d+$", line):
            continue
        if "-->" in line:
            continue
        # Remove inline VTT cue tags like <00:01:02.340><c>word</c> and [Music]
        line = re.sub(r"<[^>]+>", "", line)
        line = re.sub(r"\[(?:Music|Applause|Laughter)\]", "", line, flags=re.IGNORECASE).strip()
        if not line:
            continue
        # Deduplicate rolling YouTube auto-caption repeats
        if lines and (line == lines[-1] or line in lines[-1]):
            continue
        if lines and lines[-1] in line:
            lines[-1] = line
        else:
            lines.append(line)
    return lines


def detect_kv_format(full_text: str) -> str:
    low = full_text.lower()
    connect_hits = len(re.findall(r"\b(clue\s*(?:1|one|2|two|3|three|4|four)|what connects|common thread)\b", low))
    pounce_hits = len(re.findall(r"\b(pounce|on the bounce|direct question|clockwise|plus 10|minus 5)\b", low))
    grid_hits = len(re.findall(r"\b(for (?:10|20|30|40|50)|pick a category|on the grid|buzzer)\b", low))

    if connect_hits >= 2 and connect_hits >= pounce_hits:
        return "progressive_connect"
    if pounce_hits >= 2 and pounce_hits >= grid_hits:
        return "pounce_bounce"
    return "buzz_grid"


def extract_qa_pairs(clean_lines: list[str]) -> list[dict]:
    """Extract question/clue + answer pairs from KV host reveal patterns."""
    joined = " ".join(clean_lines)
    # Split around explicit host answer reveal markers common in KVizzing episodes
    pattern = re.compile(
        r"(?:question\s*\d*[:\-]?|clue[:\-]?|here(?:'s| is) the question[:\-]?)\s*"
        r"(.{25,420}?)\s*"
        r"(?:correct answer is|right answer is|answer is|looking for)\s+"
        r"([A-Z0-9][A-Za-z0-9\s\.\-&']{1,55}?)(?:[\.\!\?]|$)",
        re.IGNORECASE,
    )
    pairs = []
    for m in pattern.finditer(joined):
        clue = re.sub(r"\s+", " ", m.group(1)).strip(" ,.-")
        ans = re.sub(r"\s+", " ", m.group(2)).strip(" ,.-!?")
        if len(clue) >= 20 and 2 <= len(ans) <= 50:
            pairs.append({"clue": clue, "answer": ans})
    return pairs


def build_pack_from_transcript(
    raw_text: str,
    title: str,
    pack_id: str,
    fmt: str = "auto",
    difficulty: str = "medium",
) -> dict:
    clean_lines = clean_transcript_text(raw_text)
    full_text = " ".join(clean_lines)
    detected_fmt = detect_kv_format(full_text) if fmt == "auto" else fmt
    pairs = extract_qa_pairs(clean_lines)

    if detected_fmt == "progressive_connect":
        # Group extractedclues or sentences into 4-clue progressive connect rounds
        rounds = []
        clue_matches = re.findall(
            r"clue\s*(?:1|one)[:\-]?\s*(.+?)\s*clue\s*(?:2|two)[:\-]?\s*(.+?)\s*"
            r"clue\s*(?:3|three)[:\-]?\s*(.+?)\s*clue\s*(?:4|four)[:\-]?\s*(.+?)"
            r"(?:answer is|connect is)\s+([A-Za-z0-9\s\-&']+?)(?:[\.\!]|$)",
            full_text,
            flags=re.IGNORECASE,
        )
        for c1, c2, c3, c4, ans in clue_matches:
            rounds.append(
                {
                    "clues": [
                        f"Clue 1 (+40): {c1.strip()}",
                        f"Clue 2 (+30): {c2.strip()}",
                        f"Clue 3 (+20): {c3.strip()}",
                        f"Clue 4 (+10): {c4.strip()}",
                    ],
                    "prompt": "What connects all 4 clues?",
                    "answer": ans.strip(" .!?"),
                    "aliases": [],
                    "explanation": "Extracted from episode transcript.",
                }
            )
        if not rounds and pairs:
            for p in pairs[:5]:
                rounds.append(
                    {
                        "clues": [
                            f"Clue 1 (+40): {p['clue']}",
                            "Clue 2 (+30): [Edit secondary hint]",
                            "Clue 3 (+20): [Edit easier hint]",
                            "Clue 4 (+10): [Edit giveaway hint]",
                        ],
                        "prompt": "Identify the connection!",
                        "answer": p["answer"],
                        "aliases": [],
                        "explanation": "",
                    }
                )
        payload = {"pointsLadder": [40, 30, 20, 10], "wrongPenalty": -10, "rounds": rounds}
        q_count = len(rounds)

    elif detected_fmt == "pounce_bounce":
        questions = [
            {
                "clue": p["clue"],
                "fundaHint": "Workable clue from episode transcript",
                "answer": p["answer"],
                "aliases": [],
            }
            for p in pairs
        ]
        payload = {
            "pouncePoints": 10,
            "pouncePenalty": -5,
            "directPoints": 10,
            "questions": questions,
        }
        q_count = len(questions)

    else:
        # buzz_grid: pack extracted pairs into 5-question categories (10..50 pts)
        categories = []
        for idx in range(0, max(5, len(pairs)), 5):
            chunk = pairs[idx : idx + 5]
            if not chunk:
                break
            while len(chunk) < 5:
                chunk.append({"clue": "[Add clue]", "answer": "Answer"})
            categories.append(
                {
                    "title": f"Round {len(categories) + 1}",
                    "description": "Extracted from transcript",
                    "specialRule": None,
                    "questions": [
                        {
                            "points": (i + 1) * 10,
                            "clue": q["clue"],
                            "answer": q["answer"],
                            "aliases": [],
                        }
                        for i, q in enumerate(chunk)
                    ],
                }
            )
        payload = {"categories": categories[:5], "negativeRatio": 0.5}
        q_count = sum(len(c["questions"]) for c in payload["categories"])

    return {
        "id": pack_id,
        "title": title,
        "format": detected_fmt,
        "difficulty": difficulty,
        "thumbnail": "📼",
        "description": f"Generated offline from transcript ({q_count} playable items, format: {detected_fmt}).",
        "source_tag": "Transcript CLI",
        "question_count": q_count,
        "payload": payload,
    }


def build_scaffold_template(fmt: str, title: str, pack_id: str) -> dict:
    if fmt == "pounce_bounce":
        payload = {
            "pouncePoints": 10,
            "pouncePenalty": -5,
            "directPoints": 10,
            "questions": [
                {
                    "clue": "Write a workable 2-3 sentence KV-style story clue with lateral hints...",
                    "fundaHint": "Optional nudge shown if host clicks Hint",
                    "answer": "Target Answer",
                    "aliases": ["Alternate Short Answer"],
                }
            ],
        }
        q_count = 1
    elif fmt == "progressive_connect":
        payload = {
            "pointsLadder": [40, 30, 20, 10],
            "wrongPenalty": -10,
            "rounds": [
                {
                    "clues": [
                        "Clue 1 (+40): Obscure deep-cut clue",
                        "Clue 2 (+30): Medium lateral connection",
                        "Clue 3 (+20): Recognizable pop-culture link",
                        "Clue 4 (+10): Direct giveaway clue",
                    ],
                    "prompt": "What connects all four?",
                    "answer": "Common Connection",
                    "aliases": [],
                    "explanation": "Explain how all 4 clues tie together.",
                }
            ],
        }
        q_count = 1
    else:
        payload = {
            "negativeRatio": 0.5,
            "categories": [
                {
                    "title": f"Category {c}",
                    "description": "Theme description",
                    "specialRule": None,
                    "questions": [
                        {"points": p, "clue": f"{p}-point clue", "answer": f"Answer {p}", "aliases": []}
                        for p in (10, 20, 30, 40, 50)
                    ],
                }
                for c in range(1, 6)
            ],
        }
        q_count = 25

    return {
        "id": pack_id,
        "title": title,
        "format": fmt,
        "difficulty": "medium",
        "thumbnail": "✨",
        "description": f"Custom {fmt} quiz pack.",
        "source_tag": "Custom Pack",
        "question_count": q_count,
        "payload": payload,
    }


def validate_pack(pack: dict) -> None:
    for key in ("id", "title", "format", "difficulty", "description", "payload"):
        if key not in pack:
            raise ValueError(f"Missing required pack key: '{key}'")
    if pack["format"] not in VALID_FORMATS:
        raise ValueError(f"Invalid format '{pack['format']}'; expected one of {VALID_FORMATS}")


def import_pack_to_sqlite(pack: dict, db_path: Path) -> None:
    validate_pack(pack)
    schema_sql = (Path(__file__).resolve().parent.parent / "backend" / "schema.sql").read_text(
        encoding="utf-8"
    )
    conn = sqlite3.connect(str(db_path))
    conn.executescript(schema_sql)
    conn.execute(
        """
        INSERT OR REPLACE INTO packs
        (id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            pack["id"],
            pack["title"],
            pack["format"],
            pack.get("difficulty", "medium"),
            pack.get("thumbnail", "🎙️"),
            pack["description"],
            pack.get("source_tag", "Custom CLI"),
            int(pack.get("question_count", 1)),
            json.dumps(pack["payload"], ensure_ascii=False),
            datetime.now(timezone.utc).isoformat(),
        ),
    )
    conn.commit()
    conn.close()


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "custom-pack"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="KVizzing Arena Transcript Parser & Pack Generator")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_parse = sub.add_parser("parse", help="Parse .vtt/.srt/.txt transcript into a KV JSON pack")
    p_parse.add_argument("input", type=Path, help="Path to .vtt, .srt, or .txt transcript")
    p_parse.add_argument("--title", required=True, help="Pack title")
    p_parse.add_argument("--id", default=None, help="Pack slug ID")
    p_parse.add_argument("--format", default="auto", choices=["auto", *VALID_FORMATS])
    p_parse.add_argument("--difficulty", default="medium", choices=["easy", "medium", "hard"])
    p_parse.add_argument("--out", type=Path, required=True, help="Output JSON path")

    p_scaf = sub.add_parser("scaffold", help="Generate a starter JSON template for any KV format")
    p_scaf.add_argument("--format", required=True, choices=list(VALID_FORMATS))
    p_scaf.add_argument("--title", required=True)
    p_scaf.add_argument("--id", default=None)
    p_scaf.add_argument("--out", type=Path, required=True)

    p_imp = sub.add_parser("import-db", help="Validate & insert a JSON pack into SQLite DB")
    p_imp.add_argument("pack_json", type=Path)
    p_imp.add_argument("--db", type=Path, default=Path("backend/kvizzing.db"))

    args = parser.parse_args(argv)
    if args.cmd == "parse":
        raw = args.input.read_text(encoding="utf-8")
        pid = args.id or slugify(args.title)
        pack = build_pack_from_transcript(raw, args.title, pid, args.format, args.difficulty)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(pack, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Parsed transcript -> {args.out} (format={pack['format']}, items={pack['question_count']})")
    elif args.cmd == "scaffold":
        pid = args.id or slugify(args.title)
        pack = build_scaffold_template(args.format, args.title, pid)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(pack, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Scaffolded {args.format} template -> {args.out}")
    elif args.cmd == "import-db":
        pack = json.loads(args.pack_json.read_text(encoding="utf-8"))
        import_pack_to_sqlite(pack, args.db)
        print(f"Imported pack '{pack['id']}' ({pack['format']}) into {args.db}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
