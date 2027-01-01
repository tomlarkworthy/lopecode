#!/usr/bin/env bun
// Re-render the exporter-3 prerender wrapper of each changed notebook before it is published.
//
//   bun scripts/refresh-prerender.mjs --changed publish.txt --repo-root <dir> --cli <lopecode/cli dir> [--out <drawn>]
//   bun scripts/refresh-prerender.mjs --changed publish.txt --repo-root <dir> --accept <drawn> --dom <dir with linkedom>
//   bun scripts/refresh-prerender.mjs --stamp notebooks/<name>.html …
//
// A notebook has a #lope-prerender wrapper only when it was exported with prerender on. A source-only edit
// changes its blocks and leaves that wrapper as it was, so publishing would carry the old snapshot with the
// new blocks. --changed takes each notebook of the list (its .html or .json sidecar) that has a wrapper and that
// the publish job publishes (publish.atproto.auto is true in its sidecar), and does one of:
//
//   stamped    publish.atproto.prerenderOf in the sidecar is the SHA-256 of the .html: nothing is rendered, and the
//              wrapper is published as committed. Any later change of the .html ends the stamp.
//   refreshed  `lope unbundle`, `lope bundle --prerender`, the headless error and running cells removed, and the
//              wrapper alone replaced in the .html (the rest of the file stays byte for byte).
//   refused    the render fails, or draws less than the committed wrapper (checkFreshWrapper). The .html stays as it
//              was, its lines leave the changed list, so it is not published, and the exit code is 1.
//
// Some notebooks draw only in a browser, so the headless render is always refused. To publish one: open it in a
// browser, wait until it has drawn, save it with prerender on, run --stamp on it, and commit the .html and the .json.
// --stamp cannot see what the wrapper was drawn from. It refuses a wrapper with no cell, and one that is still the
// wrapper of HEAD while the blocks are not (exit 1, nothing written for that notebook).
//
// Rendering runs the notebooks' code, so the workflow renders in a job with no secret (--cli --out) and the job that
// holds the password renders nothing (--accept). <drawn> has publish.txt, the list without the refused notebooks, and
// notebooks/<name>.html for each notebook drawn. --accept does not trust it: it reads the notebooks of its own --changed
// list alone, and takes from each file the wrapper alone, with the committed cleanup script in place of the drawn one.
// It refuses, as above, a notebook that <drawn> lacks, and a wrapper that has a script, draws less than the committed
// one, or changes anything outside itself as the publisher's parser (linkedom, resolved from --dom) reads the page.
//
// Options: --failed <file> writes the notebook stems that failed there, one per line.

import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CLOSE_SCRIPT = "</scr" + "ipt>";
const WRAPPER_START = '<style id="lope-prerender-style">';

// Top-level `<script id=…>` spans, skipping comments (an HTML comment may name a script opener as prose).
export function blockSpans(html) {
  const spans = [];
  let i = 0;
  for (;;) {
    const at = html.indexOf("<script", i);
    if (at === -1) return spans;
    const comment = html.indexOf("<!--", i);
    if (comment !== -1 && comment < at) {
      const closes = html.indexOf("-->", comment + 4);
      if (closes === -1) return spans;
      i = closes + 3;
      continue;
    }
    const gt = html.indexOf(">", at);
    if (gt === -1) return spans;
    const close = html.indexOf(CLOSE_SCRIPT, gt);
    const end = close === -1 ? html.length : close + CLOSE_SCRIPT.length;
    const m = /^<script\s+id="([^"]+)"/.exec(html.slice(at, gt + 1));
    if (m) spans.push({ id: m[1], start: at, end });
    i = end;
  }
}

const insideABlock = (html, spans, at) => spans.some((s) => at > s.start && at < s.end);

function wrapperStart(html, spans = blockSpans(html)) {
  for (let i = html.indexOf(WRAPPER_START); i >= 0; i = html.indexOf(WRAPPER_START, i + 1)) {
    if (!insideABlock(html, spans, i)) return i;
  }
  return -1;
}

function cleanupSpan(html, spans, at) {
  return spans.find((s) => s.id === "lope-prerender-cleanup" && s.start > at) ?? null;
}

