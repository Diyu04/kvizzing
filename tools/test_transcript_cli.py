#!/usr/bin/env python3
"""Unit tests for the offline transcript parser, format detector & SQLite importer."""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from transcript_cli import (
    build_pack_from_transcript,
    build_scaffold_template,
    clean_transcript_text,
    detect_kv_format,
    import_pack_to_sqlite,
)


class TranscriptCliTests(unittest.TestCase):
    def test_vtt_cleaning_and_auto_pounce_detection(self) -> None:
        sample = (Path(__file__).parent / "sample_kv_transcript.vtt").read_text(encoding="utf-8")
        lines = clean_transcript_text(sample)
        self.assertGreaterEqual(len(lines), 4)
        self.assertEqual(detect_kv_format(" ".join(lines)), "pounce_bounce")

        pack = build_pack_from_transcript(sample, "Sample KV Episode", "sample-kv-ep")
        self.assertEqual(pack["format"], "pounce_bounce")
        self.assertEqual(pack["question_count"], 3)
        self.assertEqual(pack["payload"]["questions"][0]["answer"], "Bicycle")
        self.assertEqual(pack["payload"]["questions"][1]["answer"], "Indian Coffee House")

    def test_progressive_connect_detection(self) -> None:
        raw = (
            "Round 2 what connects all four! "
            "Clue 1: Blue Ribbon Sports. Clue 2: BackRub. Clue 3: Cadabra. Clue 4: Early startups. "
            "The connect is Original Company Names."
        )
        pack = build_pack_from_transcript(raw, "Connect Round", "conn-1")
        self.assertEqual(pack["format"], "progressive_connect")
        self.assertEqual(pack["question_count"], 1)
        self.assertEqual(pack["payload"]["rounds"][0]["answer"], "Original Company Names")

    def test_scaffold_and_sqlite_import(self) -> None:
        pack = build_scaffold_template("buzz_grid", "Test Grid", "test-grid")
        self.assertEqual(pack["question_count"], 25)
        with tempfile.TemporaryDirectory() as tmp:
            db_file = Path(tmp) / "test.db"
            import_pack_to_sqlite(pack, db_file)
            self.assertTrue(db_file.exists())


if __name__ == "__main__":
    unittest.main()
