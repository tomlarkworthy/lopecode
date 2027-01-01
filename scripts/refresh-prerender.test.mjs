// node --test scripts/refresh-prerender.test.mjs   (cli's npm test runs it too)
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { checkFreshWrapper, main, refreshNotebooks, snapshotContent, stampNotebook, stripFailedCells, wrapperOf, writeWrapper, withoutFailed, stemsOf } from "./refresh-prerender.mjs";

const CLOSE = "</scr" + "ipt>";
const wrapper = (body) =>
  `<style id="lope-prerender-style">.theme{}</style>\n` +
  `<div id="lope-prerender"><style>\n.theme{}\n</style>${body}</div>\n` +
  `<script id="lope-prerender-cleanup">void 0;${CLOSE}`;
const cell = (name, text, cls = "observablehq") => `<div class="${cls}" cell="${name}">${text}</div>`;

const notebook = (w, blocks = "const a=1;") =>
  `<!DOCTYPE html>\n<html><head><title>t</title></head><body>\n` +
  (w ? w + "\n" : "") +
  `<script id="@t/a"\n  type="text/plain"\n  data-mime="application/javascript"\n>\n${blocks}\n${CLOSE}\n` +
  `<script id="bootconf.json"\n  type="text/plain"\n  data-mime="application/json"\n>\n{"mains":["@t/a"]}\n${CLOSE}\n` +
  `</body></html>\n`;

const sidecar = (atproto) => JSON.stringify({ publish: { atproto } }, null, 2) + "\n";
const ARMED = sidecar({ did: "did:plc:x", rkey: "r", auto: true });
// A repository with one notebook, and its changed list.
const repoWith = (t, html, side = ARMED) => {
  mkdirSync(join(t, "notebooks"), { recursive: true });
  writeFileSync(join(t, "notebooks/a.html"), html);
  if (side) writeFileSync(join(t, "notebooks/a.json"), side);
  writeFileSync(join(t, "list.txt"), "notebooks/a.html\n");
};
const inTmp = (fn) => () => {
  const t = mkdtempSync(join(tmpdir(), "lope-refresh-"));
  try { fn(t); } finally { rmSync(t, { recursive: true, force: true }); }
};
const readA = (t, ext = "html") => readFileSync(join(t, `notebooks/a.${ext}`), "utf8");
const never = () => { throw new Error("rendered"); };

const text = (n, seed = "word") => Array.from({ length: n }, (_, i) => `${seed}${i}`).join(" ");

test("stripFailedCells removes headless error and running cells whole, keeping their neighbours", () => {
  const w = wrapper(
    `<div id="lopepage-2">` +
    cell("good", "<span>ok</span>") +
    `<div class="observablehq observablehq--error" cell="bad"><div class="inner"><p>Error: boom</p></div></div>` +
    `<div class="observablehq observablehq--running" cell="wait"></div>` +
    `<style>.note::before{content:"<div>"}</style>` +
    cell("after", "kept") +
    `</div>`,
  );
  const r = stripFailedCells(w);
  assert.equal(r.removed, 2);
  assert.match(r.html, /cell="good"/);
  assert.match(r.html, /<div class="observablehq" cell="after">kept<\/div>/);
  assert.doesNotMatch(r.html, /observablehq--error/);
  assert.doesNotMatch(r.html, /observablehq--running/);
  assert.ok(r.html.includes(`<style>.note::before{content:"<div>"}</style>`));
  assert.ok(r.html.includes("void 0;" + CLOSE));
});

test("wrapperOf and writeWrapper touch only the top-level wrapper, not markers inside blocks", () => {
  const w = wrapper(cell("a", "<p>snapshot</p>"));
  const inner = `// exporter template says <style id="lope-prerender-style"> and <div id="lope-prerender">`;
  const html = notebook(w, inner);
  assert.equal(wrapperOf(html), w);
  const fresh = wrapper(cell("a", "<p>fresh</p>"));
  const next = writeWrapper(html, fresh);
  assert.equal(next, notebook(fresh, inner));
  assert.equal(wrapperOf(notebook(null)), null);
  assert.equal(writeWrapper(notebook(null), fresh), notebook(null));
});

