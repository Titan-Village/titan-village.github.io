"""Unit tests for Titan Village Privacy Gate scanner."""

from __future__ import annotations

import base64
import json
import struct
import subprocess
import zlib
from pathlib import Path

from scripts.privacy_gate import (
    check_image_bytes,
    compile_blocklist,
    main,
    scan_directory,
    scan_embedded_base64_images,
    scan_git_commits,
    scan_pr_metadata,
    scan_text,
)


def _make_jpeg_with_exif() -> bytes:
    # Minimal SOI + APP1 Exif header + EOI
    exif_payload = b"Exif\x00\x00II*\x00\x08\x00\x00\x00"
    app1 = b"\xff\xe1" + struct.pack(">H", len(exif_payload) + 2) + exif_payload
    return b"\xff\xd8" + app1 + b"\xff\xd9"


def _make_clean_jpeg() -> bytes:
    # Minimal SOI + APP0 JFIF + EOI
    jfif = b"JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    app0 = b"\xff\xe0" + struct.pack(">H", len(jfif) + 2) + jfif
    return b"\xff\xd8" + app0 + b"\xff\xd9"


def _make_png(extra_chunk: tuple[bytes, bytes] | None = None) -> bytes:
    sig = b"\x89PNG\r\n\x1a\n"

    def chunk(ctype: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(ctype + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", crc)

    ihdr = chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
    extra = chunk(*extra_chunk) if extra_chunk else b""
    iend = chunk(b"IEND", b"")
    return sig + ihdr + extra + iend


def _make_webp(with_exif: bool = False) -> bytes:
    chunks = b"VP8 " + struct.pack("<I", 4) + b"\x00\x00\x00\x00"
    if with_exif:
        exif_bytes = b"Exif\x00\x00"
        chunks += b"EXIF" + struct.pack("<I", len(exif_bytes)) + exif_bytes
    riff_size = 4 + len(chunks)
    return b"RIFF" + struct.pack("<I", riff_size) + b"WEBP" + chunks


def test_secret_blocklist_catches_without_echoing_secret():
    bl = compile_blocklist("SecretOwnerName\nSecretNeighbourhood\n")
    findings = scan_text("Built in SecretNeighbourhood for fun.", "demo.md", bl)
    assert len(findings) == 1
    assert findings[0].rule == "BLOCKLIST_L2"
    assert "SecretNeighbourhood" not in findings[0].detail


def test_universal_structural_leaks_caught():
    bl = compile_blocklist("")
    samples = [
        ("token.txt", "ghs_1234567890abcdefghijklmno"),
        ("slack.md", "Posted in channel C0FAKECHAN99"),
        ("sheet.md", "https://docs.google.com/spreadsheets/d/1FAKESHEETID000000000000000000000000000000/edit"),
        ("dump.md", "Copied from SOUL.md directly"),
        ("bio.md", "2026-01-01 sample reading 65.0 kg SMM 30.0"),
        ("path.txt", "Saved in /working_dir/c_0000000000000000/file.txt"),
    ]
    for name, text in samples:
        findings = scan_text(text, name, bl)
        assert findings, f"Expected finding for {name}"


def test_jpeg_png_and_webp_metadata_checks():
    assert check_image_bytes(_make_jpeg_with_exif(), "jpg", "photo.jpg")
    assert not check_image_bytes(_make_clean_jpeg(), "jpg", "clean.jpg")
    assert check_image_bytes(_make_png((b"tEXt", b"Author\x00Resident")), "png", "credit.png")
    assert check_image_bytes(_make_png((b"eXIf", b"MM\x00*")), "png", "exif.png")
    assert not check_image_bytes(_make_png(), "png", "clean.png")
    assert check_image_bytes(_make_webp(with_exif=True), "webp", "dirty.webp")
    assert not check_image_bytes(_make_webp(with_exif=False), "webp", "clean.webp")


def test_embedded_base64_image_exif_caught_in_html():
    b64_dirty = base64.b64encode(_make_jpeg_with_exif()).decode("ascii")
    html = f'<html><body><img src="data:image/jpeg;base64,{b64_dirty}"></body></html>'
    findings = scan_embedded_base64_images(html, "index.html")
    assert len(findings) == 1
    assert findings[0].rule == "IMAGE_EXIF_XMP"

    b64_clean = base64.b64encode(_make_clean_jpeg()).decode("ascii")
    clean_html = f'<html><body><img src="data:image/jpeg;base64,{b64_clean}"></body></html>'
    assert not scan_embedded_base64_images(clean_html, "index.html")


def test_pr_metadata_title_and_body_scanned(tmp_path: Path):
    bl = compile_blocklist("SecretOwnerHandle\n")
    event_file = tmp_path / "event.json"
    event_file.write_text(
        json.dumps({"pull_request": {"title": "Add profile", "body": "Approved by SecretOwnerHandle"}}),
        encoding="utf-8",
    )
    findings = scan_pr_metadata(event_file, bl)
    assert len(findings) == 1
    assert findings[0].source == "PR_BODY"


def test_commit_email_and_message_scanning(tmp_path: Path):
    repo = tmp_path / "mini_repo"
    repo.mkdir()
    subprocess.run(["git", "init", "-q"], cwd=repo, check=True)
    subprocess.run(["git", "config", "user.name", "Pegasus"], cwd=repo, check=True)
    subprocess.run(["git", "config", "user.email", "12345+pegasus@users.noreply.github.com"], cwd=repo, check=True)
    (repo / "a.txt").write_text("hello\n", encoding="utf-8")
    subprocess.run(["git", "add", "a.txt"], cwd=repo, check=True)
    subprocess.run(["git", "commit", "-q", "-m", "chore: initial clean commit"], cwd=repo, check=True)

    bl = compile_blocklist("SecretOwnerHandle\n")
    assert scan_git_commits("HEAD", bl, repo) == []

    # Now add a commit with a personal email and a secret term in the message
    subprocess.run(["git", "config", "user.email", "someone@example.com"], cwd=repo, check=True)
    (repo / "b.txt").write_text("world\n", encoding="utf-8")
    subprocess.run(["git", "add", "b.txt"], cwd=repo, check=True)
    subprocess.run(["git", "commit", "-q", "-m", "feat: mention SecretOwnerHandle"], cwd=repo, check=True)

    findings = scan_git_commits("HEAD~1..HEAD", bl, repo)
    rules = {f.rule for f in findings}
    assert "PERSONAL_COMMIT_EMAIL" in rules
    assert "BLOCKLIST_L1" in rules


def test_staged_repo_passes_cleanly():
    repo_root = Path(__file__).resolve().parent.parent
    synthetic_secret = "".join(["Synthetic", "Secret", "Token"])
    bl = compile_blocklist(f"{synthetic_secret}\n")
    findings = scan_directory(repo_root, bl)
    assert findings == []


def test_cli_fails_closed_without_secret(monkeypatch):
    monkeypatch.delenv("PRIVACY_BLOCKLIST_REGEX", raising=False)
    repo_root = Path(__file__).resolve().parent.parent
    assert main(["--root", str(repo_root)]) == 2
    assert main(["--root", str(repo_root), "--allow-empty-secret"]) == 0
