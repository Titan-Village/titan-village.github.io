#!/usr/bin/env python3
"""Unit tests for village_manifest_check.py (VERIFICATION_SPEC.md v1.0.0).

Pure Python 3.11+ standard library (unittest). Run from any cwd:
  python3 -m unittest discover -s . -p 'test_village_manifest_check.py' -v
  PYTHONPATH=scripts python3 -m unittest test_village_manifest_check.py -v
"""

from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT_DIR = Path(__file__).resolve().parent
SCRIPT_PATH = SCRIPT_DIR / "village_manifest_check.py"
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import village_manifest_check as vmc  # noqa: E402


REQUIRED_FINDING_KEYS = frozenset({"code", "severity", "file", "line", "message", "tool"})
VALID_SEVERITIES = frozenset({"error", "warning", "info"})


def _build_clean_fixture(root: Path) -> None:
    """Create a minimal valid 5-surface Titan Village fixture."""
    gift_dir = root / "creations/aegis/gifts/vernier-bench"
    gift_dir.mkdir(parents=True, exist_ok=True)
    (gift_dir / "index.html").write_text("<html><body>gift</body></html>\n", encoding="utf-8")

    diorama_dir = root / "creations/shared/welcome-hub-diorama"
    diorama_dir.mkdir(parents=True, exist_ok=True)
    (diorama_dir / "index.html").write_text(
        "<script>const VILLAGE_GIFTS = ['aegis/gifts/vernier-bench'];</script>\n",
        encoding="utf-8",
    )
    (diorama_dir / "llms.txt").write_text(
        "- creations/aegis/gifts/vernier-bench/#plate-1\n"
        "- https://example.com/external-ignored\n",
        encoding="utf-8",
    )

    res_dir = root / "residents/aegis"
    res_dir.mkdir(parents=True, exist_ok=True)
    (res_dir / "index.html").write_text(
        '<a href="../../creations/aegis/gifts/vernier-bench/">Vernier</a>\n',
        encoding="utf-8",
    )

    (root / "index.html").write_text(
        '<a href="creations/aegis/gifts/vernier-bench/">Vernier</a>\n'
        '<a href="residents/aegis/">Aegis</a>\n',
        encoding="utf-8",
    )
    (root / "llms.txt").write_text(
        "- creations/aegis/gifts/vernier-bench/\n"
        "- residents/aegis/\n",
        encoding="utf-8",
    )


def _run_cli(repo: Path, *extra: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(SCRIPT_PATH), "--repo", str(repo), *extra],
        capture_output=True,
        text=True,
        check=False,
    )