/** A notebook's prerender wrapper (the three exporter-3 elements), or null when it has none. */
export function wrapperOf(html) {
  const spans = blockSpans(html), at = wrapperStart(html, spans);
  if (at < 0) return null;
  const cleanup = cleanupSpan(html, spans, at);
  if (!cleanup) return null;
  return html.slice(at, cleanup.end);
}

/** The notebook with its wrapper replaced by `wrapper`; the rest of its bytes stay as they were. */
export function writeWrapper(html, wrapper) {
  const spans = blockSpans(html), at = wrapperStart(html, spans);
  if (at < 0) return html;
  const cleanup = cleanupSpan(html, spans, at);
  if (!cleanup) throw new Error("the notebook's prerender has no cleanup script");
  return html.slice(0, at) + wrapper + html.slice(cleanup.end);
}

function tagEnd(html, lt) {
  for (let i = lt + 1; i < html.length; i++) {
    const c = html[i];
    if (c === '"' || c === "'") {
      const close = html.indexOf(c, i + 1);
      if (close === -1) return html.indexOf(">", i);
      i = close;
    } else if (c === ">") return i;
  }
  return -1;
}

function classOf(opener) {
  const m = /(?:^|\s)class\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(opener);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : "";
}

const FAILED_CELL = /\bobservablehq--(?:error|running)\b/;

// The index just after the tag closing the element (a div, unless `tag` names another) opened at `openStart`.
function matchingEnd(html, openStart, tag = "div") {
  const open = `<${tag}`, shut = `</${tag}`;
  let depth = 0, i = openStart;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) return html.length;
    const lower = html.slice(lt, lt + 8).toLowerCase();
    if (lower.startsWith("<!--")) {
      const e = html.indexOf("-->", lt + 4);
      i = e === -1 ? html.length : e + 3;
      continue;
    }
    if (lower.startsWith("<style") && /[\s>]/.test(html[lt + 6] ?? "") || lower.startsWith("<script") && /[\s>]/.test(html[lt + 7] ?? "")) {
      const name = lower.startsWith("<style") ? "</style>" : "</scr" + "ipt>";
      const e = html.toLowerCase().indexOf(name, lt + 7);
      i = e === -1 ? html.length : e + name.length;
      continue;
    }
    if (lower.startsWith(open) && /[\s>\/]/.test(html[lt + open.length] ?? "")) {
      const end = tagEnd(html, lt);
      if (end === -1) return html.length;
      if (html[end - 1] !== "/") depth++;
      i = end + 1;
      continue;
    }
    if (lower.startsWith(shut) && /[\s>]/.test(html[lt + shut.length] ?? "")) {
      depth--;
      const end = tagEnd(html, lt);
      if (end === -1) return html.length;
      i = end + 1;
      if (depth === 0) return i;
      continue;
    }
    i = lt + 1;
  }
  return html.length;
}

/** The wrapper without the headless error and running cells, which show nothing useful without JS. */
export function stripFailedCells(wrapper) {
  let out = "", i = 0, removed = 0;
  while (i < wrapper.length) {
    const lt = wrapper.indexOf("<", i);
    if (lt === -1) { out += wrapper.slice(i); break; }
    out += wrapper.slice(i, lt);
    const lower = wrapper.slice(lt, lt + 8).toLowerCase();
    if (lower.startsWith("<!--")) {
      const e = wrapper.indexOf("-->", lt + 4), end = e === -1 ? wrapper.length : e + 3;
      out += wrapper.slice(lt, end); i = end; continue;
    }
    if (lower.startsWith("<style") && /[\s>]/.test(wrapper[lt + 6] ?? "") || lower.startsWith("<script") && /[\s>]/.test(wrapper[lt + 7] ?? "")) {
      const name = lower.startsWith("<style") ? "</style>" : "</scr" + "ipt>";
      const e = wrapper.toLowerCase().indexOf(name, lt + 7), end = e === -1 ? wrapper.length : e + name.length;
      out += wrapper.slice(lt, end); i = end; continue;
    }
    if (lower.startsWith("<div") && /[\s>\/]/.test(wrapper[lt + 4] ?? "")) {
      const end = tagEnd(wrapper, lt);
      if (end !== -1 && FAILED_CELL.test(classOf(wrapper.slice(lt, end + 1)))) {
        i = matchingEnd(wrapper, lt);
        removed++;
        continue;
      }
    }
    out += "<"; i = lt + 1;
  }
  return { html: out, removed };
}

function decodeEntities(text) {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
}

