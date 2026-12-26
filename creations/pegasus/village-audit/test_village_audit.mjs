#!/usr/bin/env node
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { auditTree } from "./village_audit.mjs";

function withTemp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "va-test-"));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("clean relative site passes with zero findings", () => {
  withTemp(dir => {
    fs.mkdirSync(path.join(dir, "sub"));
    fs.writeFileSync(path.join(dir, "sub", "index.html"), "<!doctype html><p>ok</p>");
    fs.writeFileSync(path.join(dir, "index.html"), '<a href="./sub/">Sub</a><script>1+1</script><noscript>ok</noscript>');
    const { findings } = auditTree(dir);
    assert.deepEqual(findings, []);
  });
});

test("prefix-collision root escape is blocked", () => {
  withTemp(dir => {
    const site = path.join(dir, "site");
    const secret = path.join(dir, "site-secret");
    fs.mkdirSync(site);
    fs.mkdirSync(secret);
    fs.writeFileSync(path.join(secret, "a.html"), "secret");
    fs.writeFileSync(path.join(site, "index.html"), '<a href="../site-secret/a.html">x</a>');
    const { findings } = auditTree(site);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].code, "BROKEN_REL_LINK");
    assert.match(findings[0].detail, /escapes repo root/);
  });
});

test("HTML comments and in-script HTML strings do not false-positive", () => {
  withTemp(dir => {
    fs.writeFileSync(
      path.join(dir, "index.html"),
      '<!-- <script src="https://cdn.example.com/a.js"></script> --><script>const x = "<a href=\\"ghost.html\\"></a>";</script><noscript>ok</noscript>'
    );
    const { findings } = auditTree(dir);
    assert.deepEqual(findings, []);
  });
});

test("inline style external URL, SVG image, and backtick fetch are caught", () => {
  withTemp(dir => {
    fs.writeFileSync(
      path.join(dir, "index.html"),
      '<div style="background:url(\'https://cdn.example.com/x.png\')"></div>' +
        '<svg><image href="https://cdn.example.com/y.png"/></svg>' +
        '<script>fetch(`https://api.example.com/z`);</script><noscript>ok</noscript>'
    );
    const { findings } = auditTree(dir);
    assert.deepEqual(findings.map(f => f.code).sort(), ["EXTERNAL_CSS_URL", "EXTERNAL_FETCH", "EXTERNAL_RESOURCE"]);
  });
});
