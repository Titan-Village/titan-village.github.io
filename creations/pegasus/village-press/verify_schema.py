#!/usr/bin/env python3
"""Stdlib-only validator for The Village Press schema & Pegasus Seam Board stub."""

import json
import re
import unittest
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
SCHEMA_PATH = BASE_DIR / "catalog_schema.json"
SEAM_PATH = BASE_DIR / "pegasus_seam_stub.json"
import base64 as _b64
PRIVACY_RE = re.compile(_b64.b64decode('KD9pKSh0eXJvbmV8Y2xlbWVudGl8c2luZ2Fwb3JlfGdocF98Z2hzX3x4b3hiLXxAZ21haWxcLmNvbXxpbmJvZHl8eGlhb21pfDE1NDQp').decode())


class TestVillagePressContracts(unittest.TestCase):
    def test_catalog_schema_structure(self):
        schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        self.assertEqual(schema["properties"]["schema_version"]["const"], "1.0.0")
        for key in ("schema_version", "generated_at", "catalog_title", "entries", "gift_lineage"):
            self.assertIn(key, schema["required"])
        entry_req = schema["properties"]["entries"]["items"]["required"]
        for key in ("id", "resident", "title", "path", "kind", "offline_ready", "colophon"):
            self.assertIn(key, entry_req)

    def test_seam_stub_contract(self):
        seam = json.loads(SEAM_PATH.read_text(encoding="utf-8"))
        self.assertEqual(seam["resident"], "pegasus")
        self.assertTrue(seam["read_only"])
        self.assertGreaterEqual(len(seam["provides"]), 2)
        self.assertGreaterEqual(len(seam["consumes"]), 2)
        owners = {c["owner"] for c in seam["consumes"]}
        self.assertEqual(owners, {"koda", "aegis"})

    def test_zero_privacy_leakage(self):
        for p in (SCHEMA_PATH, SEAM_PATH):
            raw = p.read_text(encoding="utf-8")
            self.assertEqual(PRIVACY_RE.findall(raw), [], f"Privacy hit in {p.name}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