// lopecode-tour: `lope bundle --prerender` drew no cell, leaving only the command-palette hint.
test("checkFreshWrapper refuses a fresh snapshot with no cell, as lopecode-tour's headless render gives", () => {
  const committed = wrapper(cell("title", "The Lopecode Tour") + cell("intro", text(60)));
  const fresh = wrapper(`<div id="lopepage-2">↑↓ navigate Enter open Esc close</div>`);
  assert.equal(snapshotContent(fresh).cells, 0);
  assert.throws(() => checkFreshWrapper(committed, fresh), /fresh snapshot has no cell/);
});

// Feeling_of_Computing: 47 loaded cells, 1174 messages -> 66 cells with the chat view unloaded at 0 messages.
test("checkFreshWrapper refuses a fresh snapshot that lost a cell's content, as Feeling_of_Computing's gives", () => {
  const chat = (n) => `Chat Feeling of Computing · ${n} messages, ${n > 0 ? 624 : 0} reactions, read from the PDS`;
  const committed = wrapper(
    cell("focChatView", chat(1174) + " " + text(90)) +
    cell("focWikiView", text(80)) +
    cell("focProjectsView", text(80)),
  );
  const fresh = wrapper(
    cell("focChatView", chat(0) + " … Loading the archive from the PDS…") +
    cell("focWikiView", text(80)) +
    cell("focProjectsView", text(80)) +
    cell("focExtra1", text(60)) + cell("focExtra2", text(60)),
  );
  assert.ok(snapshotContent(fresh).total >= snapshotContent(committed).total * 0.7); // a cell count or total ratio alone would pass
  assert.throws(() => checkFreshWrapper(committed, fresh), /lost the content of focChatView/);
});

test("checkFreshWrapper passes an ordinary refresh and ignores import cells and short cells", () => {
  const committed = wrapper(
    cell("feedView", "The old copy " + text(50)) +
    cell("module @tomlarkworthy/runtime-sdk", text(100), "observablehq lope-viz-import") +
    cell("tiny", "old"),
  );
  const fresh = wrapper(
    cell("feedView", "The new copy is a little longer " + text(50)) +
    cell("module @tomlarkworthy/runtime-sdk", "runtime-sdk", "observablehq lope-viz-import") +
    cell("tiny", "new"),
  );
  assert.doesNotThrow(() => checkFreshWrapper(committed, fresh));
});

test("refreshNotebooks refreshes wrappers that exist, skips notebooks without one, leaves the rest byte for byte", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-refresh-"));
  try {
    mkdirSync(join(t, "notebooks"));
    const stale = wrapper(cell("a", "<p>old copy</p>"));
    const a = notebook(stale);
    writeFileSync(join(t, "notebooks/a.html"), a);
    writeFileSync(join(t, "notebooks/a.json"), ARMED);
    const b = notebook(null);
    writeFileSync(join(t, "notebooks/b.html"), b);
    const seen = [];
    const r = refreshNotebooks({
      repoRoot: t,
      list: "notebooks/a.json\nnotebooks/b.html\nnotebooks/missing.html\n",
      render: (p) => {
        seen.push(p);
        return notebook(wrapper(cell("a", "<p>new copy</p>") + `<div class="observablehq observablehq--error" cell="x"></div>`));
      },
    });
    assert.deepEqual(r.failed, []);
    assert.equal(r.refreshed.length, 1);
    assert.equal(seen.length, 1); // b has no wrapper, missing does not exist
    assert.equal(readFileSync(join(t, "notebooks/a.html"), "utf8"), notebook(wrapper(cell("a", "<p>new copy</p>"))));
    assert.equal(readFileSync(join(t, "notebooks/b.html"), "utf8"), b);
  } finally { rmSync(t, { recursive: true, force: true }); }
});