// What a reader sees in an HTML fragment: no tags, styles, scripts or comments, whitespace collapsed.
export function visibleText(fragment) {
  let out = "", i = 0;
  while (i < fragment.length) {
    const lt = fragment.indexOf("<", i);
    if (lt === -1) { out += fragment.slice(i); break; }
    out += fragment.slice(i, lt);
    const lower = fragment.slice(lt, lt + 8).toLowerCase();
    if (lower.startsWith("<!--")) {
      const e = fragment.indexOf("-->", lt + 4);
      i = e === -1 ? fragment.length : e + 3; continue;
    }
    if (lower.startsWith("<style") && /[\s>]/.test(fragment[lt + 6] ?? "") || lower.startsWith("<script") && /[\s>]/.test(fragment[lt + 7] ?? "")) {
      const name = lower.startsWith("<style") ? "</style>" : CLOSE_SCRIPT;
      const e = fragment.toLowerCase().indexOf(name, lt + 7);
      i = e === -1 ? fragment.length : e + name.length; continue;
    }
    if (/[a-zA-Z\/!?]/.test(fragment[lt + 1] ?? "")) {
      const end = tagEnd(fragment, lt);
      i = end === -1 ? fragment.length : end + 1; continue;
    }
    out += "<"; i = lt + 1;
  }
  return decodeEntities(out).replace(/\s+/g, " ").trim();
}

const DRAWN = /<(?:svg|img|canvas|input|select|textarea|video|audio|iframe|object)[\s>\/]/i;

const ELEMENT_DUMP = /^(?:\S+(?: \S+)? = )?(?:HTML|SVG)\w*Element \{/;

// A fragment without the inspector's dumps of DOM elements (`name = HTMLElement {Symbol(listeners): …`). They tell a
// reader nothing, and whether a headless render prints one or leaves the cell empty depends on timing.
function withoutElementDumps(fragment) {
  let out = "", i = 0;
  for (const m of fragment.matchAll(/<(span|div)\b[^>]*\bobservablehq--inspect\b[^>]*>/g)) {
    if (m.index < i) continue;
    const end = matchingEnd(fragment, m.index, m[1]);
    if (!ELEMENT_DUMP.test(visibleText(fragment.slice(m.index, end)))) continue;
    out += fragment.slice(i, m.index);
    i = end;
  }
  return out + fragment.slice(i);
}

// The observable cell divs of a snapshot, the visible text each shows, and how many copies of each have content
// (a cell can be drawn twice, on the page and inside another cell). Import cells are markup for the module
// list, not page content, so they count as cells but not as content.
export function snapshotContent(wrapper) {
  const cells = [];
  let i = 0;
  while (i < wrapper.length) {
    const lt = wrapper.indexOf("<", i);
    if (lt === -1) break;
    const lower = wrapper.slice(lt, lt + 8).toLowerCase();
    if (lower.startsWith("<!--")) {
      const e = wrapper.indexOf("-->", lt + 4);
      i = e === -1 ? wrapper.length : e + 3; continue;
    }
    if (lower.startsWith("<style") && /[\s>]/.test(wrapper[lt + 6] ?? "") || lower.startsWith("<script") && /[\s>]/.test(wrapper[lt + 7] ?? "")) {
      const name = lower.startsWith("<style") ? "</style>" : CLOSE_SCRIPT;
      const e = wrapper.toLowerCase().indexOf(name, lt + 7);
      i = e === -1 ? wrapper.length : e + name.length; continue;
    }
    if (lower.startsWith("<div") && /[\s>\/]/.test(wrapper[lt + 4] ?? "")) {
      const end = tagEnd(wrapper, lt);
      if (end === -1) break;
      const opener = wrapper.slice(lt, end + 1);
      const cell = /(?:^|\s)cell\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(opener);
      if (cell) {
        const isImport = /(?:^|\s)data-cell-type\s*=\s*"import"/.test(opener) || /\blope-viz-import\b/.test(classOf(opener));
        cells.push({ name: cell[1] ?? cell[2] ?? cell[3], isImport, start: lt, openEnd: end + 1 });
      }
      i = end + 1; continue;
    }
    i = lt + 1;
  }
  const content = new Map(), copies = new Map();
  let total = 0;
  for (let k = 0; k < cells.length; k++) {
    if (cells[k].isImport) continue;
    const until = k + 1 < cells.length ? cells[k + 1].start : wrapper.length;
    const text = visibleText(withoutElementDumps(wrapper.slice(cells[k].openEnd, until))).length;
    content.set(cells[k].name, Math.max(content.get(cells[k].name) ?? 0, text));
    total += text;
    const own = withoutElementDumps(wrapper.slice(cells[k].openEnd, matchingEnd(wrapper, cells[k].start)));
    if (visibleText(own) || DRAWN.test(own)) copies.set(cells[k].name, (copies.get(cells[k].name) ?? 0) + 1);
  }
  return { cells: cells.length, content, copies, total };
}

// The names of the error and running cells of a wrapper as it was rendered.
function failedCellNames(wrapper) {
  const names = new Set();
  for (let lt = wrapper.indexOf("<div"); lt !== -1; lt = wrapper.indexOf("<div", lt + 4)) {
    const end = tagEnd(wrapper, lt);
    if (end === -1) break;
    const opener = wrapper.slice(lt, end + 1);
    if (!FAILED_CELL.test(classOf(opener))) continue;
    const cell = /\scell\s*=\s*"([^"]*)"/.exec(opener);
    if (cell) names.add(cell[1]);
  }
  return names;
}

