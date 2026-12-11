// Command behaviour: output, stream and exit code. node --test cli/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const NB = new URL("../notebooks/@tomlarkworthy_exporter-3.html", import.meta.url).pathname;
// LOPE_RUNTIME=bun runs every test against the Bun adapter (npm run test:bun)
const RUN = process.env.LOPE_RUNTIME === "bun"
  ? ["bun", new URL("./bin/lope.mjs", import.meta.url).pathname]
  : [process.execPath, new URL("./adapters/node.mjs", import.meta.url).pathname];
const lope = (...a) => spawnSync(RUN[0], [...RUN.slice(1), ...a], { encoding: "utf8", maxBuffer: 1 << 28 });

test("no command: usage on stderr, exit 2", () => {
  const r = lope();
  assert.equal(r.status, 2);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /usage: lope <command>/);
});
test("help and --help: usage on stdout, exit 0", () => {
  for (const a of [["help"], ["--help"]]) {
    const r = lope(...a);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /unbundle <nb.html>/);
  }
});
test("help <command> and <command> --help agree", () => {
  assert.equal(lope("help", "cat").stdout, lope("cat", "--help").stdout);
});
test("version", () => assert.match(lope("--version").stdout, /^\d+\.\d+\.\d+\n$/));
test("unknown command: exit 2", () => {
  const r = lope("bogus");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /no command bogus/);
});
test("missing argument: that command's usage, exit 2", () => {
  for (const c of ["ls", "cat", "unbundle", "bundle"]) {
    const r = lope(c);
    assert.equal(r.status, 2, c);
    assert.match(r.stderr, new RegExp(`usage: lope ${c} `));
  }
});
test("unreadable notebook: exit 1, message names it", () => {
  const r = lope("ls", "no-such.html");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /cannot read no-such.html/);
});
test("ls notebook --json lists the mains and the module with its block", () => {
  const r = lope("ls", NB, "--json");
  assert.equal(r.status, 0);
  const info = JSON.parse(r.stdout);
  assert.ok(info.mains.includes("@tomlarkworthy/exporter-3"));
  assert.ok(info.modules.some((m) => m.id === "@tomlarkworthy/exporter-3" && m.boots));
});
test("ls module names the cells added for the CLI", () => {
  const r = lope("ls", `${NB}:@tomlarkworthy/exporter-3`, "--json");
  const names = JSON.parse(r.stdout).cells.map((c) => c.name);
  for (const n of ["bundle", "book", "lopemodule", "streamingModuleOrder"]) assert.ok(names.includes(n), n);
});
test("cat module prints the block text; cat #cell prints one function", () => {
  const mod = lope("cat", `${NB}:@tomlarkworthy/exporter-3`).stdout;
  const cell = lope("cat", `${NB}:@tomlarkworthy/exporter-3#bundle`).stdout;
  assert.match(cell, /^function _bundle\(/);
  assert.ok(mod.includes(cell.trim()));
});
test("cat block by bare id, and by quoted id", () => {
  const a = lope("cat", `${NB}:bootconf.json`), b = lope("cat", `${NB}:'bootconf.json'`);
  assert.equal(a.status, 0);
  assert.equal(a.stdout, b.stdout);
  assert.ok(Array.isArray(JSON.parse(a.stdout).mains));
});
test("cat of a large module reaches a pipe whole", () => {
  const r = lope("cat", `${NB}:@tomlarkworthy/bootloader`);
  assert.equal(r.status, 0);
  assert.ok(r.stdout.length > 300000, String(r.stdout.length));
  assert.ok(r.stdout.trimEnd().endsWith("}"));
});
test("cat -o writes the file and prints nothing to stdout", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-cat-"));
  try {
    const r = lope("cat", `${NB}:@tomlarkworthy/exporter-3#book`, "-o", `${t}/book.js`);
    assert.equal(r.stdout, "");
    assert.match(readFileSync(`${t}/book.js`, "utf8"), /^function _book\(/);
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("unbundle then bundle reproduces the notebook's blocks; messages go to stderr", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-rt-"));
  try {
    const u = lope("unbundle", NB, `${t}/d`);
    assert.equal(u.status, 0);
    assert.equal(u.stdout, "");
    assert.match(u.stderr, /files$/m);
    const b = lope("bundle", `${t}/d/`, "-o", `${t}/out.html`);
    assert.equal(b.status, 0);
    const again = lope("cat", `${t}/out.html:@tomlarkworthy/exporter-3`).stdout;
    assert.equal(again, lope("cat", `${NB}:@tomlarkworthy/exporter-3`).stdout);
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("unbundle refuses a directory that already has files", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-ne-"));
  try {
    assert.equal(lope("unbundle", NB, `${t}/d`).status, 0);
    const r = lope("unbundle", NB, `${t}/d`);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /is not empty/);
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("a text file block stays a file of its module, with its mime", () => {
  const QS = new URL("../notebooks/quick_start.html", import.meta.url).pathname;
  const t = mkdtempSync(join(tmpdir(), "lope-md-"));
  try {
    lope("unbundle", QS, `${t}/d`);
    assert.equal(lope("bundle", `${t}/d`, "-o", `${t}/o.html`).status, 0);
    const wiki = (nb) => JSON.parse(lope("ls", nb, "--json").stdout).modules.find((m) => m.id === "@tomlarkworthy/markdown-wiki").files.map((f) => `${f.name} ${f.mime}`).sort();
    assert.deepEqual(wiki(`${t}/o.html`), wiki(QS));
    const md = (nb) => lope("cat", `${nb}:@tomlarkworthy/markdown-wiki/bulk-exporting-lopebooks.md`).stdout;
    assert.equal(md(`${t}/o.html`), md(QS));
    assert.ok(md(QS).startsWith("\n# Bulk"), "cat prints a text file's exact bytes");
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("a file added under files/<module>/ is bundled, with a mime from its extension", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-add-"));
  try {
    lope("unbundle", NB, `${t}/d`);
    mkdirSync(`${t}/d/files/@tomlarkworthy/exporter-3`, { recursive: true });
    writeFileSync(`${t}/d/files/@tomlarkworthy/exporter-3/new.txt`, "hello", { flag: "w" });
    assert.equal(lope("bundle", `${t}/d`, "-o", `${t}/o.html`).status, 0);
    assert.equal(lope("cat", `${t}/o.html:@tomlarkworthy/exporter-3/new.txt`).stdout, "hello");
    const f = JSON.parse(lope("ls", `${t}/o.html`, "--json").stdout).modules.find((m) => m.id === "@tomlarkworthy/exporter-3").files.find((f) => f.name === "new.txt");
    assert.equal(f.mime, "text/plain");
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("a .css file of a module stays a file through two round trips", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-css-"));
  try {
    lope("unbundle", NB, `${t}/d`);
    mkdirSync(`${t}/d/files/@tomlarkworthy/exporter-3`, { recursive: true });
    writeFileSync(`${t}/d/files/@tomlarkworthy/exporter-3/x.css`, "body{color:red}\n");
    lope("bundle", `${t}/d`, "-o", `${t}/1.html`);
    lope("unbundle", `${t}/1.html`, `${t}/e`);
    assert.equal(readFileSync(`${t}/e/files/@tomlarkworthy/exporter-3/x.css`, "utf8"), "body{color:red}\n");
    assert.ok(!JSON.parse(readFileSync(`${t}/e/lopecode.json`, "utf8")).style.includes("@tomlarkworthy/exporter-3/x.css"));
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("bundle refuses a main whose module file was deleted", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-main-"));
  try {
    lope("unbundle", NB, `${t}/d`);
    rmSync(`${t}/d/modules/@tomlarkworthy/exporter-3.js`);
    const r = lope("bundle", `${t}/d`, "-o", `${t}/o.html`);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /mains has @tomlarkworthy\/exporter-3/);
  } finally { rmSync(t, { recursive: true, force: true }); }
});
// a copy of the exporter-3 notebook with extra blocks put in before bootconf.json
const withBlocks = (t, extra) => {
  const html = readFileSync(NB, "utf8"), at = html.indexOf('<script id="bootconf.json"');
  writeFileSync(`${t}/in.html`, html.slice(0, at) + extra + html.slice(at));
  return `${t}/in.html`;
};
const block = (id, mime, body, enc) => `<script id="${id}"\n  type="text/plain"\n${enc ? `  data-encoding="${enc}"\n` : ""}  data-mime="${mime}"\n>\n${body}\n</scr` + `ipt>\n`;
test("unbundle refuses block ids that would write outside the directory", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-trav-"));
  try {
    const nb = withBlocks(t, block("@tomlarkworthy/exporter-3/..%2F..%2F..%2Fpwned.txt", "text/plain", "aGk=", "base64") + block("@x/../../pwnedmod", "application/javascript", "export default 1"));
    const r = lope("unbundle", nb, `${t}/a/b/out`);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /would write outside/);
    assert.equal(spawnSync("find", [t, "-name", "pwned*"], { encoding: "utf8" }).stdout, "");
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("a text .css or .js block under a module's id stays that module's file", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-own-"));
  try {
    const nb = withBlocks(t, block("@tomlarkworthy/exporter-3/extra.css", "text/css", "body{color:red}") + block("@tomlarkworthy/exporter-3/extra.js", "application/javascript", "export const x = 1;"));
    assert.equal(lope("unbundle", nb, `${t}/d`).status, 0);
    const json = JSON.parse(readFileSync(`${t}/d/lopecode.json`, "utf8"));
    assert.ok(!json.style.includes("@tomlarkworthy/exporter-3/extra.css"));
    assert.equal(readFileSync(`${t}/d/files/@tomlarkworthy/exporter-3/extra.css`, "utf8"), "\nbody{color:red}\n");
    assert.equal(readFileSync(`${t}/d/files/@tomlarkworthy/exporter-3/extra.js`, "utf8"), "\nexport const x = 1;\n");
    const r = spawnSync(process.execPath, [new URL("./roundtrip.mjs", import.meta.url).pathname, nb], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stdout);
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("clear errors: not a notebook, #cell of a non-module, a path with no .html", () => {
  assert.match(lope("unbundle", new URL("./README.md", import.meta.url).pathname, "/nonexistent-dir-x").stderr, /not a lopecode notebook/);
  const c = lope("cat", `${NB}:bootconf.json#x`);
  assert.equal(c.status, 1);
  assert.match(c.stderr, /only a module has cells/);
  const u = lope("unbundle", "some.htm.bak");
  assert.equal(u.status, 2);
  assert.match(u.stderr, /does not end in .html/);
});
test("head content that lopebook does not write survives, wherever it sat", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-head-"));
  try {
    const html = readFileSync(NB, "utf8").replace("<head>\n", '<head>\n  <link rel="stylesheet" href="https://example.com/x.css">\n  <style>.x{}</style>\n');
    writeFileSync(`${t}/in.html`, html);
    lope("unbundle", `${t}/in.html`, `${t}/d`);
    lope("bundle", `${t}/d`, "-o", `${t}/o.html`);
    const out = readFileSync(`${t}/o.html`, "utf8"), head = out.slice(out.indexOf("<head>"), out.indexOf("</head>"));
    assert.ok(head.includes('<link rel="stylesheet" href="https://example.com/x.css">'));
    assert.ok(head.includes("<style>.x{}</style>"));
    assert.equal((head.match(/<title>/g) ?? []).length, 1);
  } finally { rmSync(t, { recursive: true, force: true }); }
});
test("lope version is package.json's version", () => {
  const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
  assert.equal(lope("version").stdout.trim(), pkg.version);
});

// Bun 1.4 ran process.stdout.write("", cb)'s callback before a pipe drained, so exiting there cut
// `lope cat … | slow-reader` off at 65536 bytes (2026-12-11). The reader sleeps so the pipe fills.
test("large output through a slow pipe arrives whole", () => {
  const addr = `${NB}:@tomlarkworthy/exporter-3`;
  const node = spawnSync(process.execPath, [new URL("./adapters/node.mjs", import.meta.url).pathname, "cat", addr], { encoding: "utf8", maxBuffer: 1 << 28 });
  const whole = Buffer.byteLength(node.stdout);
  assert.ok(whole > 1 << 17, `module is ${whole} bytes, too small to fill a pipe`);
  const q = (s) => `'${s.replaceAll("'", "'\\''")}'`;
  const r = spawnSync("sh", ["-c", `${RUN.map(q).join(" ")} cat ${q(addr)} | (sleep 1; wc -c)`], { encoding: "utf8" });
  assert.equal(Number(r.stdout.trim()), whole);
});
