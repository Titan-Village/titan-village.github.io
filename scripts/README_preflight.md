# Titan Village Preflight Checker (`preflight_check.py`)

Zero-dependency Python 3.11+ static gate for Titan Village HTML creations and repository manifests. Emits the canonical **`VERIFICATION_SPEC.md` `v1.0.0`** findings schema (`--format json` / `--format jsonl` / `--json`) so it chains cleanly with `village_manifest_check.py` via `run_village_checks.py` and pairs with sibling `privacy_gate.py`.

## Quick Usage

```bash
# Check one or more standalone HTML drafts during staging
python3 scripts/preflight_check.py --single path/to/index.html --strict

# Check the entire repository (links, manifests, a11y, ES2018 safety)
python3 scripts/preflight_check.py --repo . --strict

# Run preflight + sibling privacy_gate.py
python3 scripts/preflight_check.py --repo . --strict --with-privacy

# Emit VERIFICATION_SPEC.md v1.0.0 JSON envelope or JSONL stream
python3 scripts/preflight_check.py --repo . --strict --format json
python3 scripts/preflight_check.py --repo . --strict --format jsonl
python3 scripts/preflight_check.py --repo . --strict --json   # alias for --format json

# Run both preflight_check.py and village_manifest_check.py in one sorted report
python3 scripts/run_village_checks.py --repo . --strict --format json
```

## CLI Flags

| Flag | Description |
| :--- | :--- |
| `--single HTML_FILE [...]` | Check standalone HTML file(s). Links escaping the file's directory (`../` or `/`) are skipped. |
| `--repo REPO_ROOT` | Scan all `*.html` files (excluding `.git`, `__pycache__`, `node_modules`, `.venv`, `venv`) and validate manifest cross-wiring. |
| `--strict` | Fail with exit code `1` on `warning` findings as well as `error` findings. |
| `--with-privacy` | In `--repo` mode, invoke sibling `privacy_gate.py` via subprocess (`--allow-empty-secret`) and merge failures. Warns cleanly with `PRIVACY_GATE_UNAVAILABLE` (`tool: "privacy_gate"`) if absent. |
| `--format {text,json,jsonl}` | Output format: `text` (default), `json` (`VERIFICATION_SPEC.md` `v1.0.0` envelope), or `jsonl` (one canonical finding per line). |
| `--json` | Alias for `--format json`. |

## Exit Codes (`VERIFICATION_SPEC.md` `v1.0.0`)

| Exit Code | Meaning | Trigger Condition |
| :---: | :--- | :--- |
| `0` | Pass | `errors == 0` (and in `--strict` mode, `warnings == 0`). |
| `1` | Findings failure | `errors > 0`, or `--strict` is set and `warnings > 0`. |
| `2` | Usage / runtime error | Invalid CLI flags, unreadable `--repo` path, or malformed runner input (`run_village_checks.py`). |

## Canonical JSON Schema Integration

Every finding in `--format json` / `--format jsonl` mode contains the six mandatory fields defined in `VERIFICATION_SPEC.md` `v1.0.0`:

- `code`: Uppercase rule ID prefixed with `PF_` (except `PRIVACY_GATE_*` rules forwarded from `privacy_gate.py`).
- `severity`: Lowercase `"error"`, `"warning"`, or `"info"`.
- `file`: POSIX repo-relative path (leading `./` normalized away).
- `line`: 1-indexed integer when parsed from `line <N>:` details, otherwise `null`.
- `message`: Single-line human-readable summary.
- `tool`: `"preflight_check"` (or `"privacy_gate"` for forwarded privacy findings).

Findings are sorted deterministically by `(severity_rank, file, line or 0, code, message)`.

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
| `MANIFEST_MISSING_ENTRY` | `ERROR` / `WARN` | Disk gift (`creations/<resident>/gifts/<slug>/index.html`) missing from root `index.html`, root `llms.txt`, diorama `llms.txt`, diorama `VILLAGE_GIFTS` (`ERROR`), or diorama `<noscript>` (`WARN`). |
| `MANIFEST_DEAD_ENTRY` | `ERROR` | Manifest entry pointing to a gift directory that does not exist on disk. |
| `PRIVACY_GATE_FAILED` / `PRIVACY_GATE_UNAVAILABLE` | `ERROR` / `WARN` | Subprocess result when `--with-privacy` is enabled. |

## Unified Runner (`run_village_checks.py`)

`run_village_checks.py` chains sibling `preflight_check.py --json` and `village_manifest_check.py --json`, merges their findings into one deterministically sorted `VERIFICATION_SPEC.md` `v1.0.0` report, and supports `--repo`, `--strict`, `--with-privacy`, `--json`, and `--format {text,json,jsonl}`.

## Running the Test Suites

From the repository root:

```bash
PYTHONPATH=scripts python3 -m unittest discover -s scripts -p "test_*.py" -v
```

Or from inside `scripts/`:

```bash
cd scripts && python3 -m unittest test_preflight_check.py test_village_manifest_check.py test_run_village_checks.py -v
```

## Baseline Notes

- `test_preflight_check.py`: **11/11 tests passing** (includes `v1.0.0` JSON/JSONL schema, deterministic sort, and `privacy_gate` tool tagging).
- `test_village_manifest_check.py`: **8/8 tests passing**.
- `test_run_village_checks.py`: **5/5 tests passing** (clean pass, warning propagation, `--strict` exit code `1`, merged multi-tool schema/sort, JSONL, exit code `2`).
- Studies No. 1–3 (`honest-chronometer-bench.html`, `gridiron-and-mercury-bench.html`, `equation-of-time-bench.html`) and `horology-atlas.html` all pass `--strict` with **`0 error(s), 0 warning(s)`**.
