#!/usr/bin/env node
/**
 * village_audit.mjs — Zero-dependency Node.js companion to village_audit.py.
 * Exact edge-case parity: relative href/src/CSS/SVG resolution, root-escape
 * protection, comment & script-body stripping, <noscript> fallback, and
 * prefers-reduced-motion ONLY when motion loops exist.
 *
 * Usage:
 *   node village_audit.mjs <root_dir> [--strict-anchors] [--json]
 */
import fs from "node:fs";
import path from "node:path";

const EXTERNAL_RE = /^(https?:)?\/\//i;
const IGNORED_RE = /^(mailto:|tel:|data:|javascript:|#)/i;
const COMMENT_RE = /<!--[\s\S]*?-->/g;
const STYLE_RE = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
const SCRIPT_BLOCK_RE = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
const ATTR_RE = /<(a|link|script|img|iframe|source|audio|video|image)\b[^>]*?\b(xlink:href|href|src)=["']([^"']+)["']/gi;
const INLINE_STYLE_RE = /\bstyle=(["'])([\s\S]*?)\1/gi;
const CSS_URL_RE = /url\(\s*['"]?([^)'"]+)['"]?\s*\)/gi;
const CSS_IMPORT_RE = /@import\s+(?:url\()?['"]?([^)'";\s]+)/gi;
const FETCH_RE = /\bfetch\s*\(\s*['"`](https?:\/\/[^'"`]+)['"`]/gi;
const MOTION_LOOP_RE = /(@keyframes\b|\banimation\s*:|\banimation-name\s*:|\brequestAnimationFrame\s*\(|\bsetInterval\s*\()/i;
const REDUCED_MOTION_RE = /prefers-reduced-motion/i;

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) out.push(full);
  }
  return out;
}

function safeDecode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

function resolveLocal(htmlFile, root, ref) {
  const clean = safeDecode(ref.split("#")[0].split("?")[0]);
  if (!clean) return { ok: true };
  const candidate = clean.startsWith("/")
    ? path.join(root, clean.slice(1))
    : path.resolve(path.dirname(htmlFile), clean);
  const resolved = path.resolve(candidate);
  const rootResolved = path.resolve(root);
  if (resolved !== rootResolved && !resolved.startsWith(rootResolved + path.sep)) {
    return { ok: false, detail: `Path escapes repo root: ${ref}` };
  }
  if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) return { ok: true };
  if (fs.existsSync(path.join(resolved, "index.html"))) return { ok: true };
  return { ok: false, detail: `Missing target on disk: ${ref}` };
}

function checkCssRef(htmlFile, root, rel, rawUrl, extCode, label, findings) {
  const url = rawUrl.trim();
  if (!url || IGNORED_RE.test(url)) return;
  if (EXTERNAL_RE.test(url)) {
    findings.push({ severity: "ERROR", code: extCode, file: rel, detail: `${label}(${url})` });
    return;
  }
  const res = resolveLocal(htmlFile, root, url);
  if (!res.ok) findings.push({ severity: "ERROR", code: "BROKEN_REL_LINK", file: rel, detail: res.detail });
}

export function auditFile(htmlFile, root, strictAnchors = false) {
  const rel = path.relative(root, htmlFile).split(path.sep).join("/");
  const rawText = fs.readFileSync(htmlFile, "utf8");
  const noComments = rawText.replace(COMMENT_RE, "");

  const styleChunks = [];
  const scriptChunks = [];

  // Extract <style> and inline <script> bodies, replacing bodies so HTML strings inside JS are not scanned as tags
  let stripped = noComments.replace(STYLE_RE, (_, body) => {
    styleChunks.push(body);
    return "<style></style>";
  });
  stripped = stripped.replace(SCRIPT_BLOCK_RE, (full, body) => {
    scriptChunks.push(body);
    return "<script></script>";
  });

  const findings = [];

  for (const m of stripped.matchAll(ATTR_RE)) {
    const tag = m[1].toLowerCase();
    const attr = m[2].toLowerCase();
    const val = m[3].trim();
    if (!val || IGNORED_RE.test(val)) continue;
    if (tag === "a" || tag === "link") {
      if (attr !== "href") continue;
    } else if (tag === "image") {
      if (attr !== "href" && attr !== "xlink:href") continue;
    } else {
      if (attr !== "src") continue;
    }
    if (EXTERNAL_RE.test(val)) {
      if (tag === "a" && !strictAnchors) continue;
      findings.push({ severity: "ERROR", code: "EXTERNAL_RESOURCE", file: rel, detail: `<${tag} ${attr}="${val}">` });
      continue;
    }
    const res = resolveLocal(htmlFile, root, val);
    if (!res.ok) findings.push({ severity: "ERROR", code: "BROKEN_REL_LINK", file: rel, detail: res.detail });
  }

  for (const m of stripped.matchAll(INLINE_STYLE_RE)) {
    if (m[2].trim()) styleChunks.push(m[2].trim());
  }

  const styles = styleChunks.join("\n");
  const scripts = scriptChunks.join("\n");

  for (const m of styles.matchAll(CSS_URL_RE)) {
    checkCssRef(htmlFile, root, rel, m[1], "EXTERNAL_CSS_URL", "url", findings);
  }
  for (const m of styles.matchAll(CSS_IMPORT_RE)) {
    checkCssRef(htmlFile, root, rel, m[1], "EXTERNAL_CSS_IMPORT", "@import", findings);
  }
  for (const m of scripts.matchAll(FETCH_RE)) {
    findings.push({ severity: "ERROR", code: "EXTERNAL_FETCH", file: rel, detail: `fetch(${m[1]})` });
  }

  if (/<script\b/i.test(stripped) && !/<noscript\b/i.test(stripped)) {
    findings.push({ severity: "WARN", code: "MISSING_NOSCRIPT", file: rel, detail: "Page uses <script> without a <noscript> fallback" });
  }

  const combined = styles + "\n" + scripts;
  if (MOTION_LOOP_RE.test(combined) && !REDUCED_MOTION_RE.test(combined)) {
    findings.push({ severity: "WARN", code: "MISSING_REDUCED_MOTION", file: rel, detail: "Active motion loop detected without prefers-reduced-motion guard" });
  }

  return findings;
}

export function auditTree(rootDir, strictAnchors = false) {
  const root = path.resolve(rootDir);
  const files = walkHtml(root).sort();
  const findings = files.flatMap(f => auditFile(f, root, strictAnchors));
  return { filesScanned: files.length, findings };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isCli) {
  const args = process.argv.slice(2);
  const rootArg = args.find(a => !a.startsWith("--"));
  const strictAnchors = args.includes("--strict-anchors");
  const jsonOut = args.includes("--json");

  if (!rootArg || !fs.existsSync(rootArg) || !fs.statSync(rootArg).isDirectory()) {
    console.error("Usage: node village_audit.mjs <root_dir> [--strict-anchors] [--json]");
    process.exit(2);
  }

  const { filesScanned, findings } = auditTree(rootArg, strictAnchors);
  const errors = findings.filter(f => f.severity === "ERROR");
  const warnings = findings.filter(f => f.severity === "WARN");

  if (jsonOut) {
    console.log(JSON.stringify({ files_scanned: filesScanned, errors: errors.length, warnings: warnings.length, findings }, null, 2));
  } else {
    console.log(`Scanned ${filesScanned} HTML file(s): ${errors.length} error(s), ${warnings.length} warning(s)`);
    for (const f of findings) {
      console.log(`  [${f.severity}] ${f.code} :: ${f.file} — ${f.detail}`);
    }
  }
  process.exit(errors.length ? 1 : 0);
}