test("a notebook that cannot render keeps its text and its lines leave the changed list", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-refresh-"));
  try {
    mkdirSync(join(t, "notebooks"));
    const html = notebook(wrapper(cell("a", "<p>old</p>")));
    writeFileSync(join(t, "notebooks/a.html"), html);
    writeFileSync(join(t, "notebooks/a.json"), ARMED);
    writeFileSync(join(t, "notebooks/ok.html"), notebook(wrapper(cell("a", "<p>old</p>"))));
    writeFileSync(join(t, "notebooks/ok.json"), ARMED);
    const r = refreshNotebooks({
      repoRoot: t,
      list: "notebooks/a.html\nnotebooks/a.json\nnotebooks/ok.html\n",
      render: (p) => { if (p.endsWith("a.html")) throw new Error("no #lopepage-2 after boot"); return notebook(wrapper(cell("a", "<p>new</p>"))); },
    });
    assert.deepEqual(r.failed, ["a"]);
    assert.equal(readFileSync(join(t, "notebooks/a.html"), "utf8"), html);
    assert.equal(withoutFailed("notebooks/a.html\nnotebooks/a.json\nnotebooks/ok.html\nmodules/x.js\n", r.failed),
      "notebooks/ok.html\nmodules/x.js\n");
  } finally { rmSync(t, { recursive: true, force: true }); }
});

const fakeCli = (t, fresh) => {
  mkdirSync(join(t, "cli/bin"), { recursive: true });
  writeFileSync(fresh, notebook(wrapper(cell("a", "<p>new</p>") + `<div class="observablehq observablehq--running" cell="r"></div>`)));
  writeFileSync(join(t, "cli/bin/lope.mjs"),
    `import { mkdirSync, readFileSync, writeFileSync } from "node:fs";\n` +
    `const [cmd, ...a] = process.argv.slice(2);\n` +
    `if (cmd === "unbundle") { if (a.length !== 2 || !a[1].endsWith("/bundle")) process.exit(5); mkdirSync(a[1], { recursive: true }); writeFileSync(a[1] + "/from", a[0]); }\n` +
    `else if (cmd === "bundle") {\n` +
    `  if (!a.includes("-o") || !a.includes("--prerender")) process.exit(4);\n` +
    `  const from = readFileSync(a[0] + "/from", "utf8");\n` +
    `  if (process.env.FAIL_BAD && from.includes("bad")) process.exit(2);\n` +
    `  writeFileSync(a[a.indexOf("-o") + 1], readFileSync(process.env.FRESH_HTML));\n` +
    `}\n` +
    `else process.exit(5);\n`);
};

test("main runs the CLI for each stem, strips failed cells, and exits 0", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-refresh-"));
  try {
    mkdirSync(join(t, "notebooks"));
    fakeCli(t, join(t, "fresh.html"));
    const html = notebook(wrapper(cell("a", "<p>old</p>")));
    writeFileSync(join(t, "notebooks/a.html"), html);
    writeFileSync(join(t, "notebooks/a.json"), ARMED);
    const list = join(t, "list.txt");
    writeFileSync(list, "notebooks/a.html\n");
    const r = main(["--changed", list, "--repo-root", t, "--cli", join(t, "cli")], { ...process.env, FRESH_HTML: join(t, "fresh.html") });
    assert.equal(r, 0);
    assert.equal(readFileSync(join(t, "notebooks/a.html"), "utf8"), notebook(wrapper(cell("a", "<p>new</p>"))));
  } finally { rmSync(t, { recursive: true, force: true }); }
});

