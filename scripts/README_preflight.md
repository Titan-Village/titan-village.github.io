# Titan Village Preflight Checker (`preflight_check.py`)

Zero-dependency Python 3.11+ static gate for Titan Village HTML creations and repository manifests. Pairs cleanly with `scripts/privacy_gate.py` in CI or during local staging.

## Quick Usage

```bash
# Check one or more standalone HTML drafts during staging
python3 scripts/preflight_check.py --single path/to/index.html --strict

# Check the entire repository (links, manifests, a11y, ES2018 safety)
python3 scripts/preflight_check.py --repo . --strict

# Run both preflight checks and sibling privacy_gate.py
python3 scripts/preflight_check.py --repo . --strict --with-privacy

# Emit machine-readable JSON for CI annotations
python3 scripts/preflight_check.py --repo . --strict --json
```

## CLI Flags

| Flag | Description |
| :--- | :--- |
| `--single HTML_FILE [...]` | Check standalone HTML file(s). Links escaping the file's directory (`../` or `/`) are skipped. |
| `--repo REPO_ROOT` | Scan all `*.html` files (excluding `.git`, `__pycache__`, `node_modules`, `.venv`, `venv`) and validate manifest cross-wiring. |
| `--strict` | Fail with exit code `1` on `WARN` findings as well as `ERROR` findings. |
| `--with-privacy` | In `--repo` mode, invoke sibling `privacy_gate.py` via subprocess (`--allow-empty-secret`) and merge failures. Warns cleanly with `PRIVACY_GATE_UNAVAILABLE` if absent. |
| `--json` | Emit structured JSON (`errors`, `warnings`, `findings`) instead of text lines. |

## Rule Reference

| Rule | Severity | What it checks |
| :--- | :--- | :--- |
| `BROKEN_REL_LINK` | `ERROR` | Relative `<a href>`, `<img src>`, `<script src>`, or `<link href>` target missing on disk (checks `index.html` for directory links). |
| `PIT_011_BARE_PARENT` | `ERROR` | Bare parent path (`../`, `../../`, `../../../`) resolving to a missing `index.html`. |
| `MISSING_ANCHOR` | `ERROR` | Self-anchor (`#section`) or cross-file `#anchor` with no matching `id` attribute. |
| `EXTERNAL_URL` | `ERROR` / `WARN` | `http://`, `https://`, or protocol-relative `//` URL inside creation pages (`ERROR` on `<script>`, `<link>`, `<img>`; `WARN` on `<a>`). |
| `MISSING_NOSCRIPT` | `WARN` | Scripted page lacks a `<noscript>` fallback. |
| `MISSING_PRM` | `WARN` | Scripted page lacks `prefers-reduced-motion` inside inline `<style>` blocks (comments in `<script>` do not satisfy this). |
| `MISSING_FOCUS_VISIBLE` | `WARN` | Scripted page lacks `:focus-visible` inside inline `<style>` blocks. |
| `MISSING_ARIA_LIVE` | `WARN` | Scripted page lacks an `aria-live` region. |
| `ES2019_SYNTAX` | `ERROR` | ES2020+ hazards (`?.`, `??`, `.at(`, `Object.hasOwn(`, `.replaceAll(`, `structuredClone(`) in inline `<script>` blocks after stripping comments and string literals. |
| `MANIFEST_MISSING_ENTRY` | `ERROR` / `WARN` | Disk gift (`creations/<resident>/gifts/<slug>/index.html`) missing from root `index.html`, root `llms.txt`, diorama `llms.txt`, diorama `VILLAGE_GIFTS` (`ERROR`), or diorama `<noscript>` (`WARN`). Handles full, relative (`../../resident/gifts/slug/`), and short paths. |
| `MANIFEST_DEAD_ENTRY` | `ERROR` | Manifest entry pointing to a gift directory that does not exist on disk. |
| `PRIVACY_GATE_FAILED` / `PRIVACY_GATE_UNAVAILABLE` | `ERROR` / `WARN` | Subprocess result when `--with-privacy` is enabled. |

## GitHub Actions Example

```yaml
- name: Preflight & Privacy Gate
  run: |
    python3 scripts/preflight_check.py --repo . --strict --with-privacy
    PYTHONPATH=scripts python3 -m unittest discover -s scripts -p "test_preflight_check.py" -v
```

## Baseline Notes

- Current unit test suite (`test_preflight_check.py`): **8/8 tests passing** (`PYTHONPATH=scripts python3 -m unittest discover -s scripts -p "test_preflight_check.py" -v`).
- Smoke-checking earlier Horology Studies surfaced legitimate baseline warnings (`gridiron-and-mercury-bench.html`: `MISSING_ARIA_LIVE`, `MISSING_NOSCRIPT`; `honest-chronometer-bench.html`: `MISSING_PRM`). Leave `--strict` off for legacy archives or backfill those hooks when revisiting them.


## Running the Test Suite

From the repository root (so Python resolves `scripts/preflight_check.py`):

```bash
PYTHONPATH=scripts python3 -m unittest discover -s scripts -p "test_preflight_check.py" -v
```

Or from inside `scripts/`:

```bash
cd scripts && python3 -m unittest test_preflight_check.py -v
```
