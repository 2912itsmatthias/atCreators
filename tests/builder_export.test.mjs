/*
 * Node tests for builder/builder-export.js.
 * Run with: node --test tests/
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ACExport = require("../builder/builder-export.js");

const WEBP_HEADER = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
const PNG_HEADER = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG_HEADER = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);

test("crc32 matches the reference check value", () => {
  assert.equal(ACExport.crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("buildZip produces an archive readable by its own reader", () => {
  const archive = ACExport.buildZip([
    { name: "sample/index.html", data: "<!DOCTYPE html><p>hola</p>" },
    { name: "sample/avatar.webp", data: WEBP_HEADER }
  ]);
  const entries = ACExport.readZip(archive);
  assert.deepEqual(entries.map((entry) => entry.name), ["sample/index.html", "sample/avatar.webp"]);
  assert.equal(new TextDecoder().decode(entries[0].data), "<!DOCTYPE html><p>hola</p>");
  assert.deepEqual(Array.from(entries[1].data), Array.from(WEBP_HEADER));
  assert.ok(entries.every((entry) => entry.utf8), "entries are flagged as UTF-8");
});

test("buildZip archive is valid for Python's zipfile module", () => {
  const directory = mkdtempSync(join(tmpdir(), "atcreators-zip-"));
  try {
    const archive = ACExport.buildZip([
      { name: "sample/index.html", data: "<!DOCTYPE html><title>á</title>" },
      { name: "sample/image-01.webp", data: WEBP_HEADER }
    ]);
    const zipPath = join(directory, "package.zip");
    writeFileSync(zipPath, Buffer.from(archive));
    const output = execFileSync(
      "python",
      [
        "-c",
        [
          "import sys, zipfile",
          "archive = zipfile.ZipFile(sys.argv[1])",
          "assert archive.testzip() is None",
          "print('|'.join(archive.namelist()))",
          "print(archive.read('sample/index.html').decode('utf-8') == '<!DOCTYPE html><title>\\u00e1</title>')"
        ].join("\n"),
        zipPath
      ],
      { encoding: "utf-8" }
    ).trim().split(/\r?\n/);
    assert.equal(output[0], "sample/index.html|sample/image-01.webp");
    assert.equal(output[1], "True");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("buildZip rejects traversal and backslash entry names", () => {
  assert.throws(() => ACExport.buildZip([{ name: "../evil.txt", data: "x" }]), /Unsafe ZIP entry name/);
  assert.throws(() => ACExport.buildZip([{ name: "folder//file.txt", data: "x" }]), /Unsafe ZIP entry name/);
  assert.throws(() => ACExport.buildZip([{ name: "folder\\file.txt", data: "x" }]), /Unsafe ZIP entry name/);
  assert.throws(() => ACExport.buildZip([]), /at least one file/);
});

test("canonical image names follow the avatar/banner/image-NN convention", () => {
  assert.equal(ACExport.canonicalImageName("avatar"), "avatar.webp");
  assert.equal(ACExport.canonicalImageName("banner"), "banner.webp");
  assert.equal(ACExport.canonicalImageName("image", 1), "image-01.webp");
  assert.equal(ACExport.canonicalImageName("image", 9), "image-09.webp");
  assert.equal(ACExport.canonicalImageName("image", 10), "image-10.webp");
  assert.equal(ACExport.canonicalImageName("image", 0), "");
  assert.equal(ACExport.canonicalImageName("image", "1"), "image-01.webp");
});

test("slug validation rejects separators, traversal and reserved names", () => {
  assert.equal(ACExport.slugProblem("ItsMatthias"), "");
  assert.equal(ACExport.slugProblem("polilla_domestica-01"), "");
  assert.equal(ACExport.slugProblem(""), "empty");
  assert.equal(ACExport.slugProblem(".."), "invalid");
  assert.equal(ACExport.slugProblem("../evil"), "invalid");
  assert.equal(ACExport.slugProblem("a/b"), "invalid");
  assert.equal(ACExport.slugProblem("a\\b"), "invalid");
  assert.equal(ACExport.slugProblem(".hidden"), "invalid");
  assert.equal(ACExport.slugProblem("_leading"), "invalid");
  assert.equal(ACExport.slugProblem("partners"), "reserved");
  assert.equal(ACExport.slugProblem("a".repeat(65)), "invalid");
  assert.equal(ACExport.normalizeSlug("../My Creator!"), "MyCreator");
});

test("image signatures are sniffed from content, not from the URL", () => {
  assert.equal(ACExport.sniffImageType(WEBP_HEADER), "image/webp");
  assert.equal(ACExport.sniffImageType(PNG_HEADER), "image/png");
  assert.equal(ACExport.sniffImageType(JPEG_HEADER), "image/jpeg");
  assert.equal(ACExport.sniffImageType(new TextEncoder().encode("<html>not an image</html>")), "");
  assert.equal(ACExport.sniffImageType(new Uint8Array(0)), "");
});

test("rewriteImageReferences replaces escaped and raw sources", () => {
  const source = "https://images.example/a.webp?x=1&y=2";
  const html = [
    `<img src="${source.replace(/&/g, "&amp;")}" alt="a">`,
    `<div style="background-image: url('${source}')"></div>`,
    `<img src="https://other.example/b.webp" alt="b">`
  ].join("\n");
  const rewritten = ACExport.rewriteImageReferences(html, new Map([[source, "image-01.webp"]]));
  assert.equal(rewritten.includes(source), false);
  assert.equal(rewritten.match(/\.\/image-01\.webp/g).length, 2);
  assert.ok(rewritten.includes("https://other.example/b.webp"));
});

test("buildReport lists warnings without local absolute paths or full URLs", () => {
  const report = ACExport.buildReport({
    slug: "Sample",
    generatedAt: "2026-01-01T00:00:00.000Z",
    files: [{ name: "Sample/index.html", size: 1200 }],
    localized: [{ filename: "avatar.webp" }],
    external: [{ role: "image (image-01.webp)", host: "cdn.example" }],
    warnings: ["image (image-01.webp): download failed"]
  });
  assert.ok(report.includes("slug: Sample"));
  assert.ok(report.includes("Sample/index.html"));
  assert.ok(report.includes("avatar.webp"));
  assert.ok(report.includes("images kept as external URLs:"));
  assert.ok(report.includes("cdn.example"));
  assert.ok(report.includes("download failed"));
  assert.equal(report.includes("https://"), false, "no full URLs with query tokens");
  assert.equal(/[A-Za-z]:\\\\|\/Users\/|\/home\//.test(report), false);
});