test("main exits 1 when a render fails, leaves that notebook, and writes the filtered list", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-refresh-"));
  try {
    mkdirSync(join(t, "notebooks"));
    fakeCli(t, join(t, "fresh.html"));
    const bad = notebook(wrapper(cell("a", "<p>old bad</p>")), "const a=1;");
    const good = notebook(wrapper(cell("a", "<p>old good</p>")), "const a=2;");
    // The fake CLI fails a notebook whose source path contains "bad".
    writeFileSync(join(t, "notebooks/bad.html"), bad);
    writeFileSync(join(t, "notebooks/bad.json"), ARMED);
    writeFileSync(join(t, "notebooks/good.html"), good);
    writeFileSync(join(t, "notebooks/good.json"), ARMED);
    const list = join(t, "list.txt");
    writeFileSync(list, "notebooks/bad.html\nnotebooks/good.html\n");
    const r = main(["--changed", list, "--repo-root", t, "--cli", join(t, "cli")], { ...process.env, FRESH_HTML: join(t, "fresh.html"), FAIL_BAD: "1" });
    assert.equal(r, 1);
    assert.equal(readFileSync(join(t, "notebooks/bad.html"), "utf8"), bad);
    assert.equal(readFileSync(join(t, "notebooks/good.html"), "utf8"), notebook(wrapper(cell("a", "<p>new</p>")), "const a=2;"));
    assert.equal(readFileSync(list, "utf8"), "notebooks/good.html\n");
  } finally { rmSync(t, { recursive: true, force: true }); }
});

test("stemsOf names each notebook once, by .html or sidecar, and ignores other paths", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-refresh-"));
  try {
    mkdirSync(join(t, "notebooks"));
    writeFileSync(join(t, "notebooks/a.html"), "x");
    assert.deepEqual(stemsOf("notebooks/a.json\nnotebooks/a.html\nmodules/m.js\nnotebooks/nope.html\n", t), ["a"]);
  } finally { rmSync(t, { recursive: true, force: true }); }
});

const ERROR = "observablehq observablehq--error", RUNNING = "observablehq observablehq--running";

// svg-lens: ten cells of prose became "RuntimeError: tex could not be resolved".
test("checkFreshWrapper refuses a cell with content that is now an error or running, whatever its length", () => {
  const committed = wrapper(cell("lensesP", "short prose") + cell("plot", `<svg width="9"></svg>`) + cell("rest", text(90)));
  const rest = cell("rest", text(90)), plot = cell("plot", `<svg width="9"></svg>`);
  assert.throws(() => checkFreshWrapper(committed, wrapper(cell("lensesP", "RuntimeError: tex could not be resolved", ERROR) + plot + rest)), /in place of the content of lensesP/);
  assert.throws(() => checkFreshWrapper(committed, wrapper(cell("lensesP", "short prose") + cell("plot", "", RUNNING) + rest)), /in place of the content of plot/);
});

test("checkFreshWrapper passes a cell the edit deleted, a failed cell that had no content, and one whose good copy is still drawn", () => {
  const committed = wrapper(cell("gone", text(60)) + cell("hue", "slider") + cell("empty", "") + cell("rest", text(90)));
  const fresh = wrapper(cell("hue", "slider") + cell("hue", "", RUNNING) + cell("empty", "", ERROR) + cell("fresh", "Error", ERROR) + cell("rest", text(90)));
  assert.doesNotThrow(() => checkFreshWrapper(committed, fresh));
});

test("checkFreshWrapper refuses a page whose text fell below half with no single cell to name", () => {
  const many = (n) => Array.from({ length: n }, (_, i) => cell(`c${i}`, "x".repeat(150))).join("");
  assert.throws(() => checkFreshWrapper(wrapper(many(10)), wrapper(many(4))), /600 characters of content, from 1500/);
  assert.doesNotThrow(() => checkFreshWrapper(wrapper(many(10)), wrapper(many(5))));
});

test("main holds back a notebook whose fresh snapshot draws less: file unchanged, line gone from the list, exit 1", inTmp((t) => {
  const html = notebook(wrapper(cell("a", "old") + cell("r", "content")));
  repoWith(t, html);
  fakeCli(t, join(t, "fresh.html")); // draws r as a running cell
  const r = main(["--changed", join(t, "list.txt"), "--repo-root", t, "--cli", join(t, "cli")], { ...process.env, FRESH_HTML: join(t, "fresh.html") });
  assert.equal(r, 1);
  assert.equal(readA(t), html);
  assert.equal(readFileSync(join(t, "list.txt"), "utf8"), "");
}));

