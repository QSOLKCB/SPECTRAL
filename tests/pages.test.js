/* SPDX-License-Identifier: MIT */
import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root));
const pages = ["index.html", "glitch.html", "rb-420/index.html", "E8/APP/index.html",
  "APP/index.html", "QEC/APP/index.html", "PHOTOACOUSTIC/index.html", "SMBH/index.html"];
const base = new URL("https://qsolkcb.github.io/SPECTRAL/");
const live = Bun.env.SPECTRAL_CHECK_PAGES === "1";

test("all instrument entry points, scripts and styles under /SPECTRAL/", async () => {
  expect(await Bun.file(new URL(".nojekyll", root)).exists()).toBe(true);
  const files = new Map([["", read("index.html")]]);
  for (const page of pages) {
    files.set(page, read(page));
    const html = files.get(page).toString();
    if (page !== "index.html") expect(files.get("").toString()).toContain('href="' + page + '"');
    for (const match of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)) {
      const url = new URL(match[1], new URL(page, base));
      expect(url.href.startsWith(base.href)).toBe(true);
      const path = url.pathname.slice(base.pathname.length);
      files.set(path, read(path));
    }
  }
  for (const [path, bytes] of files) expect(bytes.length, path).toBeGreaterThan(0);
  if (!live) return;

  const errors = [];
  const queue = Array.from(files);
  async function verify() {
    while (queue.length) {
      const [path, expected] = queue.shift();
      try {
        const response = await fetch(new URL(path, base), {
          redirect: "error", signal: AbortSignal.timeout(15000)
        });
        const body = Buffer.from(await response.arrayBuffer());
        if (response.status !== 200 || !body.equals(expected)) {
          errors.push(path + " HTTP " + response.status + ", got " + body.length +
            " bytes, expected " + expected.length + " with identical content");
        }
      } catch (error) {
        errors.push(path + " " + error.message);
      }
    }
  }
  await Promise.all(Array.from({length: 4}, verify));
  expect(errors).toEqual([]);
}, live ? 250000 : 5000);

const run = new Function("document", "location", "globalThis", read("js/pages.js").toString());
function fixture(protocol, broken = false) {
  const scripts = [], notices = [], globals = {};
  const startup = {}, tests = {textContent: "Mathematics: pending"};
  let ready = false;
  const css = {sheet: {cssRules: []}, set href(value) {
    if (!broken) this.sheet.cssRules.push({});
    this.onload();
  }};
  const document = {
    querySelector: () => css,
    getElementById: id => id === "tests" ? tests : ready ? null : startup,
    createElement: () => ({setAttribute() {}}),
    body: {prepend: node => notices.push(node.textContent)},
    head: {append(tag) {
      scripts.push(tag.src);
      if (!broken) {
        if (tag.src.startsWith("js/quantum.js")) globals.SpectralPair = {};
        if (tag.src.startsWith("js/audio.js")) globals.SpectralAudio = {};
        if (tag.src.startsWith("js/app.js")) ready = Boolean(globals.SpectralPair && globals.SpectralAudio);
      }
      tag.onload();
    }}
  };
  run(document, {protocol}, globals);
  return {scripts, notices, tests, startup, ready: () => ready};
}

test("an empty HTTP 200 retries engines before the UI and never loops", async () => {
  const recovered = fixture("https:");
  const failed = fixture("https:", true);
  const offline = fixture("file:");
  await Bun.sleep(0);
  expect(recovered.scripts).toEqual(["js/quantum.js?retry=1", "js/audio.js?retry=1", "js/app.js?retry=1"]);
  expect(recovered.ready()).toBe(true);
  expect(recovered.notices).toEqual([]);
  expect(failed.scripts).toHaveLength(2);
  expect(failed.tests.textContent).toContain("not run");
  expect(failed.startup.textContent).toContain("Could not load");
  expect(failed.notices).toHaveLength(1);
  expect(offline.scripts).toEqual([]);
});
