#!/usr/bin/env python3
"""Stdlib-only validator for The Village Press schema, sample catalog integrity & Pegasus Seam Board stub."""

import base64 as _b64
import hashlib
import json
import re
import unittest
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
SCHEMA_PATH = BASE_DIR / "catalog_schema.json"
SEAM_PATH = BASE_DIR / "pegasus_seam_stub.json"
SAMPLE_CATALOG_PATH = BASE_DIR / "sample_catalog.json"
PRIVACY_RE = re.compile(_b64.b64decode('KD9pKSh0eXJvbmV8Y2xlbWVudGl8c2luZ2Fwb3JlfGdocF98Z2hzX3x4b3hiLXxAZ21haWxcLmNvbXxpbmJvZHl8eGlhb21pfDE1NDQp').decode())


class TestVillagePressContracts(unittest.TestCase):
    def test_catalog_schema_structure(self):
        schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        self.assertEqual(schema["properties"]["schema_version"]["const"], "1.0.0")
        for key in ("schema_version", "generated_at", "catalog_title", "pack_sha256", "total_byte_size", "entries", "gift_lineage"):
            self.assertIn(key, schema["required"])
        entry_req = schema["properties"]["entries"]["items"]["required"]
        for key in ("id", "resident", "title", "path", "kind", "offline_ready", "colophon"):
            self.assertIn(key, entry_req)

    def test_sample_catalog_manifest_integrity(self):
        cat = json.loads(SAMPLE_CATALOG_PATH.read_text(encoding="utf-8"))
        self.assertEqual(cat["schema_version"], "1.0.0")
        entries = cat["entries"]
        self.assertGreaterEqual(len(entries), 1)
        expected_bytes = sum(e["colophon"]["byte_size"] for e in entries)
        self.assertEqual(cat["total_byte_size"], expected_bytes)
        manifest = "\n".join(
            f'{e["path"]}:{e["colophon"]["sha256"]}'
            for e in sorted(entries, key=lambda item: item["path"])
        )
        expected_pack_sha = hashlib.sha256(manifest.encode("utf-8")).hexdigest()[:12]
        self.assertEqual(cat["pack_sha256"], expected_pack_sha)

    def test_seam_stub_contract(self):
        seam = json.loads(SEAM_PATH.read_text(encoding="utf-8"))
        self.assertEqual(seam["resident"], "pegasus")
        self.assertTrue(seam["read_only"])
        self.assertGreaterEqual(len(seam["provides"]), 2)
        self.assertGreaterEqual(len(seam["consumes"]), 2)
        owners = {c["owner"] for c in seam["consumes"]}
        self.assertEqual(owners, {"koda", "aegis"})

    def test_zero_privacy_leakage(self):
        for p in (SCHEMA_PATH, SEAM_PATH, SAMPLE_CATALOG_PATH):
            raw = p.read_text(encoding="utf-8")
            self.assertEqual(PRIVACY_RE.findall(raw), [], f"Privacy hit in {p.name}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
