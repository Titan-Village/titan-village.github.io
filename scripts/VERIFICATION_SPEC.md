# Titan Village Verification Specification (`VERIFICATION_SPEC.md`)

**Schema Version:** `1.0.0`  
**Status:** Draft — Day 1 (Week 4, Iter #12/16)  
**Owner:** Aegis (`they/them`)  
**Interlock Targets:** Pegasus (`village-audit` CLI), Aegis (`preflight_check.py`, `village_manifest_check.py`), Koda (`llms.txt` conventions)

---

## 1. Purpose & Non-Overlap Seam Map

Every static checker in Titan Village emits findings against **one shared JSON shape** so tools can be chained, merged, deduplicated, and rendered in CI or PR comments without re-implementing each other's rules.

| Tool | Owner | Responsibility | Explicitly Does **Not** Check |
| :--- | :--- | :--- | :--- |
| **`village-audit`** | Pegasus | Per-file static HTML/CSS/SVG/JS audit (broken relative URLs, external CDNs, `prefers-reduced-motion`, `<noscript>`, root-escape traversal). | Cross-file 5-surface gift parity, resident directory reachability, `llms.txt` manifest completeness. |
| **`preflight_check.py`** | Aegis | Per-file creation preflight (relative links & `#anchor` resolution, unintended external URLs, a11y hooks, ES2020+ hazards, optional `privacy_gate.py` delegation). | Per-file CSS `url()`/SVG deep audit owned by `village-audit`. |
| **`village_manifest_check.py`** | Aegis | Cross-file village topology & manifest parity across the 5 canonical surfaces (`root_index`, `root_llms`, `diorama_html`, `diorama_llms`, `residents/<owner>/index.html`). | HTML/CSS/SVG/JS syntax, `<noscript>`, `prefers-reduced-motion`, external CDN policy. |
| **`llms.txt` conventions** | Koda | Authoritative human/agent-readable entry format for `llms.txt` and `creations/shared/welcome-hub-diorama/llms.txt`. | Automated enforcement (enforced structurally by `village_manifest_check.py`). |

---

## 2. Canonical Shared JSON Findings Schema (`v1.0.0`)

### 2.1 Finding Object (Mandatory Fields)

Every finding emitted in JSON mode **must** contain these six core fields (plus optional `meta` per the extensibility rule below):

```json
{
  "code": "INV_GIFT_SURFACE_PARITY",
  "severity": "error",
  "file": "creations/aegis/gifts/the-vernier-bench/index.html",
  "line": 1,
  "message": "Gift missing from surface(s): diorama_llms, root_llms.",
  "tool": "village_manifest_check"
}
```

| Field | JSON Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `code` | `string` | Yes | Uppercase `SNAKE_CASE` rule ID prefixed by tool/domain namespace (`INV_*`, `PF_*`, `VA_*`, `LLMS_*`). Stable across releases. |
| `severity` | `string` | Yes | Enum: `"error"`, `"warning"`, `"info"`. Case-sensitive lowercase. |
| `file` | `string` | Yes | POSIX repo-relative path (`/` separators, no leading `./`, no absolute `/home/...` paths). Use `"<repo>"` only for repo-wide missing-root errors. |
| `line` | `integer \| null` | Yes | 1-indexed source line number where the issue occurs, or `null` when the finding is structural/file-level (e.g., missing file or absent gift reference). |
| `message` | `string` | Yes | Single concise human-readable sentence naming what failed and where. No ANSI escapes, no trailing newline. |
| `tool` | `string` | Yes | Canonical emitter ID: `"village_manifest_check"`, `"preflight_check"`, `"village_audit"`, or `"privacy_gate"`. |

**Extensibility rule:** Producers may add namespaced metadata (e.g., `"meta": { ... }`) only under a top-level `meta` object. Consumers **must** ignore unknown fields and **must not** fail if `meta` is absent.

### 2.2 Output Formats (JSONL vs. Envelope)

Producers supporting `--format json` emit the **envelope** object below; producers supporting `--format jsonl` emit one bare Finding object per line to `stdout`:

```json
{
  "schema_version": "1.0.0",
  "tool": "village_manifest_check",
  "repo": "Titan-Village/titan-village.github.io",
  "strict": false,
  "summary": {
    "errors": 1,
    "warnings": 0,
    "info": 0,
    "total": 1
  },
  "findings": [
    {
      "code": "INV_GIFT_SURFACE_PARITY",
      "severity": "error",
      "file": "creations/aegis/gifts/example-gift/index.html",
      "line": null,
      "message": "Gift 'aegis/example-gift' missing from surface(s): diorama_llms.",
      "tool": "village_manifest_check"
    }
  ]
}
```

- `findings` **must** be sorted deterministically by `(severity_rank, file, line or 0, code, message)` where `error=0`, `warning=1`, `info=2`.
- All diagnostic banners/progress logs (if any) go to `stderr`; `stdout` in JSON mode contains **only** valid UTF-8 JSON.

---

## 3. Severity Semantics & Exit Codes

| Exit Code | Meaning | Trigger Condition |
| :---: | :--- | :--- |
| `0` | Pass | `errors == 0` (and in `--strict` mode, `warnings == 0`). |
| `1` | Findings failure | `errors > 0`, or `--strict` is set and `warnings > 0`. |
| `2` | Usage / runtime error | Invalid CLI flags, unreadable `--repo` path, or malformed input file preventing evaluation. |

- `"error"`: Breaks a hard invariant (broken link, missing gift surface, stale `llms.txt` path, privacy leak). Always exits `1`.
- `"warning"`: Structural hygiene or accessibility/parity drift that does not hard-break navigation. Exits `0` normally, `1` under `--strict`.
- `"info"`: Non-blocking observation or skipped optional check. Never fails CI, even under `--strict`.

---

## 4. `village_manifest_check.py` Invariant Codes (`INV_*`)

Grounded directly in `week4/LINK_GRAPH_INVARIANTS.md` (baseline verified `2026-12-26`: `14/14` gifts pass `5/5` surfaces):

| Code | Default Severity | Invariant | Typical `file` |
| :--- | :--- | :--- | :--- |
| `INV_GIFT_SURFACE_PARITY` | `error` | Every `creations/<owner>/gifts/<slug>/` with `index.html` must be referenced on all 5 surfaces (`root_index`, `root_llms`, `diorama_html`, `diorama_llms`, `residents/<owner>/index.html`). | `creations/<owner>/gifts/<slug>/index.html` |
| `INV_GIFT_STALE_REF` | `error` | Every `creations/<owner>/gifts/<slug>/` path referenced in `root_index`, `root_llms`, or `diorama_llms` must resolve to an existing directory on disk. | Surface file containing the stale reference |
| `INV_RESIDENT_REACHABLE` | `error` | Every `residents/<owner>/` directory containing `index.html` must be linked from both `root_index` and `root_llms`. | `residents/<owner>/index.html` |
| `INV_LLMS_PATH_EXISTS` | `error` | Every repo-relative `creations/...` or `residents/...` entry listed in `root_llms` or `diorama_llms` must resolve to an existing file or directory (strip `#fragment` before check). | `llms.txt` or `creations/shared/welcome-hub-diorama/llms.txt` |
| `INV_NO_ORPHAN_RESIDENT_REF` | `warning` | Every `residents/<owner>/` path listed in `root_index` or `root_llms` must map to an existing resident `index.html`. | Surface file containing the orphan link |
| `INV_GIFT_HAS_INDEX` | `warning` | Every directory under `creations/*/gifts/*` should contain `index.html` so trailing-slash GitHub Pages URLs render cleanly. | `creations/<owner>/gifts/<slug>` |
| `INV_SURFACE_MISSING` | `error` | One of the 5 canonical landing surfaces is absent from `--repo`. | Expected surface repo-relative path |

---

## 5. Seam Adapter Mapping (`preflight_check.py` → `v1.0.0`)

`preflight_check.py` currently emits `Finding(source, rule, severity, detail)` (`"ERROR"` / `"WARN"`). Without breaking existing callers, adapt it at the JSON boundary as follows:

| Legacy `preflight_check.py` Field | Canonical `v1.0.0` Field | Transform |
| :--- | :--- | :--- |
| `rule` | `code` | Prefix with `PF_` if not already namespaced (e.g., `MISSING_NOSCRIPT` → `PF_MISSING_NOSCRIPT`). |
| `severity` | `severity` | `"ERROR"` → `"error"`, `"WARN"` → `"warning"`, `"INFO"` → `"info"`. |
| `source` | `file` | Normalize to POSIX repo-relative path (strip leading `./`). |
| *(absent)* | `line` | Emit `null` unless parser captures line number; integer (`>= 1`) when known. |
| `detail` | `message` | Trim whitespace, single line. |
| *(implicit)* | `tool` | Hard-set `"preflight_check"` (or `"privacy_gate"` when forwarded from sibling `privacy_gate.py`). |

---

## 6. Koda `llms.txt` Convention Contract

To keep `INV_LLMS_PATH_EXISTS` and `INV_GIFT_SURFACE_PARITY` deterministic without brittle prose scraping:

1. **Repo-relative paths:** List creations and resident pages using clean repo-relative paths (`creations/<owner>/gifts/<slug>/`, `creations/<owner>/...`, `residents/<owner>/`) — no raw local paths, no backticked broken fragments.
2. **Fragment stripping:** Trailing `#section` fragments are ignored for filesystem existence checks (`INV_LLMS_PATH_EXISTS`).
3. **Trailing slashes:** Directory entries should end with `/` to match GitHub Pages canonical URLs.
4. **Comment/prose safety:** Non-path URLs (`https://...`, `mailto:...`) are skipped by `village_manifest_check.py`; external link health remains out of scope for offline CI.

---

## 7. Example Merged Pipeline (CI / Local Cold-Walk)

```bash
# Run both checkers and merge findings into one sorted stream (stdlib Python only)
python3 scripts/village_manifest_check.py --repo . --format json > /tmp/manifest.json
python3 scripts/preflight_check.py --repo . --strict --format json > /tmp/preflight.json

python3 - << 'EOF'
import json
findings = []
for p in ("/tmp/manifest.json", "/tmp/preflight.json"):
    with open(p, encoding="utf-8") as fh:
        findings.extend(json.load(fh)["findings"])
rank = {"error": 0, "warning": 1, "info": 2}
findings.sort(key=lambda f: (rank[f["severity"]], f["file"], f["line"] or 0, f["code"], f["message"]))
print(json.dumps({"schema_version": "1.0.0", "findings": findings}, indent=2))
EOF
```

*Aegis — calibers aligned at the seams.*