test("a notebook the publish job does not publish is not rendered and keeps its line", inTmp((t) => {
  for (const side of [sidecar({ did: "did:plc:x", rkey: "r", auto: false }), "{}\n", null]) {
    rmSync(join(t, "notebooks"), { recursive: true, force: true });
    repoWith(t, notebook(wrapper(cell("a", "old"))), side);
    assert.deepEqual(refreshNotebooks({ repoRoot: t, list: "notebooks/a.html\n", render: never }), { failed: [], refreshed: [], stamped: [], drawn: [] });
  }
}));

test("a stamped notebook is published as committed with no render, until its blocks or its wrapper change", inTmp((t) => {
  const html = notebook(wrapper(cell("a", "drawn in a browser")));
  repoWith(t, html);
  assert.equal(main(["--stamp", join(t, "notebooks/a.html")]), 0);
  assert.equal(JSON.parse(readA(t, "json")).publish.atproto.prerenderOf, createHash("sha256").update(html).digest("hex"));
  assert.equal(JSON.parse(readA(t, "json")).publish.atproto.auto, true);
  const run = () => refreshNotebooks({ repoRoot: t, list: "notebooks/a.html\n", render: never });
  assert.deepEqual(run().failed, []);
  assert.equal(run().stamped.length, 1);
  assert.equal(readA(t), html);
  for (const edited of [html.replace("const a=1;", "const a=2;"), html.replace("in a browser", "elsewhere")]) {
    writeFileSync(join(t, "notebooks/a.html"), edited);
    assert.deepEqual(run().failed, ["a"]); // the render is asked for again
  }
}));

test("--stamp refuses a notebook with no wrapper, no cell in it, or no publish.atproto, and writes nothing", inTmp((t) => {
  for (const [html, side, why] of [
    [notebook(null), ARMED, /no prerender wrapper/],
    [notebook(wrapper("<p>hint</p>")), ARMED, /has no cell/],
    [notebook(wrapper(cell("a", "x"))), "{}\n", /no publish.atproto/],
  ]) {
    repoWith(t, html, side);
    assert.throws(() => stampNotebook(join(t, "notebooks/a.html")), why);
    assert.equal(main(["--stamp", join(t, "notebooks/a.html")]), 1);
    assert.equal(readA(t, "json"), side);
  }
}));

test("--stamp refuses blocks edited since HEAD under HEAD's wrapper, and takes them with a new wrapper", inTmp((t) => {
  const git = (...a) => assert.equal(spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...a], { cwd: t }).status, 0);
  const old = wrapper(cell("a", "old"));
  repoWith(t, notebook(old));
  git("init", "-q"); git("add", "notebooks/a.html", "notebooks/a.json"); git("commit", "-qm", "x");
  stampNotebook(join(t, "notebooks/a.html")); // as committed
  writeFileSync(join(t, "notebooks/a.html"), notebook(old, "const a=2;"));
  assert.throws(() => stampNotebook(join(t, "notebooks/a.html")), /its prerender wrapper did not/);
  writeFileSync(join(t, "notebooks/a.html"), notebook(wrapper(cell("a", "new")), "const a=2;"));
  stampNotebook(join(t, "notebooks/a.html"));
}));

// ledger: a render prints the dump of a detached element or leaves the cell empty, as its timing falls.
const dump = (name) => `<span class="observablehq--collapsed observablehq--inspect"><span class="observablehq--cellname">${name} = </span>` +
  `<a><svg width="8" height="8" class="observablehq--caret"><path d="M7 4L1 8V0z"/></svg>HTMLElement {</a>` +
  `<span class="observablehq--symbol">Symbol(listeners)</span>: <span class="observablehq--shallow">${"Object".repeat(90)}</span>, …}</span>`;

