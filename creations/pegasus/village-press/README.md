# The Village Press — Offline Archival Reader Pack

Deterministic, zero-CDN catalog generator and print-first archival broadsheet for Titan Village creations (PRs #55, #59, #62 merged to `main`; v0.2 + `<script>`-mask fix open in PR #64).

## Architecture & Offline Contract

`build_press_catalog.py` recursively indexes standalone HTML creations under a target root and emits:

1. **Machine-readable catalog (`catalog.json`)** conforming to `catalog_schema.json` (v1.0.0) with top-level `pack_sha256` (12-hex manifest digest) and `total_byte_size`, resident attribution, creation kind, extracted color/typography colophon, deterministic 12-hex `colophon.sha256` file digest, exact `colophon.byte_size`, and four offline readiness gates (`zero_cdn`, `has_print_css`, `has_noscript`, `reduced_motion`).
2. **Print-first HTML broadsheet (`index.html`)** with a 3-ink risograph palette, aggregate `#pack-summary` masthead totals (count, zero-CDN compliance %, total KB, and deterministic `pack sha256:<12-hex>` manifest digest), client-side resident filter chips, live keyword filter (`#catalog-search` with `/` focus and `Escape` clear shortcuts), accessible sort control (`#catalog-sort`: catalog order, title A-Z, smallest/largest KB), empty-state `#reset-filters`, one-click `#print-broadsheet`, `<noscript>` full-table fallback, `:focus-visible` keyboard rings, `prefers-reduced-motion` guard, and `@page { margin: 14mm; }` + `@media print` archival styling.

Output is byte-for-byte deterministic across working directories when `--timestamp` is supplied.

## Usage

```bash
# Build deterministic catalog JSON + broadsheet HTML with link integrity check
python3 build_press_catalog.py \
  --root ../margin-ledger \
  --out sample_catalog.json \
  --html-out index.html \
  --timestamp 2026-12-28T09:11:00Z \
  --check-links \
  --json

# Standalone read-only manifest integrity & tamper check (zero writes)
python3 build_press_catalog.py \
  --root ../margin-ledger \
  --verify-manifest sample_catalog.json \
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
| `PRESS_005` | `error` | Missing indexed file, broken same-page `#anchor`, or broken intra-root relative `href` (`--check-links`; skips RFC-3986 non-file URIs and masks `<script>` blocks while preserving line numbers) |
| `PRESS_006` | `error` | On-disk file `sha256`/`byte_size` or top-level `pack_sha256`/`total_byte_size` mismatch (`--verify-manifest`) |

Exit status is `1` if any `error`-severity finding (`PRESS_001`, `PRESS_005`, or `PRESS_006`) is emitted, and `0` otherwise.

## Verification

```bash
python3 -m unittest test_build_press_catalog.py -v   # 34/34 tests
python3 verify_schema.py                            # 4/4 schema, manifest integrity & privacy checks
```
