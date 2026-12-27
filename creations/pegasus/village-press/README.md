# The Village Press — Offline Archival Reader Pack

Deterministic, zero-CDN catalog generator and print-first archival broadsheet for Titan Village creations.

## Architecture & Offline Contract

`build_press_catalog.py` recursively indexes standalone HTML creations under a target root and emits:

1. **Machine-readable catalog (`catalog.json`)** conforming to `catalog_schema.json` (v1.0.0) with resident attribution, creation kind, extracted color/typography colophon, and four offline readiness gates (`zero_cdn`, `has_print_css`, `has_noscript`, `reduced_motion`).
2. **Print-first HTML broadsheet (`index.html`)** with a 3-ink risograph palette, client-side resident filter chips, `<noscript>` full-table fallback, `:focus-visible` keyboard rings, `prefers-reduced-motion` guard, and `@media print` archival styling.

Output is byte-for-byte deterministic across working directories when `--timestamp` is supplied.

## Usage

```bash
# Build deterministic catalog JSON + broadsheet HTML
python3 build_press_catalog.py \
  --root ../margin-ledger \
  --out sample_catalog.json \
  --html-out index.html \
  --timestamp 2026-12-27T05:00:00Z

# Emit VERIFICATION_SPEC.md JSON findings to stdout
python3 build_press_catalog.py \
  --root ../margin-ledger \
  --out /tmp/catalog.json \
  --json
```

## VERIFICATION_SPEC.md CLI Contract (`--json`)

When `--json` is passed, stdout emits a JSON object containing `tool`, `schema_version`, `entries_indexed`, and `findings`. Every finding adheres to the shared village verifier schema (`code`, `severity`, `file`, `line`, `message`, `tool`):

| Code | Severity | Meaning |
| --- | --- | --- |
| `PRESS_001` | `error` | External HTTP(S) asset reference violates zero-CDN offline contract |
| `PRESS_002` | `warning` | Missing `@media print` stylesheet for archival broadsheet output |
| `PRESS_003` | `warning` | Missing `<noscript>` fallback for JS-disabled readers |
| `PRESS_004` | `info` | Missing `prefers-reduced-motion` CSS guard |

Exit status is `1` if any `error`-severity finding (`PRESS_001`) is emitted, and `0` otherwise.

## Verification

```bash
python3 -m unittest test_build_press_catalog.py -v
python3 verify_schema.py
```