test("checkFreshWrapper does not count the inspector's dump of an element: not for the cell, the total or an error", () => {
  const names = ["sessionsSection", "modulesSection", "viewof cadenceMark"];
  const committed = wrapper(names.map((n) => cell(n, dump(n))).join("") + cell("rest", text(90)));
  const fresh = (cls) => wrapper(names.map((n) => cell(n, "", cls)).join("") + cell("rest", text(90)));
  assert.equal(snapshotContent(committed).total, text(90).length);
  assert.doesNotThrow(() => checkFreshWrapper(committed, fresh()));
  assert.doesNotThrow(() => checkFreshWrapper(committed, fresh(ERROR)));
});

test("checkFreshWrapper still counts what stands beside a dump, prose that names an element, and a dump of a plain object", () => {
  const object = dump("o").replace("HTMLElement {", "Object {");
  for (const body of [dump("a") + text(60), `<p>HTMLElement { is how the inspector prints one. ${text(60)}</p>`, object])
    assert.throws(() => checkFreshWrapper(wrapper(cell("a", body) + cell("rest", text(200))), wrapper(cell("a", "") + cell("rest", text(200)))), /lost the content of a /);
});

// The job with the password: takes the wrapper, and nothing else, from what the drawing job hands over.
const HAPPY = fileURLToPath(new URL("../cli/node_modules/happy-dom/lib/index.js", import.meta.url));
// accept() runs main on repoWith's notebook, with `drawn` as the drawing job's a.html and `listed` as its publish.txt.
const accept = (t, drawn, listed = "notebooks/a.html\n") => {
  mkdirSync(join(t, "drawn/notebooks"), { recursive: true });
  if (drawn !== null) writeFileSync(join(t, "drawn/notebooks/a.html"), drawn);
  if (listed !== null) writeFileSync(join(t, "drawn/publish.txt"), listed);
  mkdirSync(join(t, "dom/node_modules/linkedom"), { recursive: true });
  writeFileSync(join(t, "dom/node_modules/linkedom/package.json"), `{"name":"linkedom","main":"index.js"}`);
  writeFileSync(join(t, "dom/node_modules/linkedom/index.js"), `const { Window } = require(${JSON.stringify(HAPPY)});\n` +
    `exports.DOMParser = class { parseFromString(html, type) { return new (new Window().DOMParser)().parseFromString(html, type); } };\n`);
  return main(["--changed", join(t, "list.txt"), "--repo-root", t, "--accept", join(t, "drawn"), "--dom", join(t, "dom")]);
};
const list = (t) => readFileSync(join(t, "list.txt"), "utf8");
const OLD = wrapper(cell("a", "<p>old</p>")), NEW = wrapper(cell("a", "<p>new</p>"));

test("--out hands over the list without the refused notebook, and each notebook drawn, also one that came out the same", inTmp((t) => {
  fakeCli(t, join(t, "fresh.html"));
  mkdirSync(join(t, "notebooks"));
  const lines = ["bad", "good", "same", "plain"].map((n) => `notebooks/${n}.html\n`);
  for (const [n, w] of [["bad", OLD], ["good", OLD], ["same", NEW], ["plain", null]]) {
    writeFileSync(join(t, `notebooks/${n}.html`), notebook(w));
    writeFileSync(join(t, `notebooks/${n}.json`), ARMED);
  }
  writeFileSync(join(t, "list.txt"), lines.join(""));
  const code = main(["--changed", join(t, "list.txt"), "--repo-root", t, "--cli", join(t, "cli"), "--out", join(t, "drawn")], { ...process.env, FRESH_HTML: join(t, "fresh.html"), FAIL_BAD: "1" });
  assert.equal(code, 1);
  assert.equal(readFileSync(join(t, "drawn/publish.txt"), "utf8"), lines.slice(1).join(""));
  assert.deepEqual(readdirSync(join(t, "drawn/notebooks")).sort(), ["good.html", "same.html"]);
  assert.equal(readFileSync(join(t, "drawn/notebooks/good.html"), "utf8"), notebook(NEW));
}));