/**
 * Refuse a fresh wrapper that draws less than the committed one: it has no cell, a cell with content is now an error
 * or still running, a cell's text or the page's text fell below half. A cell that is absent from the render passes,
 * as the edit may have deleted it.
 */
export function checkFreshWrapper(committed, fresh) {
  const before = snapshotContent(stripFailedCells(committed).html);
  const after = snapshotContent(stripFailedCells(fresh).html);
  if (after.cells === 0) throw new Error("the fresh snapshot has no cell");
  const undrawn = [...failedCellNames(fresh)].filter((name) => (after.copies.get(name) ?? 0) < (before.copies.get(name) ?? 0));
  if (undrawn.length) throw new Error(`the fresh snapshot has an error or a running cell in place of the content of ${undrawn.slice(0, 3).join(", ")}${undrawn.length > 3 ? ` and ${undrawn.length - 3} more` : ""}`);
  const lost = [];
  for (const [name, was] of before.content) {
    if (was < 200) continue;
    const now = after.content.get(name);
    if (now !== undefined && now < was * 0.5) lost.push(`${name} (${was} -> ${now} characters)`);
  }
  if (lost.length) throw new Error(`the fresh snapshot lost the content of ${lost.slice(0, 3).join(", ")}`);
  if (before.total >= 400 && after.total < before.total * 0.5)
    throw new Error(`the fresh snapshot has ${after.total} characters of content, from ${before.total}`);
}

const sha256 = (html) => createHash("sha256").update(html).digest("hex");

// publish.atproto of a notebook's sidecar, or null.
function declarationOf(htmlPath) {
  const side = htmlPath.replace(/\.html$/, ".json");
  return existsSync(side) ? JSON.parse(readFileSync(side, "utf8")).publish?.atproto ?? null : null;
}

// A notebook's text without its wrapper.
const withoutWrapper = (html) => wrapperOf(html) ? writeWrapper(html, "") : html;

/** Record in the sidecar that the wrapper of this .html is current. Throws when it can see that it is not. */
export function stampNotebook(htmlPath) {
  const html = readFileSync(htmlPath, "utf8"), wrapper = wrapperOf(html);
  if (!wrapper) throw new Error("it has no prerender wrapper: save it from a browser with prerender on");
  if (snapshotContent(stripFailedCells(wrapper).html).cells === 0) throw new Error("its prerender wrapper has no cell: save it again once the page has drawn");
  if (!declarationOf(htmlPath)) throw new Error("its sidecar has no publish.atproto");
  const head = spawnSync("git", ["show", `HEAD:./${basename(htmlPath)}`], { cwd: dirname(htmlPath), encoding: "utf8", maxBuffer: 1 << 28 });
  if (head.status === 0 && wrapperOf(head.stdout) === wrapper && withoutWrapper(head.stdout) !== withoutWrapper(html))
    throw new Error("its blocks changed since HEAD and its prerender wrapper did not: save it from a browser with prerender on");
  const sidePath = htmlPath.replace(/\.html$/, ".json"), side = JSON.parse(readFileSync(sidePath, "utf8"));
  side.publish.atproto.prerenderOf = sha256(html);
  writeFileSync(sidePath, JSON.stringify(side, null, 2) + "\n");
}

