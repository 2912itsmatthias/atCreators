/*
 * End-to-end test for the Builder ZIP export workflow.
 *
 * No desktop browser is available in this environment, so this harness runs the
 * real inline Builder script from builder/builder.html inside a Node VM with a
 * minimal DOM stub. It exercises exportPartnerPackage() exactly as the browser
 * would, captures the generated ZIP, and then validates the extracted folder
 * with scripts/generate_partners_data.py (Pillow).
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ACExport = require("../builder/builder-export.js");

const BUILDER_HTML = readFileSync(new URL("../builder/builder.html", import.meta.url), "utf8");
const PARTNER_TAGS = readFileSync(new URL("../atcreators/partner-tags.js", import.meta.url), "utf8");

const PNG_DATA_URI =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGPkEpH7z8DAwMAEIkAYABHUAT8rZ+6mAAAAAElFTkSuQmCC";
const WEBP_BYTES = Uint8Array.from(
  Buffer.from(
    "UklGRkgAAABXRUJQVlA4IDwAAAAQAwCdASogACAAPm00lkekIyIhKAgAgA2JZQB2AACKtrAA/vAb3/+hRsomKf//2ln/1LP/qWf4qAAAAAA=",
    "base64"
  )
);

function makeElement(tagName = "div") {
  const element = {
    tagName: tagName.toUpperCase(),
    className: "",
    hidden: false,
    disabled: false,
    value: "",
    textContent: "",
    innerHTML: "",
    title: "",
    type: "",
    maxLength: 0,
    width: 0,
    height: 0,
    src: "",
    href: "",
    download: "",
    srcdoc: "",
    checked: false,
    dataset: {},
    style: {},
    children: [],
    files: [],
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    setAttribute() {},
    removeAttribute() {},
    getAttribute() { return null; },
    append(...children) { element.children.push(...children); },
    appendChild(child) { element.children.push(child); return child; },
    prepend(child) { element.children.unshift(child); return child; },
    replaceChildren(...children) { element.children = children; },
    remove() {},
    addEventListener() {},
    removeEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    scrollIntoView() {},
    focus() {},
    click() {},
    getContext() { return { drawImage() {} }; },
    toBlob(callback) { callback(new Blob([WEBP_BYTES], { type: "image/webp" })); }
  };
  return element;
}

function createHarness() {
  const elements = new Map();
  const downloads = [];
  const blobs = new Map();
  const alerts = [];

  const document = {
    title: "",
    documentElement: makeElement("html"),
    body: makeElement("body"),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeElement(id.includes("frame") ? "iframe" : "div"));
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    createElement(tagName) {
      const element = makeElement(tagName);
      if (tagName === "a") {
        element.click = () => {
          const blob = blobs.get(element.href);
          downloads.push({ name: element.download, blob });
        };
      }
      return element;
    },
    createTextNode(text) { return { textContent: text }; }
  };

  // In a browser window === globalThis. Mirror that so `window.ACExport`,
  // `window.PARTNER_TAGS` and the UMD wrapper of builder-export.js all resolve
  // to the same object the inline script sees.
  const window = {
    location: { href: "http://127.0.0.1:8765/builder/builder.html" },
    PARTNER_TAGS: [],
    confirm: () => true,
    alert: (message) => alerts.push(String(message)),
    dispatchEvent() {},
    addEventListener() {}
  };
  window.window = window;

  const context = Object.assign(window, {
    document,
    localStorage: {
      _data: new Map(),
      getItem(key) { return this._data.has(key) ? this._data.get(key) : null; },
      setItem(key, value) { this._data.set(key, String(value)); }
    },
    crypto: globalThis.crypto,
    fetch: async () => {
      throw new Error("network disabled in harness");
    },
    createImageBitmap: async () => ({ width: 32, height: 32, close() {} }),
    AbortController,
    Blob,
    URL: class extends URL {
      static createObjectURL(blob) {
        const href = `blob:harness/${blobs.size}`;
        blobs.set(href, blob);
        return href;
      }
      static revokeObjectURL() {}
    },
    TextEncoder,
    TextDecoder,
    atob: (value) => Buffer.from(value, "base64").toString("binary"),
    btoa: (value) => Buffer.from(value, "binary").toString("base64"),
    console,
    setTimeout,
    clearTimeout,
    ACExport,
    Promise,
    Map,
    Set,
    Math,
    JSON,
    Date,
    Error,
    Number,
    String,
    Boolean,
    Array,
    Object
  });
  vm.createContext(context);

  vm.runInContext(PARTNER_TAGS, context, { filename: "partner-tags.js" });
  vm.runInContext(
    readFileSync(new URL("../builder/builder-export.js", import.meta.url), "utf8"),
    context,
    { filename: "builder-export.js" }
  );

  const inlineScripts = Array.from(
    BUILDER_HTML.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g),
    (match) => match[1]
  );
  assert.equal(inlineScripts.length, 1, "builder.html should expose exactly one inline script");
  vm.runInContext(inlineScripts[0], context, { filename: "builder-inline.js" });

  return { context, window, document, downloads, alerts, elements };
}

async function exportWith(harness, patch, fetchImpl) {
  harness.window.fetch = fetchImpl;
  harness.context.fetch = fetchImpl;
  // A creator must confirm the content rating before exporting; tests that are
  // not about that gate set it here.
  vm.runInContext(
    `Object.assign(state, ${JSON.stringify({ contentRatingConfirmed: true, ...patch })})`,
    harness.context
  );
  await vm.runInContext("exportPartnerPackage()", harness.context);
  return harness;
}

test("exports a clean partner package that passes the Python generator", async () => {
  const harness = createHarness();
  const fetched = [];
  const fetchImpl = async (url) => {
    fetched.push(url);
    if (url.includes("cdn.example")) {
      throw new TypeError("Failed to fetch");
    }
    return {
      ok: true,
      headers: { get: (name) => (name.toLowerCase() === "content-length" ? String(WEBP_BYTES.length) : null) },
      arrayBuffer: async () => WEBP_BYTES.slice().buffer
    };
  };

  await exportWith(
    harness,
    {
      slug: "NewPartnerQa",
      handle: "@NewPartnerQa",
      name: "QA Partner",
      avatar: PNG_DATA_URI,
      banner: "https://images.example/banner.webp?token=secret",
      blocks: [
        { id: "1", type: "paragraph", text: "Hello" },
        { id: "2", type: "image", url: "https://cdn.example/photo.webp?oh=leak", alt: "blocked", fit: "cover", positionX: 50, positionY: 50 },
        { id: "3", type: "link", label: "Site", meta: "", url: "https://example.com" }
      ]
    },
    fetchImpl
  );

  assert.equal(harness.downloads.length, 1, "exactly one ZIP download");
  assert.equal(harness.downloads[0].name, "NewPartnerQa.zip");
  assert.ok(harness.downloads[0].blob instanceof Blob);

  const archive = new Uint8Array(await harness.downloads[0].blob.arrayBuffer());
  const entries = ACExport.readZip(archive);
  const names = entries.map((entry) => entry.name).sort();
  assert.deepEqual(names, [
    "NewPartnerQa/avatar.webp",
    "NewPartnerQa/banner.webp",
    "NewPartnerQa/index.html",
    "NewPartnerQa/summary.txt",
    "project.json"
  ]);

  const html = new TextDecoder().decode(entries.find((entry) => entry.name.endsWith("index.html")).data);
  assert.ok(html.includes('src="./avatar.webp"'), "avatar rewritten to local file");
  assert.ok(html.includes('content="./banner.webp"'), "banner metadata rewritten");
  assert.ok(html.includes('url("./banner.webp")'), "banner CSS reference rewritten");
  assert.ok(html.includes("cdn.example/photo.webp"), "failed download keeps its external URL");
  assert.equal(html.includes("data:image/"), false, "no embedded data URI survives");
  assert.equal(html.includes("token=secret"), false, "successful download no longer leaks its URL");
  assert.equal(html.includes("manifest.json"), false);

  const summary = new TextDecoder().decode(entries.find((entry) => entry.name === "NewPartnerQa/summary.txt").data);
  assert.ok(summary.includes("NewPartnerQa/index.html"));
  assert.ok(summary.includes("cdn.example"), "external host reported");
  assert.equal(summary.includes("oh=leak"), false, "expiring query token not copied into the summary");
  assert.equal(summary.includes("token=secret"), false);

  const project = JSON.parse(new TextDecoder().decode(entries.find((entry) => entry.name === "project.json").data));
  assert.equal(project.slug, "NewPartnerQa");
  assert.equal(project.schemaVersion, ACExport.SCHEMA_VERSION);
  assert.equal(project.contentRating, 1);
  assert.equal(project.contentRatingConfirmed, true);
  assert.deepEqual(project.blocks.map((block) => block.type), ["paragraph", "image", "link"]);

  // The extracted {slug}/ folder must pass the existing partner generator.
  const directory = mkdtempSync(join(tmpdir(), "atcreators-e2e-"));
  try {
    const zipPath = join(directory, "package.zip");
    writeFileSync(zipPath, Buffer.from(archive));
    const script = [
      "import sys, zipfile",
      "from pathlib import Path",
      "sys.path.insert(0, sys.argv[2])",
      "from scripts import generate_partners_data as generator",
      "root = Path(sys.argv[1])",
      "with zipfile.ZipFile(sys.argv[3]) as archive:",
      "    archive.extractall(root)",
      "folder = root / 'NewPartnerQa'",
      "partner = generator.load_partner(folder)",
      "print(partner['slug'], partner['avatar'], partner['banner'])"
    ].join("\n");
    const output = execFileSync(
      "python",
      ["-c", script, directory, process.cwd(), zipPath],
      { encoding: "utf-8" }
    ).trim();
    assert.equal(output, "NewPartnerQa ./partners/NewPartnerQa/avatar.webp ./partners/NewPartnerQa/banner.webp");
    assert.equal(readFileSync(join(directory, "NewPartnerQa", "avatar.webp")).subarray(8, 12).toString(), "WEBP");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("reusing a published slug is allowed so a Partner can rebuild their page", async () => {
  const harness = createHarness();
  await exportWith(
    harness,
    { slug: "ItsMatthias", handle: "@ItsMatthias", name: "Rebuild", avatar: "", banner: "", blocks: [] },
    async () => {
      throw new Error("no network expected");
    }
  );

  assert.equal(harness.downloads.length, 1, "the rebuild must export");
  assert.equal(harness.downloads[0].name, "ItsMatthias.zip");
  const entries = ACExport.readZip(new Uint8Array(await harness.downloads[0].blob.arrayBuffer()));
  assert.ok(entries.some((entry) => entry.name === "ItsMatthias/index.html"));
});

test("a reserved slug is rejected", async () => {
  const harness = createHarness();
  vm.runInContext("state.slug = 'builder'; state.contentRatingConfirmed = true", harness.context);
  await vm.runInContext("exportPartnerPackage()", harness.context);
  assert.equal(harness.downloads.length, 0);
  assert.match(harness.elements.get("export-summary").textContent, /reserved/i);
});

test("a package cannot be exported before the creator confirms the rating", async () => {
  const harness = createHarness();
  vm.runInContext(
    `Object.assign(state, { slug: "NoRating", contentRating: 2, contentRatingConfirmed: false })`,
    harness.context
  );
  await vm.runInContext("exportPartnerPackage()", harness.context);

  assert.equal(harness.downloads.length, 0, "no package without a confirmed rating");
  const error = harness.elements.get("content-rating-error");
  assert.equal(error.hidden, false);
  assert.match(error.textContent, /Confirm/i);

  // Confirming lets the same project leave.
  vm.runInContext("state.contentRatingConfirmed = true", harness.context);
  harness.window.fetch = async () => ({ ok: false });
  vm.runInContext("exportPartnerPackage()", harness.context);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(harness.downloads.length, 1);
});

test("an image whose bytes are not an image keeps its external URL", async () => {
  const harness = createHarness();
  const fakeBytes = new TextEncoder().encode("<!DOCTYPE html><p>not an image</p>");

  await exportWith(
    harness,
    {
      slug: "FakeImage",
      handle: "@FakeImage",
      name: "Fake Image",
      avatar: PNG_DATA_URI,
      banner: "https://images.example/fake.webp",
      blocks: []
    },
    async () => ({
      ok: true,
      headers: { get: () => String(fakeBytes.length) },
      arrayBuffer: async () => fakeBytes.slice().buffer
    })
  );

  assert.equal(harness.downloads.length, 1);
  const archive = new Uint8Array(await harness.downloads[0].blob.arrayBuffer());
  const entries = ACExport.readZip(archive);
  const names = entries.map((entry) => entry.name).sort();
  assert.deepEqual(names, [
    "FakeImage/avatar.webp",
    "FakeImage/index.html",
    "FakeImage/summary.txt",
    "project.json"
  ], "the invalid image must not be written as banner.webp");

  const html = new TextDecoder().decode(entries.find((entry) => entry.name.endsWith("index.html")).data);
  assert.ok(html.includes("https://images.example/fake.webp"), "external URL is preserved");

  const badEntries = harness.elements
    .get("export-details")
    .children.filter((item) => item.className === "bad");
  assert.equal(badEntries.length, 1, "the panel marks the failed image");
});

test("an image above the size limit keeps its external URL", async () => {
  const harness = createHarness();
  await exportWith(
    harness,
    {
      slug: "HugeImage",
      handle: "@HugeImage",
      name: "Huge Image",
      avatar: "",
      banner: "https://images.example/huge.webp",
      blocks: []
    },
    async () => ({
      ok: true,
      headers: {
        get: (name) =>
          name.toLowerCase() === "content-length" ? String(64 * 1024 * 1024) : null
      },
      arrayBuffer: async () => new ArrayBuffer(0)
    })
  );

  const archive = new Uint8Array(await harness.downloads[0].blob.arrayBuffer());
  const names = ACExport.readZip(archive).map((entry) => entry.name);
  assert.equal(names.includes("HugeImage/banner.webp"), false);
  assert.ok(names.includes("HugeImage/index.html"));
});

test("a fully local export writes the project and the summary", async () => {
  const harness = createHarness();
  const webpDataUri = `data:image/webp;base64,${Buffer.from(WEBP_BYTES).toString("base64")}`;

  await exportWith(
    harness,
    {
      slug: "AllLocal",
      handle: "@AllLocal",
      name: "All Local",
      avatar: PNG_DATA_URI,
      banner: webpDataUri,
      blocks: []
    },
    async () => {
      throw new Error("no network expected");
    }
  );

  const archive = new Uint8Array(await harness.downloads[0].blob.arrayBuffer());
  const names = ACExport.readZip(archive).map((entry) => entry.name).sort();
  assert.deepEqual(names, [
    "AllLocal/avatar.webp",
    "AllLocal/banner.webp",
    "AllLocal/index.html",
    "AllLocal/summary.txt",
    "project.json"
  ]);
  const summary = new TextDecoder().decode(
    ACExport.readZip(archive).find((entry) => entry.name === "AllLocal/summary.txt").data
  );
  assert.ok(summary.includes("warnings:\n  none"), "clean export reports no warnings");
  assert.ok(summary.includes("content rating: level 1 — general audiences"));
  assert.ok(summary.includes("creator confirmed the rating: yes"));
  assert.ok(summary.includes("Only index.html and the images"));
});

test("separators and traversal segments are rejected before any work", async () => {
  const harness = createHarness();
  for (const slug of ["../evil", "a/b", "a\\b", "", "..."]) {
    vm.runInContext("state.slug = " + JSON.stringify(slug), harness.context);
    await vm.runInContext("exportPartnerPackage()", harness.context);
    assert.equal(harness.downloads.length, 0, `slug ${JSON.stringify(slug)} must not export`);
  }
});

test("exported page CSP hash matches its inline script and the generator allowlist", async () => {
  const harness = createHarness();
  await exportWith(
    harness,
    { slug: "HashCheck", handle: "@HashCheck", name: "Hash Check", avatar: "", banner: "", blocks: [] },
    async () => {
      throw new Error("no network expected");
    }
  );

  const archive = new Uint8Array(await harness.downloads[0].blob.arrayBuffer());
  const entries = ACExport.readZip(archive);
  const html = new TextDecoder().decode(entries.find((entry) => entry.name === "HashCheck/index.html").data);

  const cspSources = /script-src ([^;"]+)/.exec(html);
  assert.ok(cspSources, "the exported page must ship a script-src policy");
  const cspHashes = new Set(
    Array.from(cspSources[1].matchAll(/'sha256-([A-Za-z0-9+/=]+)'/g), (match) => match[1])
  );
  assert.ok(cspHashes.size > 0, "the CSP must authorize at least one hash");

  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), (match) => match[1]);
  assert.ok(scripts.length > 0, "the exported page must contain inline scripts");
  assert.equal(
    scripts.length,
    cspHashes.size,
    "the CSP must authorize exactly the inline scripts the page ships"
  );

  const generatorSource = readFileSync(
    new URL("../scripts/generate_partners_data.py", import.meta.url),
    "utf8"
  );
  for (const source of scripts) {
    const digest = createHash("sha256").update(source, "utf8").digest("base64");
    assert.ok(cspHashes.has(digest), "every inline script must be authorized by its own hash");
    assert.ok(
      generatorSource.includes(`"sha256-${digest}"`),
      "every Builder export hash must be listed in TRUSTED_INLINE_SCRIPT_HASHES"
    );
  }
});

test("the exported footer mirrors the site footer", async () => {
  const harness = createHarness();
  await exportWith(
    harness,
    { slug: "FooterCheck", handle: "@FooterCheck", name: "Footer", avatar: "", banner: "", blocks: [] },
    async () => {
      throw new Error("no network expected");
    }
  );

  const archive = new Uint8Array(await harness.downloads[0].blob.arrayBuffer());
  const entries = ACExport.readZip(archive);
  const html = new TextDecoder().decode(entries.find((entry) => entry.name === "FooterCheck/index.html").data);

  // Same structure as the shell footer in atcreators/index.html: the brand and the
  // email are flex items with a 0.75rem gap, and the legal list carries three items.
  assert.match(html, /<div class="ac-shell-footer-copy">/);
  assert.match(html, /<nav id="shell-legal-nav" class="ac-shell-footer-links"/);
  assert.match(html, /id="shell-privacy-link"/);
  assert.match(html, /id="shell-terms-link"/);
  assert.match(html, /id="shell-cookie-preferences"/);
  assert.match(html, /\.ac-shell-footer-copy,\s*\n\s*\.ac-shell-footer-links \{/);
  assert.match(html, /\.ac-shell-footer-inner \{[\s\S]*?gap: 0\.75rem/);
});

test("the exported footer stays pinned and the notice clears it", async () => {
  const harness = createHarness();
  await exportWith(
    harness,
    { slug: "PinCheck", handle: "@PinCheck", name: "Pin", avatar: "", banner: "", blocks: [] },
    async () => {
      throw new Error("no network expected");
    }
  );

  const archive = new Uint8Array(await harness.downloads[0].blob.arrayBuffer());
  const entries = ACExport.readZip(archive);
  const html = new TextDecoder().decode(entries.find((entry) => entry.name === "PinCheck/index.html").data);

  const footer = /\.ac-shell-footer \{([\s\S]*?)\}/.exec(html)[1];
  assert.match(footer, /position: sticky;/);
  assert.match(footer, /bottom: 0;/);

  // Chrome bounces the document past its last pixel on touch/touchpad input,
  // which drags a sticky footer off the bottom edge. The export opts out.
  assert.match(html, /html \{[\s\S]*?overscroll-behavior-y: none;/);
  assert.match(html, /body \{[\s\S]*?overscroll-behavior-y: none;/);

  const banner = /\.ac-shell-cookie-banner \{([\s\S]*?)\}/.exec(html)[1];
  assert.match(banner, /var\(--ac-shell-footer-h/);
  assert.ok(html.includes("syncFooterInset"), "the notice must measure the pinned footer");
  assert.ok(html.includes('setProperty(\n        "--ac-shell-footer-h"'), "the measured height must reach CSS");

  // On phones the long studio name is dropped so the pinned bar stays thin.
  assert.match(html, /\.ac-shell-footer-copy span \{\s*display: none;/);
});

test("the desktop-only notice does not mistake a coarse pointer for a phone", () => {
  // A touchscreen laptop still has a mouse, and a square monitor is not a phone:
  // only a device without hover, or a genuinely narrow window, shows the notice.
  assert.match(BUILDER_HTML, /@media \(max-width: 760px\), \(hover: none\) and \(pointer: coarse\)/);
  assert.equal(
    BUILDER_HTML.includes("@media (max-width: 760px), (pointer: coarse)"),
    false,
    "a bare coarse pointer query raises a false mobile alarm on desktop hardware"
  );
});

test("preview markup disables links without changing the exported page", async () => {
  const harness = createHarness();
  vm.runInContext(
    `Object.assign(state, { slug: "PreviewCheck", handle: "@PreviewCheck", name: "Preview Check",
       avatar: "", banner: "",
       blocks: [{ id: "1", type: "link", label: "Site", meta: "", url: "https://example.com/page" }] })`,
    harness.context
  );

  const preview = vm.runInContext("buildExportHtml(state, { preview: true })", harness.context);
  const exported = vm.runInContext("buildExportHtml(state)", harness.context);

  assert.ok(preview.includes('aria-disabled="true"'), "preview links must be inert");
  assert.equal(preview.includes('href="https://example.com/page"'), false, "preview must not carry a real link");
  assert.ok(exported.includes('href="https://example.com/page"'), "the exported page keeps the real link");
  assert.ok(exported.includes('rel="noopener noreferrer"'), "exported external links stay safe");
});

test("a rejected import leaves the current project untouched", async () => {
  const harness = createHarness();
  vm.runInContext(
    `Object.assign(state, { slug: "KeepMe", name: "Keep", tags: ["gaming"],
       blocks: [{ id: "1", type: "paragraph", text: "Hi" }] })`,
    harness.context
  );
  const snapshot = () =>
    vm.runInContext(
      "JSON.stringify({ slug: state.slug, name: state.name, tags: state.tags, blocks: state.blocks })",
      harness.context
    );
  const before = snapshot();

  assert.throws(() =>
    vm.runInContext(
      `importProject({ slug: "Other", name: "Other", tags: ["not-a-tag"], blocks: [] })`,
      harness.context
    )
  );
  assert.equal(snapshot(), before, "validation must run before any assignment");

  assert.throws(() =>
    vm.runInContext(
      `importProject({ slug: "Other", blocks: [{ type: "link", label: "x", url: "example.com" }] })`,
      harness.context
    )
  );
  assert.equal(snapshot(), before, "an unusable link URL rejects the import");
});

test("export does not modify the repository partner folder", async () => {
  const harness = createHarness();
  const before = new Map();
  const partnersDir = new URL("../atcreators/partners/", import.meta.url);
  const { readdirSync, statSync } = await import("node:fs");
  for (const name of readdirSync(partnersDir).sort()) {
    const file = new URL(name, partnersDir);
    before.set(name, statSync(file).size);
  }

  await exportWith(
    harness,
    { slug: "IsolationCheck", avatar: "", banner: "", blocks: [] },
    async () => {
      throw new Error("no network expected");
    }
  );

  const after = new Map();
  for (const name of readdirSync(partnersDir).sort()) {
    after.set(name, statSync(new URL(name, partnersDir)).size);
  }
  assert.deepEqual(after, before);
});

test("the richer blocks export clean markup and pass the Python generator", async () => {
  const harness = createHarness();
  await exportWith(
    harness,
    {
      slug: "RichBlocks",
      handle: "@RichBlocks",
      name: "Rich Blocks",
      avatar: "",
      banner: "",
      blocks: [
        { id: "b1", type: "heading", text: "Work", align: "center" },
        { id: "b2", type: "list", text: " One \n\n Two \n", align: "left" },
        { id: "b3", type: "quote", text: "Make it", cite: "Someone" },
        { id: "b4", type: "divider" },
        {
          id: "b5",
          type: "columns",
          heading: "About",
          text: "Text next to the image",
          image: "https://cdn.example/split.webp",
          imageAlt: "Split",
          linkLabel: "",
          linkUrl: "https://instagram.com/rich",
          mediaPosition: "right"
        },
        {
          id: "b6",
          type: "gallery",
          items: [
            { url: "https://cdn.example/one.webp", alt: "One" },
            { url: "https://cdn.example/two.webp", alt: "Two" }
          ]
        },
        {
          id: "b7",
          type: "buttons",
          items: [
            { url: "https://github.com/rich", label: "" },
            { url: "mailto:hello@example.com", label: "Email me" }
          ]
        },
        {
          id: "b8",
          type: "socials",
          items: [{ url: "https://youtube.com/@rich", label: "" }]
        }
      ]
    },
    async () => {
      throw new Error("no network expected");
    }
  );

  const archive = new Uint8Array(await harness.downloads[0].blob.arrayBuffer());
  const entries = ACExport.readZip(archive);
  const html = new TextDecoder().decode(entries.find((entry) => entry.name === "RichBlocks/index.html").data);

  assert.match(html, /<h2 class="cp-heading cp-align-center">Work<\/h2>/);
  assert.match(html, /<ul class="cp-list"><li>One<\/li><li>Two<\/li><\/ul>/);
  assert.match(html, /<blockquote class="cp-quote"><p>Make it<\/p><cite>Someone<\/cite><\/blockquote>/);
  assert.match(html, /<hr class="cp-divider" \/>/);

  // Two-column row: the image goes second (flipped) and the link button picks
  // up the Instagram icon on its own.
  assert.match(html, /<div class="cp-split is-flipped">/);
  assert.match(html, /<figure class="cp-split-media"><img src="https:\/\/cdn\.example\/split\.webp"/);
  assert.match(html, /<h2 class="cp-heading">About<\/h2>/);
  assert.match(html, /<a class="cp-link-btn cp-split-link" href="https:\/\/instagram\.com\/rich" target="_blank" rel="noopener noreferrer">/);
  assert.match(html, /cp-link-icon"[^>]*><svg[^>]*>.*?<\/svg><\/span>\s*<span>Instagram<\/span>/s);

  // The gallery is a scrollable strip, one figure per image.
  assert.match(html, /<div class="cp-gallery" role="group" aria-label="Image gallery">/);
  assert.match(html, /<figure class="cp-gallery-item"><img src="https:\/\/cdn\.example\/one\.webp" alt="One"/);
  assert.match(html, /<figure class="cp-gallery-item"><img src="https:\/\/cdn\.example\/two\.webp" alt="Two"/);

  // Button row: GitHub is recognised from its host, the mailto link has no
  // target and keeps only the visible label.
  assert.match(html, /<div class="cp-buttons">/);
  assert.match(html, /<span>GitHub<\/span>/);
  assert.match(html, /<a class="cp-link-btn" href="mailto:hello@example\.com"><span class="cp-link-main">/);
  assert.equal(html.includes('href="mailto:hello@example.com" target='), false);

  // Social links use the platform icon and name when the label is empty.
  assert.match(html, /<div class="cp-socials">/);
  assert.match(html, /<a class="cp-social" href="https:\/\/youtube\.com\/@rich" target="_blank" rel="noopener noreferrer">/);
  assert.match(html, /<span class="cp-social-icon" aria-hidden="true"><svg[^>]*>.*?<\/svg><\/span><span>YouTube<\/span>/s);

  // Selection is a preview affordance; nothing of it reaches the published page.
  assert.equal(html.includes("data-block-id"), false);
  assert.equal(html.includes("is-selected"), false);

  // A profile without a banner must not emit an empty url(), which the
  // publishing validator rejects.
  assert.equal(html.includes('url("")'), false);

  const directory = mkdtempSync(join(tmpdir(), "atcreators-rich-"));
  try {
    const zipPath = join(directory, "package.zip");
    writeFileSync(zipPath, Buffer.from(archive));
    const script = [
      "import sys, zipfile",
      "from pathlib import Path",
      "sys.path.insert(0, sys.argv[2])",
      "from scripts import generate_partners_data as generator",
      "root = Path(sys.argv[1])",
      "with zipfile.ZipFile(sys.argv[3]) as archive:",
      "    archive.extractall(root)",
      "partner = generator.load_partner(root / 'RichBlocks')",
      "print(partner['slug'])"
    ].join("\n");
    const output = execFileSync("python", ["-c", script, directory, process.cwd(), zipPath], {
      encoding: "utf-8"
    }).trim();
    assert.equal(output, "RichBlocks", "the published-page validator accepts the new markup");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the three content ratings choose between no notice, a banner and a blocker", () => {
  const harness = createHarness();
  const build = (rating) => {
    vm.runInContext(
      `Object.assign(state, { slug: "Advisory", handle: "@Advisory", name: "Advisory", avatar: "", banner: "", blocks: [], contentRating: ${rating}, contentRatingConfirmed: true })`,
      harness.context
    );
    return vm.runInContext(`buildExportHtml(state, {})`, harness.context);
  };

  // Level 1: general audiences, nothing in the way.
  const general = build(1);
  assert.equal(general.includes('class="cp-advisory"'), false, "a general-audience profile stays quiet");
  assert.equal(general.includes('id="ac-gate"'), false, "level 1 opens directly");
  assert.match(general, /<meta name="atcreators-content-rating" content="1"/);
  assert.match(general, /atcreators_partner_notice_seen/, "the first-visit notice is not opt-in");

  // Level 2: a highlighted banner, readable without choosing anything.
  const sensitive = build(2);
  assert.match(sensitive, /<aside class="cp-advisory cp-advisory-level-2" role="note"/);
  assert.match(sensitive, /data-notice-es="Contenido para público sensible"/);
  assert.match(sensitive, /data-notice-es="La clasificación describe el contenido habitual del perfil."/);
  assert.equal(sensitive.includes('id="ac-gate"'), false, "level 2 never blocks the page");
  assert.match(sensitive, /<meta name="atcreators-content-rating" content="2"/);
  const banner = sensitive.slice(sensitive.indexOf('<aside class="cp-advisory'), sensitive.indexOf("</aside>"));
  assert.equal(banner.includes("<button"), false, "the banner cannot be dismissed");

  // Level 3: blocking gate plus a permanent advisory.
  const adult = build(3);
  assert.match(adult, /<aside class="cp-advisory cp-advisory-level-3" role="note"/);
  assert.match(adult, /data-notice-es="Contenido para adultos"/);
  assert.match(adult, /<div class="ac-gate" id="ac-gate" role="dialog" aria-modal="true"/);
  assert.match(adult, /data-gate-accept/);
  assert.match(adult, /data-notice-es="Regresar al Hub"/);
  assert.match(adult, /data-notice-es="Sé qué estoy haciendo"/);
  assert.ok(
    adult.indexOf('id="ac-gate"') < adult.indexOf('<header class="ac-shell-header"'),
    "the gate covers the page before it renders"
  );
  assert.match(adult, /id="ac-shell-main" tabindex="-1"/);
  assert.match(adult, /atcreators_advisory_ack/);
  assert.match(adult, /<meta name="atcreators-content-rating" content="3"/);

  // The first-visit notice is separate, shared by every profile.
  assert.match(adult, /atcreators_partner_notice_seen/);
  assert.match(adult, /data-safety-close/);

  // The Builder preview never gates itself, or the profile could not be edited.
  const preview = vm.runInContext(`buildExportHtml(state, { preview: true })`, harness.context);
  assert.equal(preview.includes('id="ac-gate"'), false, "the preview stays editable");

  // A project saved before the ratings existed maps to the strictest level.
  vm.runInContext(
    `Object.assign(state, { contentRating: undefined, contentWarning: true })`,
    harness.context
  );
  const legacy = vm.runInContext(`buildExportHtml(state, {})`, harness.context);
  assert.match(legacy, /<meta name="atcreators-content-rating" content="3"/);
});

test("the preview allows its selection script and marks the selected block", () => {
  const harness = createHarness();
  vm.runInContext(
    `Object.assign(state, { slug: "PreviewCheck", handle: "@PreviewCheck", name: "Preview", avatar: "", banner: "",
      blocks: [{ id: "block-a", type: "paragraph", text: "Hi" }, { id: "block-b", type: "divider" }] })`,
    harness.context
  );
  const html = vm.runInContext(
    `buildExportHtml(state, { preview: true, selectedId: "block-a" })`,
    harness.context
  );

  assert.match(html, /<p class="cp-paragraph is-selected" data-block-id="block-a">Hi<\/p>/);
  assert.match(html, /<hr class="cp-divider" data-block-id="block-b" \/>/);

  // Every inline script in the document must be named by the policy, otherwise
  // the preview silently loses click-to-select.
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const scriptSources = csp.split(";").map((part) => part.trim())
    .find((part) => part.startsWith("script-src ")).split(/\s+/).slice(1);
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), (match) => match[1]);
  assert.equal(scripts.length, 4, "the preview adds one script to the three published ones");
  for (const source of scripts) {
    const hash = `'sha256-${createHash("sha256").update(source, "utf8").digest("base64")}'`;
    assert.ok(scriptSources.includes(hash), `script hash missing from the preview policy: ${hash}`);
  }

  // The exported page keeps exactly the three approved hashes.
  const exported = vm.runInContext(`buildExportHtml(state, {})`, harness.context);
  const exportedCsp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(exported)[1];
  const exportedScripts = Array.from(exported.matchAll(/<script>([\s\S]*?)<\/script>/g), (match) => match[1]);
  assert.equal(exportedScripts.length, 3);
  assert.equal(exportedCsp.includes("k8kiInSCmYvQDG"), false, "the preview hash never ships");
});

test("the insert palette offers every block the editor can create", () => {
  for (const type of [
    "heading", "paragraph", "list", "quote", "link", "buttons", "socials",
    "image", "gallery", "youtube", "columns", "divider"
  ]) {
    assert.ok(BUILDER_HTML.includes(`data-add-block="${type}"`), `the palette is missing ${type}`);
  }
});