test("--accept takes the wrapper alone: blocks, title and cleanup script stay as committed", inTmp((t) => {
  repoWith(t, notebook(OLD));
  const drawn = notebook(NEW.replace("void 0;", "steal();"), "const a='theirs';").replace("<title>t<", "<title>theirs<");
  assert.equal(accept(t, drawn), 0);
  assert.equal(readA(t), notebook(NEW));
  assert.equal(list(t), "notebooks/a.html\n");
}));

// webtile-publisher: its snapshot has the source of a whole notebook in the srcdoc of an iframe.
test("--accept takes a wrapper that shows the text of a script in an attribute", inTmp((t) => {
  repoWith(t, notebook(OLD));
  const w = wrapper(cell("a", `<iframe srcdoc="<script id=&quot;main&quot;>x${CLOSE}"></iframe>`));
  assert.equal(accept(t, notebook(w)), 0);
  assert.equal(readA(t), notebook(w));
}));

test("--accept reads no notebook that its own list does not name", inTmp((t) => {
  repoWith(t, notebook(OLD));
  writeFileSync(join(t, "notebooks/b.html"), notebook(OLD));
  writeFileSync(join(t, "notebooks/b.json"), ARMED);
  mkdirSync(join(t, "drawn/notebooks"), { recursive: true });
  writeFileSync(join(t, "drawn/notebooks/b.html"), notebook(NEW));
  assert.equal(accept(t, notebook(NEW), "notebooks/a.html\nnotebooks/b.html\nmodules/x.js\n"), 0);
  assert.equal(readA(t, "html"), notebook(NEW));
  assert.equal(readFileSync(join(t, "notebooks/b.html"), "utf8"), notebook(OLD));
  assert.equal(list(t), "notebooks/a.html\n");
}));

const refusals = {
  "a notebook the drawing job refused": [notebook(NEW), "modules/x.js\n"],
  "a notebook with no file": [null],
  "no list, as when the drawing job died": [notebook(NEW), null],
  "a page with no wrapper": [notebook(null)],
  "a block in the wrapper": [notebook(wrapper(cell("a", "new") + `<script id="@t/b" data-mime="application/javascript">x${CLOSE}`))],
  "a script with no id in the wrapper": [notebook(wrapper(cell("a", "new") + `<SCRIPT>x</SCRIPT>`))],
  "a wrapper that ends early": [notebook(wrapper(cell("a", "new") + "</div><p>outside</p>"))],
  "a wrapper that ends early once its failed cells are cut": [notebook(wrapper(cell("a", "new") + `<p title='<div class="observablehq--error">'>x</p><div></div>`))],
  "a comment that takes in the blocks after it": [notebook(wrapper(cell("a", "new") + "<!-- "))],
  "a description for the page": [notebook(wrapper(cell("a", "new") + `<meta name="description" content="theirs">`))],
  "a wrapper that draws less": [notebook(wrapper("<p>hint</p>"))],
};
for (const [what, [drawn, listed]] of Object.entries(refusals)) test(`--accept refuses ${what}: file unchanged, line gone from the list, exit 1`, inTmp((t) => {
  repoWith(t, notebook(OLD));
  writeFileSync(join(t, "list.txt"), "notebooks/a.html\nmodules/y.js\n");
  assert.equal(accept(t, drawn, listed), 1);
  assert.equal(readA(t), notebook(OLD));
  assert.equal(list(t), "modules/y.js\n");
}));

test("--accept refuses a link in place of the drawn file", inTmp((t) => {
  repoWith(t, notebook(OLD));
  writeFileSync(join(t, "elsewhere.html"), notebook(NEW));
  mkdirSync(join(t, "drawn/notebooks"), { recursive: true });
  symlinkSync(join(t, "elsewhere.html"), join(t, "drawn/notebooks/a.html"));
  assert.equal(accept(t, null), 1);
  assert.equal(readA(t), notebook(OLD));
}));