/** The changed list without the notebooks whose stems are in `failed`. */
export function withoutFailed(list, failed) {
  const stems = new Set([...failed].map((f) => f.replace(/\.html$/, "")));
  return list.split("\n").filter((line) => {
    const p = line.trim();
    if (!p) return false;
    const m = /^notebooks\/(.+)\.(html|json)$/.exec(p);
    return !(m && stems.has(m[1]));
  }).map((line) => line + "\n").join("");
}

// The stems of the notebooks a changed list names, by .html or .json sidecar.
const stemsIn = (list) => [...new Set(list.split("\n").map((line) => /^notebooks\/(.+)\.(?:html|json)$/.exec(line.trim())?.[1]).filter(Boolean))];

// Those of them that are in the repository.
export const stemsOf = (list, repoRoot) => stemsIn(list).filter((stem) => existsSync(join(repoRoot, "notebooks", `${stem}.html`)));

function runCli(cliDir, args, cwd, env) {
  const runner = process.versions.bun ? process.execPath : "bun";
  const r = spawnSync(runner, [join(cliDir, "bin/lope.mjs"), ...args], { cwd, env, encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0) {
    const why = (r.stderr || r.stdout || "").trim().split("\n").slice(-6).join("\n");
    throw new Error(`lope ${args[0]} exited ${r.status}${why ? `:\n${why}` : ""}`);
  }
  return r.stdout;
}

// What a page publishes besides its snapshot, as `parse` reads it: its title and meta tags, and the document without the
// style and the div of the wrapper. Throws when those two hold a script.
function outsideWrapper(html, parse) {
  const doc = parse(html);
  const card = [doc.querySelector("title")?.textContent ?? null, ...[...doc.querySelectorAll("meta")].map((m) => m.outerHTML)];
  for (const id of ["lope-prerender-style", "lope-prerender"]) {
    const el = doc.querySelector(`#${id}`);
    if (!el) throw new Error(`the page with the drawn wrapper has no #${id}`);
    if (el.querySelector("script")) throw new Error("the drawn wrapper has a script in it");
    el.remove();
  }
  return JSON.stringify([card, doc.documentElement.outerHTML]);
}

/** What takes the place of a render where the notebooks were drawn by another job, into `dir`. */
export function drawnIn(dir, parse) {
  const listed = existsSync(join(dir, "publish.txt")) ? stemsIn(readFileSync(join(dir, "publish.txt"), "utf8")) : [];
  return {
    render(htmlPath) {
      const name = basename(htmlPath), drawn = join(dir, "notebooks", name);
      if (!listed.includes(name.replace(/\.html$/, "")) || !existsSync(drawn)) throw new Error("the drawing job gave no snapshot of it; its log says why");
      if (!lstatSync(drawn).isFile()) throw new Error("the drawn notebook is not a file");
      const wrapper = wrapperOf(readFileSync(drawn, "utf8")), own = wrapperOf(readFileSync(htmlPath, "utf8"));
      if (!wrapper) throw new Error("the drawn notebook has no prerender wrapper");
      const cleanup = (w) => blockSpans(w).find((s) => s.id === "lope-prerender-cleanup").start;
      return wrapper.slice(0, cleanup(wrapper)) + own.slice(cleanup(own));
    },
    check(committed, next) {
      if (outsideWrapper(next, parse) !== outsideWrapper(committed, parse)) throw new Error("the drawn wrapper changes the page outside itself");
    },
  };
}

/**
 * `render(htmlPath)` names the notebook and gives the freshly bundled HTML, or throws. `check(html, next)` throws when
 * the page about to be written may not take the place of the committed one.
 */
export function refreshNotebooks({ repoRoot, list, render, check = () => {}, write = true }) {
  const failed = [], refreshed = [], stamped = [], drawn = [];
  for (const stem of stemsOf(list, repoRoot)) {
    const path = join(repoRoot, "notebooks", `${stem}.html`);
    const html = readFileSync(path, "utf8");
    if (!wrapperOf(html)) continue; // no snapshot is carried for it
    try {
      const decl = declarationOf(path);
      if (decl?.auto !== true) continue; // the publish job does not publish it
      if (decl.prerenderOf === sha256(html)) { stamped.push(path); continue; }
      const fresh = render(path);
      const wrapper = wrapperOf(fresh);
      if (!wrapper) throw new Error("the fresh bundle has no prerender wrapper");
      checkFreshWrapper(wrapperOf(html), wrapper);
      const cleaned = stripFailedCells(wrapper);
      const next = writeWrapper(html, cleaned.html);
      check(html, next);
      drawn.push(stem);
      if (next !== html) {
        if (write) writeFileSync(path, next);
        refreshed.push({ path, removed: cleaned.removed, before: wrapperOf(html).length, after: cleaned.html.length });
      }
    } catch (e) {
      failed.push(stem);
      console.error(`FAIL ${stem}: ${e.message || e}\n  The file is unchanged and is not published. If it draws only in a browser: open it there, save it with prerender on,` +
        `\n  run \`bun scripts/refresh-prerender.mjs --stamp <path of ${stem}.html>\` (the script is in lopecode), and commit the .html and the .json.`);
    }
  }
  return { failed, refreshed, stamped, drawn };
}

function renderWithCli(cliDir, repoRoot, env) {
  return (htmlPath) => {
    const dir = mkdtempSync(join(tmpdir(), "lope-refresh-"));
    try {
      runCli(cliDir, ["unbundle", htmlPath, join(dir, "bundle")], repoRoot, env);
      const out = join(dir, "fresh.html");
      runCli(cliDir, ["bundle", join(dir, "bundle"), "-o", out, "--prerender"], repoRoot, env);
      return readFileSync(out, "utf8");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

// The parser the publish tool reads a page with.
function linkedomOf(dir) {
  const { DOMParser } = createRequire(join(dir, "package.json"))("linkedom");
  return (html) => new DOMParser().parseFromString(html, "text/html");
}

export function main(argv, env = process.env) {
  if (argv[0] === "--stamp" && argv.length > 1) {
    let code = 0;
    for (const path of argv.slice(1)) {
      try { stampNotebook(resolve(path)); console.log(`stamped ${path}`); }
      catch (e) { code = 1; console.error(`NOT STAMPED ${path}: ${e.message || e}`); }
    }
    return code;
  }
  const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv[i + 1]; };
  const changed = flag("--changed"), repoRoot = flag("--repo-root") ? resolve(flag("--repo-root")) : null, cli = flag("--cli");
  const accept = flag("--accept"), dom = flag("--dom"), out = flag("--out");
  if (!changed || !repoRoot || (accept ? !dom || cli || out : !cli)) {
    console.error("usage: bun scripts/refresh-prerender.mjs --changed <list> --repo-root <dir> --cli <lopecode/cli dir> [--out <dir>] [--failed <file>]\n       bun scripts/refresh-prerender.mjs --changed <list> --repo-root <dir> --accept <dir> --dom <dir with linkedom> [--failed <file>]\n       bun scripts/refresh-prerender.mjs --stamp <notebook.html> …");
    return 2;
  }
  const listPath = resolve(changed), list = readFileSync(listPath, "utf8");
  const source = accept ? drawnIn(resolve(accept), linkedomOf(resolve(dom))) : { render: renderWithCli(resolve(cli), repoRoot, env) };
  const { failed, refreshed, stamped, drawn } = refreshNotebooks({ repoRoot, list, ...source });
  if (out) {
    mkdirSync(join(out, "notebooks"), { recursive: true });
    writeFileSync(join(out, "publish.txt"), withoutFailed(list, failed));
    for (const stem of drawn) writeFileSync(join(out, "notebooks", `${basename(stem)}.html`), readFileSync(join(repoRoot, "notebooks", `${stem}.html`)));
  }
  for (const path of stamped) console.log(`stamped ${path}: published with the committed wrapper`);
  for (const r of refreshed) console.log(`refreshed ${r.path}: wrapper ${r.before} -> ${r.after} bytes${r.removed ? `, ${r.removed} headless cells removed` : ""}`);
  if (failed.length) {
    writeFileSync(listPath, withoutFailed(list, failed));
    const failedPath = flag("--failed");
    if (failedPath) writeFileSync(resolve(failedPath), failed.join("\n") + "\n");
    console.error(`not refreshed: ${failed.map((s) => `notebooks/${s}.html`).join(", ")}`);
    return 1;
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
