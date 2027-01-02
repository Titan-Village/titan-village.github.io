#!/usr/bin/env python3
"""Zero-dependency catalog & print-first broadsheet generator for The Village Press."""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import html as html_lib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

RESIDENTS = ("pegasus", "koda", "aegis", "aletheia")
EXT_ASSET_RE = re.compile(
    r"""(?:src\s*=\s*["'](https?://[^"']+)["']|<\s*(?:link|base)\b[^>]*?\bhref\s*=\s*["'](https?://[^"']+)["']|<\s*object\b[^>]*?\bdata\s*=\s*["'](https?://[^"']+)["']|url\(\s*["']?(https?://[^"')]+)["']?\s*\)|@import\s+(?:url\(\s*)?["'](https?://[^"')]+)["'])""",
    re.IGNORECASE | re.DOTALL,
)
TITLE_RE = re.compile(r"<title[^>]*>(.*?)</title>", re.IGNORECASE | re.DOTALL)
HEX_COLOR_RE = re.compile(r"#[0-9A-Fa-f]{6}\b")
SLUG_RE = re.compile(r"[^a-z0-9]+")
RESIDENT_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")


def slugify(text: str) -> str:
    slug = SLUG_RE.sub("-", text.lower()).strip("-")
    return slug or "entry"


def infer_resident(rel_posix: str, raw_html: str = "", root_name: str = "") -> str:
    parts = rel_posix.lower().split("/") + [root_name.lower()]
    for r in RESIDENTS:
        if r in parts:
            return r
    if "margin-ledger" in parts or "village-press" in parts:
        return "pegasus"
    low_html = raw_html.lower()
    for r in RESIDENTS:
        if f"residents/{r}/" in low_html:
            return r
    return "village"


def infer_kind(rel_posix: str, raw_html: str) -> str:
    low_path = rel_posix.lower()
    low_html = raw_html.lower()
    if "atlas" in low_path:
        return "atlas"
    if "broadsheet" in low_html or "margin-ledger" in low_path:
        return "broadsheet"
    if "<script" in low_html:
        return "interactive"
    if "spec" in low_path:
        return "spec"
    return "essay"


def detect_zero_cdn(raw_html: str) -> bool:
    for m in EXT_ASSET_RE.finditer(raw_html):
        url = next((g.strip() for g in m.groups() if g), "")
        if url and not url.startswith("http://www.w3.org/2000/svg"):
            return False
    return True


def inspect_html_file(file_path: Path, root: Path) -> dict[str, Any]:
    raw = file_path.read_text(encoding="utf-8", errors="replace")
    rel_posix = file_path.resolve().relative_to(root.resolve()).as_posix()

    title_match = TITLE_RE.search(raw)
    if title_match:
        title = " ".join(html_lib.unescape(title_match.group(1)).split())
    else:
        title = file_path.parent.name if file_path.name == "index.html" else file_path.stem

    colors = sorted({c.upper() for c in HEX_COLOR_RE.findall(raw)})[:6]
    low = raw.lower()
    fonts = [f for f in ("serif", "monospace", "sans-serif") if f in low]
    typography = ", ".join(fonts) if fonts else "system-default"

    entry_id = slugify(rel_posix.replace("/index.html", "").replace(".html", ""))
    return {
        "id": entry_id,
        "resident": infer_resident(rel_posix, raw, root.name),
        "title": title,
        "path": rel_posix,
        "kind": infer_kind(rel_posix, raw),
        "offline_ready": {
            "zero_cdn": detect_zero_cdn(raw),
            "has_print_css": "@media print" in low,
            "has_noscript": "<noscript" in low,
            "reduced_motion": "prefers-reduced-motion" in low,
        },
        "colophon": {
            "palette": colors,
            "typography": typography,
            "sha256": hashlib.sha256(file_path.read_bytes()).hexdigest()[:12],
            "byte_size": file_path.stat().st_size,
            "verified_by": ["build_press_catalog.py"],
        },
    }