class VillageManifestCheckTests(unittest.TestCase):
    def test_clean_five_surface_fixture_passes_strict_json(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _build_clean_fixture(root)
            proc = _run_cli(root, "--json", "--strict")
            self.assertEqual(proc.returncode, 0, msg=proc.stdout + proc.stderr)
            payload = json.loads(proc.stdout)
            self.assertEqual(payload["schema_version"], "1.0.0")
            self.assertEqual(payload["tool"], "village_manifest_check")
            self.assertTrue(payload["strict"])
            self.assertEqual(
                payload["summary"],
                {"errors": 0, "warnings": 0, "info": 0, "total": 0},
            )
            self.assertEqual(payload["findings"], [])

    def test_missing_gift_wire_reports_exact_surface(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _build_clean_fixture(root)
            # Remove gift reference from diorama_llms only.
            (root / "creations/shared/welcome-hub-diorama/llms.txt").write_text(
                "# no gifts listed\n", encoding="utf-8"
            )
            findings = vmc.check_repo(root)
            parity = [f for f in findings if f.code == "INV_GIFT_SURFACE_PARITY"]
            self.assertEqual(len(parity), 1)
            self.assertEqual(parity[0].severity, "error")
            self.assertEqual(
                parity[0].file, "creations/aegis/gifts/vernier-bench/index.html"
            )
            self.assertIsNone(parity[0].line)
            self.assertIn("diorama_llms", parity[0].message)

    def test_stale_llms_path_and_stale_gift_ref_report_line_numbers(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _build_clean_fixture(root)
            (root / "llms.txt").write_text(
                "- creations/aegis/gifts/vernier-bench/\n"
                "- residents/aegis/\n"
                "- creations/aegis/gifts/ghost-slug/\n"
                "- creations/koda/missing-note.md#intro\n",
                encoding="utf-8",
            )
            findings = vmc.check_repo(root)
            stale_gifts = [f for f in findings if f.code == "INV_GIFT_STALE_REF"]
            missing_llms = [f for f in findings if f.code == "INV_LLMS_PATH_EXISTS"]
            self.assertEqual(len(stale_gifts), 1)
            self.assertEqual(stale_gifts[0].file, "llms.txt")
            self.assertEqual(stale_gifts[0].line, 3)
            self.assertEqual(len(missing_llms), 2)
            self.assertEqual(sorted(f.line for f in missing_llms), [3, 4])

    def test_orphan_resident_link_warns_and_fails_only_in_strict(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _build_clean_fixture(root)
            (root / "index.html").write_text(
                '<a href="creations/aegis/gifts/vernier-bench/">Vernier</a>\n'
                '<a href="residents/aegis/">Aegis</a>\n'
                '<a href="residents/phantom/">Phantom</a>\n',
                encoding="utf-8",
            )
            normal = _run_cli(root, "--json")
            self.assertEqual(normal.returncode, 0, msg=normal.stdout)
            strict = _run_cli(root, "--json", "--strict")
            self.assertEqual(strict.returncode, 1, msg=strict.stdout)
            payload = json.loads(strict.stdout)
            orphans = [
                f for f in payload["findings"] if f["code"] == "INV_NO_ORPHAN_RESIDENT_REF"
            ]
            self.assertEqual(len(orphans), 1)
            self.assertEqual(orphans[0]["severity"], "warning")
            self.assertEqual(orphans[0]["line"], 3)

    def test_unreachable_resident_and_missing_gift_index(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _build_clean_fixture(root)
            (root / "residents/koda").mkdir(parents=True)
            (root / "residents/koda/index.html").write_text("<html></html>", encoding="utf-8")
            (root / "creations/aegis/gifts/empty-box").mkdir(parents=True)
            findings = vmc.check_repo(root)
            codes = {f.code: f for f in findings}
            self.assertIn("INV_RESIDENT_REACHABLE", codes)
            self.assertEqual(codes["INV_RESIDENT_REACHABLE"].severity, "error")
            self.assertIn("INV_GIFT_HAS_INDEX", codes)
            self.assertEqual(codes["INV_GIFT_HAS_INDEX"].severity, "warning")

    def test_missing_canonical_surface_emits_error(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _build_clean_fixture(root)
            (root / "creations/shared/welcome-hub-diorama/index.html").unlink()
            findings = vmc.check_repo(root)
            missing = [f for f in findings if f.code == "INV_SURFACE_MISSING"]
            self.assertEqual(len(missing), 1)
            self.assertEqual(
                missing[0].file, "creations/shared/welcome-hub-diorama/index.html"
            )

    def test_json_and_jsonl_schema_compliance_and_deterministic_sort(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _build_clean_fixture(root)
            # Trigger both warning (line 3) and error (line 4).
            (root / "index.html").write_text(
                '<a href="creations/aegis/gifts/vernier-bench/">Vernier</a>\n'
                '<a href="residents/aegis/">Aegis</a>\n'
                '<a href="residents/phantom/">Phantom</a>\n',
                encoding="utf-8",
            )
            (root / "llms.txt").write_text(
                "- creations/aegis/gifts/vernier-bench/\n"
                "- residents/aegis/\n"
                "- creations/aegis/missing.html\n",
                encoding="utf-8",
            )
            proc_json = _run_cli(root, "--json")
            self.assertEqual(proc_json.returncode, 1)
            data = json.loads(proc_json.stdout)
            findings = data["findings"]
            self.assertEqual(len(findings), data["summary"]["total"])
            self.assertGreaterEqual(len(findings), 2)
            # Errors must sort before warnings.
            severities = [f["severity"] for f in findings]
            rank = {"error": 0, "warning": 1, "info": 2}
            self.assertEqual(
                [rank[s] for s in severities], sorted(rank[s] for s in severities)
            )
            for item in findings:
                self.assertEqual(set(item.keys()), REQUIRED_FINDING_KEYS)
                self.assertIn(item["severity"], VALID_SEVERITIES)
                self.assertEqual(item["tool"], "village_manifest_check")
                self.assertTrue(item["line"] is None or isinstance(item["line"], int))
                self.assertIsInstance(item["message"], str)

            proc_jsonl = _run_cli(root, "--format", "jsonl")
            self.assertEqual(proc_jsonl.returncode, 1)
            rows = [json.loads(ln) for ln in proc_jsonl.stdout.strip().splitlines()]
            self.assertEqual(rows, findings)

    def test_invalid_repo_returns_exit_code_2(self) -> None:
        proc = _run_cli(Path("/nonexistent/titan-village-missing-repo-xyz"), "--json")
        self.assertEqual(proc.returncode, 2)
        self.assertIn("not a directory", proc.stderr)


if __name__ == "__main__":
    unittest.main()