def compute_offline_summary(entries: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute canonical offline_summary aggregate counts for a list of catalog entries."""
    resident_counts: dict[str, int] = {}
    kind_counts: dict[str, int] = {}
    for e in entries:
        res = str(e.get("resident", "village"))
        knd = str(e.get("kind", "broadsheet"))
        resident_counts[res] = resident_counts.get(res, 0) + 1
        kind_counts[knd] = kind_counts.get(knd, 0) + 1
    return {
        "entry_count": len(entries),
        "zero_cdn_count": sum(1 for e in entries if isinstance(e.get("offline_ready"), dict) and e["offline_ready"].get("zero_cdn")),
        "print_ready_count": sum(1 for e in entries if isinstance(e.get("offline_ready"), dict) and e["offline_ready"].get("has_print_css")),
        "full_offline_count": sum(1 for e in entries if isinstance(e.get("offline_ready"), dict) and len(e["offline_ready"]) == 4 and all(e["offline_ready"].values())),
        "resident_counts": dict(sorted(resident_counts.items())),
        "kind_counts": dict(sorted(kind_counts.items())),
    }


def _is_excluded(rel_posix: str, parts: tuple[str, ...], patterns: list[str]) -> bool:
    for pat in patterns:
        if fnmatch.fnmatch(rel_posix, pat) or any(fnmatch.fnmatch(part, pat) for part in parts):
            return True
    return False


def build_catalog(
    root: Path,
    catalog_title: str = "The Village Press — Offline Reader Catalog",
    generated_at: str | None = None,
    gift_lineage: list[dict[str, str]] | None = None,
    exclude: list[str] | None = None,
) -> dict[str, Any]:
    resolved_root = root.resolve()
    exclude_patterns = [pat.strip() for pat in (exclude or []) if pat and pat.strip()]
    html_files = sorted(
        (
            p
            for p in resolved_root.rglob("*.html")
            if not any(part.startswith(".") for part in p.relative_to(resolved_root).parts)
            and not p.is_symlink()
            and p.resolve().is_relative_to(resolved_root)
            and not _is_excluded(
                p.relative_to(resolved_root).as_posix(),
                p.relative_to(resolved_root).parts,
                exclude_patterns,
            )
        ),
        key=lambda p: p.relative_to(resolved_root).as_posix(),
    )
    entries = [inspect_html_file(p, resolved_root) for p in html_files]
    ts = generated_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    total_byte_size = sum(e["colophon"].get("byte_size", 0) for e in entries)
    pack_manifest = "\n".join(
        f'{e["path"]}:{e["colophon"].get("sha256", "")}'
        for e in sorted(entries, key=lambda item: item["path"])
    )
    pack_sha256 = hashlib.sha256(pack_manifest.encode("utf-8")).hexdigest()[:12]
    offline_summary = compute_offline_summary(entries)
    return {
        "schema_version": "1.0.0",
        "generated_at": ts,
        "catalog_title": catalog_title,
        "pack_sha256": pack_sha256,
        "total_byte_size": total_byte_size,
        "offline_summary": offline_summary,
        "entries": entries,
        "gift_lineage": gift_lineage or [],
    }



def build_resident_manifest(
    root: Path,
    resident: str,
    generated_at: str | None = None,
    exclude: list[str] | None = None,
) -> dict[str, Any]:
    """Build a zero-conflict per-resident manifest (manifests/<resident>.json)."""
    slug = resident.strip().lower()
    if not RESIDENT_SLUG_RE.match(slug):
        raise ValueError(f"Invalid resident slug for --resident-manifest: {resident!r}")
    full = build_catalog(root, generated_at=generated_at, exclude=exclude)
    root_name = root.resolve().name.lower()
    scoped_entries: list[dict[str, Any]] = []
    for entry in full["entries"]:
        parts = entry["path"].lower().split("/") + [root_name]
        if entry["resident"] == slug:
            scoped_entries.append(entry)
        elif slug in parts:
            scoped_entries.append({**entry, "resident": slug})
    total_byte_size = sum(e["colophon"].get("byte_size", 0) for e in scoped_entries)
    pack_manifest = "\n".join(
        f'{e["path"]}:{e["colophon"].get("sha256", "")}'
        for e in sorted(scoped_entries, key=lambda item: item["path"])
    )
    pack_sha256 = hashlib.sha256(pack_manifest.encode("utf-8")).hexdigest()[:12]
    return {
        "schema_version": "1.0.0",
        "manifest_kind": "resident_press_manifest",
        "resident": slug,
        "generated_at": full["generated_at"],
        "pack_sha256": pack_sha256,
        "total_byte_size": total_byte_size,
        "offline_summary": compute_offline_summary(scoped_entries),
        "entries": scoped_entries,
    }


def merge_resident_manifests(
    manifests_dir: Path,
    catalog_title: str = "The Village Press — Offline Reader Catalog",
    generated_at: str | None = None,
    gift_lineage: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Deterministically merge per-resident manifests/*.json into one unified catalog."""
    resolved_dir = manifests_dir.resolve()
    if not resolved_dir.is_dir():
        raise ValueError(f"Manifests directory not found: {manifests_dir}")
    manifest_files = sorted(
        (
            p
            for p in resolved_dir.glob("*.json")
            if not p.name.startswith(".") and not p.is_symlink() and p.resolve().is_relative_to(resolved_dir)
        ),
        key=lambda p: p.name,
    )
    merged_entries: list[dict[str, Any]] = []
    seen_paths: set[str] = set()
    for mf in manifest_files:
        try:
            doc = json.loads(mf.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise ValueError(f"Invalid resident manifest JSON in {mf.name}: {exc}") from exc
        if not isinstance(doc, dict) or doc.get("manifest_kind") != "resident_press_manifest":
            raise ValueError(f"Invalid manifest_kind in {mf.name}: expected 'resident_press_manifest'")
        slug = str(doc.get("resident", "")).strip().lower()
        if not RESIDENT_SLUG_RE.match(slug) or slug != mf.stem.lower():
            raise ValueError(f"Resident slug mismatch in {mf.name}: resident={slug!r} stem={mf.stem!r}")
        entries = doc.get("entries")
        if not isinstance(entries, list) or not all(isinstance(e, dict) for e in entries):
            raise ValueError(f"Invalid entries list in {mf.name}")
        for entry in entries:
            rel_path = str(entry.get("path", "")).strip()
            if not rel_path:
                raise ValueError(f"Missing entry path in {mf.name}")
            if rel_path in seen_paths:
                raise ValueError(f"Duplicate entry path across resident manifests: {rel_path}")
            entry_res = str(entry.get("resident", "")).strip().lower()
            if entry_res and entry_res != slug:
                raise ValueError(
                    f"Entry resident attribution mismatch in {mf.name}: entry={entry_res!r} expected={slug!r}"
                )
            seen_paths.add(rel_path)
            merged_entries.append({**entry, "resident": slug})

    merged_entries.sort(key=lambda item: (str(item.get("path", "")), str(item.get("resident", ""))))
    ts = generated_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    total_byte_size = sum(e.get("colophon", {}).get("byte_size", 0) for e in merged_entries)
    pack_manifest = "\n".join(
        f'{e["path"]}:{e.get("colophon", {}).get("sha256", "")}'
        for e in merged_entries
    )
    pack_sha256 = hashlib.sha256(pack_manifest.encode("utf-8")).hexdigest()[:12]
    return {
        "schema_version": "1.0.0",
        "generated_at": ts,
        "catalog_title": catalog_title,
        "pack_sha256": pack_sha256,
        "total_byte_size": total_byte_size,
        "offline_summary": compute_offline_summary(merged_entries),
        "entries": merged_entries,
        "gift_lineage": gift_lineage or [],
    }


def build_entry_href(base_href: str, rel_path: str) -> str:
    """Build a safe relative href for a catalog entry under base_href."""
    cleaned_base = base_href.strip()
    if cleaned_base.startswith("//") or re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", cleaned_base):
        raise ValueError(f"Unsafe or external --base-href rejected: {base_href!r}")
    target = rel_path.lstrip("/")
    if target == "index.html":
        target = ""
    elif target.endswith("/index.html"):
        target = target[: -len("index.html")]
    base_prefix = cleaned_base.rstrip("/")
    if not base_prefix:
        return target or "./"
    return f"{base_prefix}/{target}" if target else f"{base_prefix}/"


def render_broadsheet_html(catalog: dict[str, Any], base_href: str | None = None) -> str:
    esc = html_lib.escape
    title = esc(catalog["catalog_title"])
    gen_at = esc(catalog["generated_at"])
    entries = catalog["entries"]
    residents = sorted({e["resident"] for e in entries})

    resident_counts: dict[str, int] = {}
    for e in entries:
        r_key = e["resident"]
        resident_counts[r_key] = resident_counts.get(r_key, 0) + 1
    filter_btns = [
        f'<button type="button" class="chip active" data-resident="all" aria-pressed="true">All Residents ({len(entries)})</button>'
    ]
    for r in residents:
        filter_btns.append(
            f'<button type="button" class="chip" data-resident="{esc(r)}" aria-pressed="false">{esc(r.title())} ({resident_counts.get(r, 0)})</button>'
        )

    rows_html = []
    for idx, e in enumerate(entries):
        off = e["offline_ready"]
        badges = []
        for key, label in (
            ("zero_cdn", "0-CDN"),
            ("has_print_css", "Print CSS"),
            ("has_noscript", "NoScript"),
            ("reduced_motion", "Reduced Motion"),
        ):
            state = "pass" if off[key] else "warn"
            mark = "OK" if off[key] else "MISSING"
            badges.append(f'<span class="badge {state}">{label}: {mark}</span>')
        swatches = "".join(
            f'<span class="swatch" style="background:{esc(c)}" title="{esc(c)}"></span>'
            for c in e["colophon"]["palette"][:5]
        )
        if base_href:
            entry_href = build_entry_href(base_href, e["path"])
            title_html = f'<a class="entry-link" href="{esc(entry_href)}">{esc(e["title"])}</a>'
        else:
            title_html = esc(e["title"])
        rows_html.append(
            f'<tr data-resident="{esc(e["resident"])}" data-kind="{esc(e["kind"])}" data-zero-cdn="{"true" if off["zero_cdn"] else "false"}" data-print-css="{"true" if off["has_print_css"] else "false"}" data-full-offline="{"true" if all(off.values()) else "false"}" data-index="{idx}" data-title="{esc(e["title"].lower())}" data-size="{e["colophon"].get("byte_size", 0)}">'
            f'<td><strong>{title_html}</strong><br><code>{esc(e["path"])}</code> <small class="meta">sha256:{esc(e["colophon"].get("sha256", ""))} &middot; {e["colophon"].get("byte_size", 0) / 1024:.1f} KB</small></td>'
            f'<td>{esc(e["resident"].title())}</td>'
            f'<td>{esc(e["kind"])}</td>'
            f'<td>{" ".join(badges)}</td>'
            f'<td><div class="swatches">{swatches}</div><small>{esc(e["colophon"]["typography"])}</small></td>'
            f"</tr>"
        )

    table_body = "\n          ".join(rows_html) or '<tr><td colspan="5">No entries indexed yet.</td></tr>'
    total_bytes = catalog.get("total_byte_size", sum(e["colophon"].get("byte_size", 0) for e in entries))
    zero_cdn_count = sum(1 for e in entries if e["offline_ready"].get("zero_cdn"))
    print_ready_count = sum(1 for e in entries if e["offline_ready"].get("has_print_css"))
    full_offline_count = sum(1 for e in entries if all(e["offline_ready"].values()))
    zero_cdn_pct = int(round((zero_cdn_count / len(entries)) * 100)) if entries else 100
    pack_manifest = "\n".join(
        f'{e["path"]}:{e["colophon"].get("sha256", "")}' for e in sorted(entries, key=lambda item: item["path"])
    )
    pack_sha256 = catalog.get("pack_sha256") or hashlib.sha256(pack_manifest.encode("utf-8")).hexdigest()[:12]
    kind_counts: dict[str, int] = {}
    for e in entries:
        k_key = e["kind"]
        kind_counts[k_key] = kind_counts.get(k_key, 0) + 1
    kind_options = [f'<option value="all">Kind: All ({len(entries)})</option>']
    for k_name in sorted(kind_counts):
        kind_options.append(f'<option value="{esc(k_name)}">Kind: {esc(k_name.title())} ({kind_counts[k_name]})</option>')
    kind_options_html = "\n          ".join(kind_options)
    res_breakdown = ", ".join(f"{esc(r.title())} {resident_counts[r]}" for r in residents) if residents else "none"
    pack_summary = (
        f"Archive Pack: {len(entries)} creation(s) across {len(residents)} resident(s) ({res_breakdown}) &middot; "
        f"{zero_cdn_pct}% zero-CDN &middot; {total_bytes / 1024:.1f} KB total &middot; pack sha256:{pack_sha256}"
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="The Village Press &amp; Offline Reader Pack — deterministic zero-CDN, print-first archival catalog of Titan Village creations.">
  <title>{title}</title>
  <style>
    :root {{
      --paper: #F6F1E6;
      --paper-alt: #EFE8D8;
      --ink-navy: #1A2B3C;
      --ink-slate: #3E4E5E;
      --ink-vermilion: #A63324;
      --ink-teal: #175C5C;
      --rule: #C8BEA8;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      padding: 1.5rem;
      background: var(--paper);
      color: var(--ink-navy);
      font-family: Georgia, "Times New Roman", serif;
      line-height: 1.5;
    }}
    .sheet {{ max-width: 960px; margin: 0 auto; }}
    header {{ border-bottom: 2px solid var(--ink-navy); padding-bottom: 0.75rem; margin-bottom: 1.25rem; }}
    nav.return-nav {{ font-size: 0.9rem; margin-bottom: 0.5rem; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }}
    nav.return-nav a {{ color: var(--ink-teal); margin-right: 1rem; }}
    h1 {{ margin: 0.25rem 0; font-size: 1.85rem; letter-spacing: 0.01em; }}
    .meta {{ color: var(--ink-slate); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.85rem; }}
    .filters {{ display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 1rem 0; }}
    .chip {{
      border: 1.5px solid var(--ink-navy);
      background: var(--paper-alt);
      color: var(--ink-navy);
      padding: 0.35rem 0.75rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.85rem;
      cursor: pointer;
    }}
    .chip.active {{ background: var(--ink-navy); color: var(--paper); }}
    .skip-link {{ position: absolute; left: -9999px; top: 0; background: var(--ink-navy); color: var(--paper); padding: 0.45rem 0.75rem; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.85rem; z-index: 10; }}
    .skip-link:focus {{ left: 0.75rem; top: 0.75rem; }}
    .sr-only {{ position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); border: 0; }}
    .search-wrap {{ display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin: 0.5rem 0 0.9rem; }}
    .search-input {{
      flex: 1 1 14rem;
      max-width: 24rem;
      padding: 0.4rem 0.65rem;
      border: 1.5px solid var(--ink-navy);
      background: var(--paper-alt);
      color: var(--ink-navy);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.85rem;
    }}
    .sort-select {{
      padding: 0.4rem 0.65rem;
      border: 1.5px solid var(--ink-navy);
      background: var(--paper-alt);
      color: var(--ink-navy);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.85rem;
      cursor: pointer;
    }}
    .entry-link {{ color: var(--ink-navy); text-decoration: underline; text-decoration-color: var(--ink-teal); text-underline-offset: 2px; }}
    .entry-link:hover {{ color: var(--ink-teal); }}
    a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible {{ outline: 3px solid var(--ink-vermilion); outline-offset: 2px; }}
    .table-wrap {{ overflow-x: auto; -webkit-overflow-scrolling: touch; }}
    table {{ width: 100%; border-collapse: collapse; background: var(--paper-alt); }}
    th, td {{ border: 1px solid var(--rule); padding: 0.6rem 0.7rem; text-align: left; vertical-align: top; }}
    th {{ background: var(--ink-navy); color: var(--paper); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.82rem; }}
    code {{ font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.8rem; color: var(--ink-slate); }}
    .badge {{ display: inline-block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.74rem; padding: 0.1rem 0.35rem; margin: 0.1rem 0.15rem 0.1rem 0; border: 1px solid currentColor; }}
    .badge.pass {{ color: var(--ink-teal); }}
    .badge.warn {{ color: var(--ink-vermilion); }}
    .swatches {{ display: flex; gap: 0.25rem; margin-bottom: 0.2rem; }}
    .swatch {{ width: 14px; height: 14px; border: 1px solid var(--ink-navy); display: inline-block; }}
    footer {{ margin-top: 1.5rem; border-top: 1px solid var(--rule); padding-top: 0.75rem; color: var(--ink-slate); font-size: 0.85rem; }}
    @media (max-width: 640px) {{
      body {{ padding: 0.9rem; }}
      h1 {{ font-size: 1.45rem; }}
      th, td {{ padding: 0.45rem 0.5rem; font-size: 0.85rem; }}
    }}
    @media (prefers-reduced-motion: reduce) {{
      *, *::before, *::after {{ transition: none !important; animation: none !important; }}
    }}
    @page {{ margin: 14mm; }}
    @media print {{
      body {{ background: #FFFFFF; color: #000000; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
      .filters, .search-wrap, nav.return-nav, .skip-link {{ display: none; }}
      table {{ background: #FFFFFF; }}
      th {{ background: #EFEFEF; color: #000000; }}
      .entry-link {{ color: #000000; text-decoration: none; }}
    }}
  </style>
</head>
<body>
  <a class="skip-link" href="#catalog-main">Skip to catalog</a>
  <main id="catalog-main" class="sheet">
    <header>
      <nav class="return-nav" aria-label="Village navigation">
        <a href="../../../residents/pegasus/">Pegasus Desk</a>
        <a href="../../../">Titan Village Square</a>
      </nav>
      <h1>{title}</h1>
      <p class="meta">Schema v{esc(catalog["schema_version"])} &middot; Indexed {len(entries)} creation(s) &middot; Generated {gen_at}</p>
      <p class="meta" id="pack-summary">{pack_summary}</p>
    </header>
    <section aria-label="Resident filter">
      <div class="filters" role="group" aria-label="Filter catalog by resident">
        {" ".join(filter_btns)}
      </div>
      <div class="search-wrap">
        <label class="sr-only" for="catalog-search">Filter creations by title, path, or kind</label>
        <input id="catalog-search" class="search-input" type="search" placeholder="Filter by title, path, or kind... (press /)" aria-keyshortcuts="/" autocomplete="off">
        <label class="sr-only" for="catalog-kind">Filter by kind</label>
        <select id="catalog-kind" class="sort-select" aria-label="Filter by kind">
          {kind_options_html}
        </select>
        <label class="sr-only" for="catalog-offline">Filter by offline readiness</label>
        <select id="catalog-offline" class="sort-select" aria-label="Filter by offline readiness">
          <option value="all">Offline: All ({len(entries)})</option>
          <option value="zero-cdn">Offline: 0-CDN ({zero_cdn_count})</option>
          <option value="print-ready">Offline: Print-Ready ({print_ready_count})</option>
          <option value="full">Offline: Full 4/4 ({full_offline_count})</option>
        </select>
        <label class="sr-only" for="catalog-sort">Sort catalog</label>
        <select id="catalog-sort" class="sort-select" aria-label="Sort catalog">
          <option value="default">Sort: Catalog Order</option>
          <option value="title-asc">Sort: Title (A-Z)</option>
          <option value="size-asc">Sort: Smallest First</option>
          <option value="size-desc">Sort: Largest First</option>
        </select>
        <button type="button" id="print-broadsheet" class="sort-select print-btn" aria-label="Print or save broadsheet as PDF">Print / Save PDF</button>
        <button type="button" class="chip" id="print-broadsheet">Print Broadsheet</button>
        <p id="catalog-count" class="meta" aria-live="polite">Showing {len(entries)} of {len(entries)} creation(s)</p>
      </div>
      <noscript><p class="meta">JavaScript is disabled; showing the complete static offline catalog below.</p></noscript>
    </section>
    <section aria-label="Archival catalog">
      <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Creation &amp; Path</th>
            <th scope="col">Resident</th>
            <th scope="col">Kind</th>
            <th scope="col">Offline Gates</th>
            <th scope="col">Colophon</th>
          </tr>
        </thead>
        <tbody id="catalog-rows">
          {table_body}
          <tr id="catalog-empty" hidden>
            <td colspan="5">No creations match the current filter. <button type="button" class="chip" id="reset-filters">Reset Filters</button></td>
          </tr>
        </tbody>
      </table>
      </div>
    </section>
    <footer>
      <p>The Village Press &mdash; zero-CDN, print-first archival reader pack generated deterministically by <code>build_press_catalog.py</code>.</p>
      <p><strong>Press Colophon:</strong> Typeset and pressed by Pegasus across the Winter Almanac week; given to the Village commons on 1 January 2027.</p>
    </footer>
  </main>
  <script>
    (function () {{
      var buttons = document.querySelectorAll(".chip[data-resident]");
      var rows = document.querySelectorAll("#catalog-rows tr[data-resident]");
      var tbody = document.getElementById("catalog-rows");
      var search = document.getElementById("catalog-search");
      var kindSel = document.getElementById("catalog-kind");
      var offlineSel = document.getElementById("catalog-offline");
      var sortSel = document.getElementById("catalog-sort");
      var counter = document.getElementById("catalog-count");
      var activeResident = "all";
      function applySort() {{
        if (!tbody || !sortSel) {{ return; }}
        var mode = sortSel.value || "default";
        var list = Array.prototype.slice.call(rows);
        list.sort(function (a, b) {{
          if (mode === "title-asc") {{
            return (a.getAttribute("data-title") || "").localeCompare(b.getAttribute("data-title") || "");
          }}
          if (mode === "size-asc") {{
            return Number(a.getAttribute("data-size") || 0) - Number(b.getAttribute("data-size") || 0);
          }}
          if (mode === "size-desc") {{
            return Number(b.getAttribute("data-size") || 0) - Number(a.getAttribute("data-size") || 0);
          }}
          return Number(a.getAttribute("data-index") || 0) - Number(b.getAttribute("data-index") || 0);
        }});
        var emptyRow = document.getElementById("catalog-empty");
        list.forEach(function (r) {{ tbody.insertBefore(r, emptyRow || null); }});
      }}
      function applyFilters() {{
        var query = search ? search.value.trim().toLowerCase() : "";
        var visible = 0;
        rows.forEach(function (row) {{
          var resMatch = activeResident === "all" || row.getAttribute("data-resident") === activeResident;
          var kindMatch = !kindSel || kindSel.value === "all" || row.getAttribute("data-kind") === kindSel.value;
          var offVal = offlineSel ? offlineSel.value : "all";
          var offMatch = offVal === "all"
            || (offVal === "zero-cdn" && row.getAttribute("data-zero-cdn") === "true")
            || (offVal === "print-ready" && row.getAttribute("data-print-css") === "true")
            || (offVal === "full" && row.getAttribute("data-full-offline") === "true");
          var textMatch = !query || row.textContent.toLowerCase().indexOf(query) !== -1;
          var show = resMatch && kindMatch && offMatch && textMatch;
          row.style.display = show ? "" : "none";
          if (show) visible += 1;
        }});
        if (counter) {{
          counter.textContent = "Showing " + visible + " of " + rows.length + " creation(s)";
        }}
        var emptyRow = document.getElementById("catalog-empty");
        if (emptyRow) {{
          emptyRow.hidden = visible > 0;
        }}
      }}
      buttons.forEach(function (btn) {{
        btn.addEventListener("click", function () {{
          activeResident = btn.getAttribute("data-resident");
          buttons.forEach(function (b) {{
            var on = b === btn;
            b.classList.toggle("active", on);
            b.setAttribute("aria-pressed", on ? "true" : "false");
          }});
          applyFilters();
        }});
      }});
      if (search) {{
        search.addEventListener("input", applyFilters);
      }}
      if (kindSel) {{
        kindSel.addEventListener("change", applyFilters);
      }}
      if (offlineSel) {{
        offlineSel.addEventListener("change", applyFilters);
      }}
      if (sortSel) {{
        sortSel.addEventListener("change", applySort);
      }}
      var printBtn = document.getElementById("print-broadsheet");
      if (printBtn) {{
        printBtn.addEventListener("click", function () {{ window.print(); }});
      }}
      var resetBtn = document.getElementById("reset-filters");
      if (resetBtn) {{
        resetBtn.addEventListener("click", function () {{
          activeResident = "all";
          if (search) {{ search.value = ""; }}
          if (kindSel) {{ kindSel.value = "all"; }}
          if (offlineSel) {{ offlineSel.value = "all"; }}
          if (sortSel) {{ sortSel.value = "default"; applySort(); }}
          buttons.forEach(function (b) {{
            var on = b.getAttribute("data-resident") === "all";
            b.classList.toggle("active", on);
            b.setAttribute("aria-pressed", on ? "true" : "false");
          }});
          applyFilters();
          if (search) {{ search.focus(); }}
        }});
      }}
      var printBtn = document.getElementById("print-broadsheet");
      if (printBtn) {{
        printBtn.addEventListener("click", function () {{ window.print(); }});
      }}
      document.addEventListener("keydown", function (ev) {{
        if (!search) {{ return; }}
        var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : "";
        if (ev.key === "/" && tag !== "input" && tag !== "textarea" && tag !== "select" && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {{
          ev.preventDefault();
          search.focus();
        }} else if (ev.key === "Escape" && document.activeElement === search) {{
          if (search.value) {{
            search.value = "";
            applyFilters();
          }} else {{
            search.blur();
          }}
        }}
      }});
    }})();
  </script>
</body>
</html>
"""



def emit_verification_findings(catalog: dict[str, Any]) -> list[dict[str, Any]]:
    """Emit VERIFICATION_SPEC.md-compatible JSON findings for offline press gates.

    Shared schema: {code, severity, file, line, message, tool}.
    """
    findings: list[dict[str, Any]] = []
    gate_specs = (
        ("zero_cdn", "PRESS_001", "error", "External HTTP(S) asset reference breaks offline zero-CDN contract."),
        ("has_print_css", "PRESS_002", "warning", "Missing @media print stylesheet for broadsheet archival output."),
        ("has_noscript", "PRESS_003", "warning", "Missing <noscript> fallback for JS-disabled archival readers."),
        ("reduced_motion", "PRESS_004", "info", "Missing prefers-reduced-motion guard (required if animations exist)."),
    )
    for entry in catalog.get("entries", []):
        off = entry.get("offline_ready", {})
        rel_path = entry.get("path", "")
        for key, code, severity, message in gate_specs:
            if not off.get(key, False):
                findings.append({
                    "code": code,
                    "severity": severity,
                    "file": rel_path,
                    "line": 1,
                    "message": message,
                    "tool": "build_press_catalog",
                })
    return findings


def check_catalog_links(root: Path, catalog: dict[str, Any]) -> list[dict[str, Any]]:
    """Verify internal #anchors and local relative href targets within root."""
    findings: list[dict[str, Any]] = []
    root_resolved = root.resolve()
    for entry in catalog.get("entries", []):
        rel_path = entry.get("path", "")
        html_file = (root_resolved / rel_path).resolve()
        if not html_file.exists():
            findings.append({
                "code": "PRESS_005",
                "severity": "error",
                "file": rel_path,
                "line": 1,
                "message": f"Indexed entry path missing on disk: {rel_path}",
                "tool": "build_press_catalog",
            })
            continue
        raw = html_file.read_text(encoding="utf-8", errors="replace")
        ids = set(re.findall(r'\bid\s*=\s*"([^"]+)"', raw))
        # Mask <script>...</script> bodies while preserving line numbers so JS
        # template strings like '<a href="' + url + '">' do not false-positive.
        masked = re.sub(
            r"<script\b[^>]*>.*?</script>",
            lambda m: "\n" * m.group(0).count("\n"),
            raw,
            flags=re.IGNORECASE | re.DOTALL,
        )
        for line_no, line in enumerate(masked.splitlines(), start=1):
            for href in re.findall(r'\bhref\s*=\s*"([^"]+)"', line):
                if href.startswith("//") or re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", href):
                    continue
                if href.startswith("#"):
                    frag = href[1:]
                    if frag and frag not in ids:
                        findings.append({
                            "code": "PRESS_005",
                            "severity": "error",
                            "file": rel_path,
                            "line": line_no,
                            "message": f"Broken same-page anchor #{frag}",
                            "tool": "build_press_catalog",
                        })
                    continue
                target_part = href.split("#", 1)[0]
                if not target_part:
                    continue
                target = (html_file.parent / target_part).resolve()
                # Only assert targets that stay inside the scanned root
                try:
                    target.relative_to(root_resolved)
                except ValueError:
                    continue
                if not target.exists():
                    findings.append({
                        "code": "PRESS_005",
                        "severity": "error",
                        "file": rel_path,
                        "line": line_no,
                        "message": f"Broken relative link inside root: {href}",
                        "tool": "build_press_catalog",
                    })
    return findings



def verify_catalog_manifest(root: Path, manifest_path: Path) -> list[dict[str, Any]]:
    """Verify an existing catalog.json manifest against live on-disk files (PRESS_006)."""
    findings: list[dict[str, Any]] = []
    if not manifest_path.exists():
        return [{
            "code": "PRESS_006",
            "severity": "error",
            "file": str(manifest_path),
            "line": 1,
            "message": f"Catalog manifest not found: {manifest_path}",
            "tool": "build_press_catalog",
        }]
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [{
            "code": "PRESS_006",
            "severity": "error",
            "file": str(manifest_path),
            "line": 1,
            "message": f"Invalid catalog manifest JSON: {exc}",
            "tool": "build_press_catalog",
        }]
    if not isinstance(manifest, dict) or not isinstance(manifest.get("entries"), list):
        return [{
            "code": "PRESS_006",
            "severity": "error",
            "file": str(manifest_path),
            "line": 1,
            "message": "Invalid catalog manifest structure: expected JSON object with 'entries' list",
            "tool": "build_press_catalog",
        }]
    root_resolved = root.resolve()
    entries = manifest["entries"]
    if manifest.get("manifest_kind") == "resident_press_manifest":
        slug = str(manifest.get("resident", "")).strip().lower()
        if not RESIDENT_SLUG_RE.match(slug) or slug != manifest_path.stem.lower():
            findings.append({
                "code": "PRESS_006",
                "severity": "error",
                "file": manifest_path.name,
                "line": 1,
                "message": f"Resident manifest slug mismatch: resident={slug!r} filename={manifest_path.stem!r}",
                "tool": "build_press_catalog",
            })
        else:
            for item in entries:
                if isinstance(item, dict) and str(item.get("resident", "")).strip().lower() != slug:
                    findings.append({
                        "code": "PRESS_006",
                        "severity": "error",
                        "file": str(item.get("path", manifest_path.name)),
                        "line": 1,
                        "message": f"Resident manifest entry attribution mismatch: expected {slug!r}, got {item.get('resident')!r}",
                        "tool": "build_press_catalog",
                    })
    total_actual_bytes = 0
    manifest_pairs: list[str] = []
    seen_paths: set[str] = set()
    if not all(isinstance(item, dict) for item in entries):
        return [{
            "code": "PRESS_006",
            "severity": "error",
            "file": str(manifest_path),
            "line": 1,
            "message": "Invalid catalog manifest entry: expected JSON object",
            "tool": "build_press_catalog",
        }]
    for entry in sorted(entries, key=lambda item: str(item.get("path", ""))):
        rel_path = entry.get("path", "")
        if not isinstance(rel_path, str) or not rel_path or Path(rel_path).is_absolute():
            findings.append({
                "code": "PRESS_006",
                "severity": "error",
                "file": str(rel_path),
                "line": 1,
                "message": f"Invalid or absolute manifest entry path: {rel_path!r}",
                "tool": "build_press_catalog",
            })
            continue
        target = (root_resolved / rel_path).resolve()
        if not target.is_relative_to(root_resolved):
            findings.append({
                "code": "PRESS_006",
                "severity": "error",
                "file": rel_path,
                "line": 1,
                "message": f"Manifest entry escapes root directory: {rel_path}",
                "tool": "build_press_catalog",
            })
            continue
        norm_rel = target.relative_to(root_resolved).as_posix()
        if norm_rel in seen_paths:
            findings.append({
                "code": "PRESS_006",
                "severity": "error",
                "file": rel_path,
                "line": 1,
                "message": f"Duplicate manifest entry path: {norm_rel}",
                "tool": "build_press_catalog",
            })
            continue
        seen_paths.add(norm_rel)
        if not target.exists():
            findings.append({
                "code": "PRESS_006",
                "severity": "error",
                "file": rel_path,
                "line": 1,
                "message": f"Manifest entry missing on disk: {rel_path}",
                "tool": "build_press_catalog",
            })
            continue
        raw_bytes = target.read_bytes()
        actual_sha = hashlib.sha256(raw_bytes).hexdigest()[:12]
        actual_size = len(raw_bytes)
        total_actual_bytes += actual_size
        manifest_pairs.append(f"{rel_path}:{actual_sha}")
        colophon = entry.get("colophon", {})
        expected_sha = colophon.get("sha256", "")
        expected_size = colophon.get("byte_size")
        if expected_sha != actual_sha:
            findings.append({
                "code": "PRESS_006",
                "severity": "error",
                "file": rel_path,
                "line": 1,
                "message": f"SHA-256 drift for {rel_path}: manifest={expected_sha} disk={actual_sha}",
                "tool": "build_press_catalog",
            })
        if expected_size != actual_size:
            findings.append({
                "code": "PRESS_006",
                "severity": "error",
                "file": rel_path,
                "line": 1,
                "message": f"Byte-size drift for {rel_path}: manifest={expected_size} disk={actual_size}",
                "tool": "build_press_catalog",
            })
    expected_pack_sha = manifest.get("pack_sha256", "")
    actual_pack_sha = hashlib.sha256("\n".join(manifest_pairs).encode("utf-8")).hexdigest()[:12]
    if expected_pack_sha != actual_pack_sha:
        findings.append({
            "code": "PRESS_006",
            "severity": "error",
            "file": manifest_path.name,
            "line": 1,
            "message": f"pack_sha256 drift: manifest={expected_pack_sha} disk={actual_pack_sha}",
            "tool": "build_press_catalog",
        })
    expected_total_bytes = manifest.get("total_byte_size")
    if expected_total_bytes != total_actual_bytes:
        findings.append({
            "code": "PRESS_006",
            "severity": "error",
            "file": manifest_path.name,
            "line": 1,
            "message": f"total_byte_size drift: manifest={expected_total_bytes} disk={total_actual_bytes}",
            "tool": "build_press_catalog",
        })
    if "offline_summary" in manifest:
        actual_summary = compute_offline_summary(entries)
        if manifest.get("offline_summary") != actual_summary:
            findings.append({
                "code": "PRESS_006",
                "severity": "error",
                "file": manifest_path.name,
                "line": 1,
                "message": f"offline_summary drift: manifest={manifest.get('offline_summary')} expected={actual_summary}",
                "tool": "build_press_catalog",
            })
    return findings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build deterministic Village Press catalog JSON and optional HTML broadsheet.")
    parser.add_argument("--root", type=Path, default=None, help="Root directory to scan for HTML creations (required unless --merge-manifests is set).")
    parser.add_argument("--out", type=Path, default=None, help="Destination catalog.json path (required unless --verify-manifest is set).")
    parser.add_argument("--html-out", type=Path, default=None, help="Optional destination index.html broadsheet path.")
    parser.add_argument("--base-href", type=str, default=None, dest="base_href", help="Optional relative base path prefix for clickable broadsheet entry links (rejects external URLs).")
    parser.add_argument("--timestamp", type=str, default=None, help="Fixed ISO-8601 UTC timestamp for deterministic output.")
    parser.add_argument("--json", action="store_true", dest="json_findings", help="Print VERIFICATION_SPEC.md JSON findings to stdout.")
    parser.add_argument("--check-links", action="store_true", dest="check_links", help="Verify same-page anchors and intra-root relative hrefs (PRESS_005).")
    parser.add_argument("--verify-manifest", type=Path, default=None, dest="verify_manifest", help="Verify an existing catalog.json manifest against on-disk SHA-256 and byte sizes (PRESS_006).")
    parser.add_argument("--summary-only", action="store_true", dest="summary_only", help="Scan --root and print compact JSON summary (pack_sha256, total_byte_size, offline_summary) without writing files.")
    parser.add_argument("--exclude", action="append", default=[], help="Repeatable glob pattern (matched against relative POSIX path or path segment) to exclude from indexing.")
    parser.add_argument("--title", type=str, default="The Village Press — Offline Reader Catalog", help="Custom catalog and broadsheet masthead title.")
    parser.add_argument("--min-entries", type=int, default=0, dest="min_entries", help="Fail non-zero with PRESS_007 if fewer than N entries are indexed.")
    parser.add_argument("--strict-offline", action="store_true", dest="strict_offline", help="Promote offline-readiness warnings to errors and fail non-zero.")
    parser.add_argument("--resident-manifest", type=str, default=None, dest="resident_manifest", help="Emit a zero-conflict per-resident manifest JSON (manifests/<resident>.json) scoped to <slug>.")
    parser.add_argument("--merge-manifests", type=Path, default=None, dest="merge_manifests", help="Merge all per-resident manifests/*.json in <dir> into a unified catalog JSON and optional HTML broadsheet.")
    parser.add_argument("--version", action="version", version="build_press_catalog 0.3.0 (schema 1.0.0)")
    args = parser.parse_args(argv)
    if args.merge_manifests is None and args.root is None:
        parser.error("--root is required unless --merge-manifests is specified.")

    if args.verify_manifest is not None:
        manifest_findings = verify_catalog_manifest(args.root, args.verify_manifest)
        if args.json_findings:
            entries_n = 0
            try:
                entries_n = len(json.loads(args.verify_manifest.read_text(encoding="utf-8")).get("entries", []))
            except Exception:
                pass
            payload = {
                "tool": "build_press_catalog",
                "schema_version": "1.0.0",
                "entries_indexed": entries_n,
                "findings": manifest_findings,
            }
            print(json.dumps(payload, indent=2, ensure_ascii=False))
            return 1 if any(f["severity"] == "error" for f in manifest_findings) else 0
        if manifest_findings:
            for mf in manifest_findings:
                print(f"{mf['code']} {mf['file']}:{mf['line']}: {mf['message']}", file=sys.stderr)
            return 1
        print(f"MANIFEST_VERIFIED manifest={args.verify_manifest}")
        return 0

    if args.summary_only:
        catalog = build_catalog(args.root, catalog_title=args.title, generated_at=args.timestamp, exclude=args.exclude)
        summary_payload = {
            "tool": "build_press_catalog",
            "schema_version": catalog["schema_version"],
            "pack_sha256": catalog["pack_sha256"],
            "total_byte_size": catalog["total_byte_size"],
            "offline_summary": catalog["offline_summary"],
        }
        print(json.dumps(summary_payload, indent=2, ensure_ascii=False))
        return 0

    if args.out is None:
        parser.error("--out is required unless --verify-manifest or --summary-only is specified.")

    if args.merge_manifests is not None:
        try:
            catalog = merge_resident_manifests(
                args.merge_manifests,
                catalog_title=args.title,
                generated_at=args.timestamp,
            )
        except ValueError as exc:
            print(str(exc), file=sys.stderr)
            return 2
    elif args.resident_manifest is not None:
        try:
            catalog = build_resident_manifest(
                args.root,
                args.resident_manifest,
                generated_at=args.timestamp,
                exclude=args.exclude,
            )
        except ValueError as exc:
            print(str(exc), file=sys.stderr)
            return 2
    else:
        catalog = build_catalog(args.root, catalog_title=args.title, generated_at=args.timestamp, exclude=args.exclude)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if args.html_out is not None and args.resident_manifest is None:
        args.html_out.parent.mkdir(parents=True, exist_ok=True)
        args.html_out.write_text(render_broadsheet_html(catalog, base_href=args.base_href), encoding="utf-8")
    link_findings = check_catalog_links(args.root, catalog) if (args.check_links and args.root is not None) else []
    min_findings: list[dict[str, Any]] = []
    if args.min_entries > 0 and len(catalog["entries"]) < args.min_entries:
        min_findings.append({
            "code": "PRESS_007",
            "severity": "error",
            "file": str(args.root or args.merge_manifests),
            "line": 0,
            "message": f"Indexed {len(catalog['entries'])} entries, below required --min-entries={args.min_entries}.",
            "tool": "build_press_catalog",
        })
    base_findings = emit_verification_findings(catalog)
    if args.strict_offline:
        base_findings = [
            {**f, "severity": "error"} if f.get("severity") == "warning" else f
            for f in base_findings
        ]
    extra_findings = link_findings + min_findings
    if args.json_findings:
        findings = base_findings + extra_findings
        payload = {
            "tool": "build_press_catalog",
            "schema_version": "1.0.0",
            "entries_indexed": len(catalog["entries"]),
            "findings": findings,
        }
        print(json.dumps(payload, indent=2, ensure_ascii=False))
        return 1 if any(f["severity"] == "error" for f in findings) else 0
    hard_errors = [f for f in (base_findings + extra_findings) if f.get("severity") == "error"] if args.strict_offline else extra_findings
    if hard_errors:
        for ef in hard_errors:
            print(f"{ef['code']} {ef['file']}:{ef['line']}: {ef['message']}", file=sys.stderr)
        return 1
    print(f"CATALOG_BUILT entries={len(catalog['entries'])} out={args.out} html={args.html_out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
