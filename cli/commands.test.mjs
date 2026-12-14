// Command behaviour: output, stream and exit code. node --test cli/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

// --spec is lope-reader.ts --compute-imports's output; on 2026-12-11 all 260 notebooks of lopecode and
// lopebooks matched it byte for byte. These pin the parts that matter to its readers.
test("ls --spec: the notebook spec, with md5 hashes and the import graph", async () => {
  const { createHash } = await import("node:crypto");
  const r = lope("ls", NB, "--spec");
  assert.equal(r.status, 0, r.stderr);
  const s = JSON.parse(r.stdout);
  assert.deepEqual(Object.keys(s), ["notebook", "title", "bootconf", "files", "modules"]);
  assert.equal(s.notebook, "@tomlarkworthy_exporter-3");
  assert.equal(s.title, "@tomlarkworthy/exporter-3"); // the page opens with a comment that mentions <script id>
  const e3 = s.modules["@tomlarkworthy/exporter-3"];
  const src = lope("cat", `${NB}:@tomlarkworthy/exporter-3`).stdout;
  assert.equal(e3.hash, createHash("md5").update(src.trim()).digest("hex"));
  assert.ok(e3.dependsOn.includes("@tomlarkworthy/observablejs-toolchain"));
  for (const [id, m] of Object.entries(s.modules))
    for (const d of m.dependsOn ?? []) if (s.modules[d]) assert.ok(s.modules[d].dependedBy.includes(id), `${d} dependedBy ${id}`);
});
test("ls <dir> --spec: one spec per notebook under it, sorted by path; pages with no module left out", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-spec-"));
  try {
    mkdirSync(join(t, "sub"));
    writeFileSync(join(t, "sub", "b.html"), readFileSync(NB));
    writeFileSync(join(t, "a.html"), readFileSync(NB));
    writeFileSync(join(t, "plain.html"), "<!DOCTYPE html><title>x</title><p>no modules</p>");
    const r = lope("ls", t, "--spec");
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout).map(s => s.notebook), ["a", "b"]);
  } finally { rmSync(t, { recursive: true }); }
});
test("ls --spec with --json: exit 2", () => assert.equal(lope("ls", NB, "--spec", "--json").status, 2));
test("ls --spec on a module address: exit 2, names the notebook", () => {
  const r = lope("ls", `${NB}:@tomlarkworthy/exporter-3`, "--spec");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /takes a notebook or a directory/);
});
test("ls --spec ends on a truncated file; an unreadable one is named on stderr and left out", () => {
  const t = mkdtempSync(join(tmpdir(), "lope-spec-"));
  try {
    // ends inside a closing tag: the first scanner restarted from the top here and never ended
    writeFileSync(join(t, "trunc.html"), '<title>t</title><script id="@a/b" data-mime="application/javascript">x</script');
    const one = spawnSync(RUN[0], [...RUN.slice(1), "ls", join(t, "trunc.html"), "--spec"], { encoding: "utf8", timeout: 15000 });
    assert.equal(one.status, 0, one.stderr);
    assert.deepEqual(Object.keys(JSON.parse(one.stdout).modules), ["@a/b"]);
    writeFileSync(join(t, "locked.html"), readFileSync(NB));
    chmodSync(join(t, "locked.html"), 0);
    const r = spawnSync(RUN[0], [...RUN.slice(1), "ls", t, "--spec"], { encoding: "utf8", timeout: 15000, maxBuffer: 1 << 28 });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout).map(s => s.notebook), ["trunc"]);
    assert.match(r.stderr, /skipped .*locked\.html/);
  } finally { rmSync(t, { recursive: true, force: true }); }
});

// --- a directory of modules: publish, outdated, update, diff. Small notebooks, made here.
const page = (blocks) => `<!DOCTYPE html>\n<html><head><title>t</title></head><body>\n${blocks.join("\n\n")}\n\n<!-- Bootloader -->\n${block("bootconf.json", "application/json", '{"mains":["@a/app"]}')}\n</body></html>\n`;
const mod = (id, { value = "1", imports = [] } = {}) => block(id, "application/javascript", `const _x = function _x(){return(\n${value}\n)};
export default function define(runtime, observer) {
  const main = runtime.module();
  main.variable(observer("x")).define("x", [], _x);
${imports.map((d) => `  main.define("module ${d}", async () => runtime.module((await import("/${d}.js?v=4")).default));\n`).join("")}  return main;
}`).trimEnd();
const file = (id, text) => block(id, "text/plain", Buffer.from(text).toString("base64"), "base64").trimEnd();
const lib = (f) => () => {
  const t = mkdtempSync(join(tmpdir(), "lope-lib-"));
  const nb = (name, ...blocks) => { writeFileSync(`${t}/${name}`, page(blocks)); return `${t}/${name}`; };
  const spec = (id) => JSON.parse(readFileSync(`${t}/lib/${id}.json`, "utf8"));
  const publish = (path, id, ...a) => { const base = existsSync(`${t}/lib/${id}.json`) ? ["--base", spec(id).hash] : [], r = lope("publish", `${path}:${id}`, "--to", `${t}/lib`, ...base, ...a); assert.equal(r.status, 0, r.stderr); };
  const refused = (why, path, id, ...a) => { const before = JSON.stringify(spec(id)), r = lope("publish", `${path}:${id}`, "--to", `${t}/lib`, ...a); assert.equal(r.status, 1, r.stderr); assert.match(r.stderr, why); assert.equal(JSON.stringify(spec(id)), before); };
  const state = (path, ...a) => Object.fromEntries(JSON.parse(lope("outdated", path, "--from", `${t}/lib`, "--json", ...a).stdout).map((r) => [r.id, r.state]));
  try { f({ t, nb, publish, refused, state, lib: `${t}/lib`, spec }); } finally { rmSync(t, { recursive: true, force: true }); }
};
test("outdated tells an old copy from a changed one; update takes the new version and only that block", lib(({ nb, publish, state, lib, spec }) => {
  const old = nb("old.html", mod("@a/app", { value: '"app"', imports: ["@a/m"] }), mod("@a/m"));
  publish(old, "@a/m");
  publish(nb("new.html", mod("@a/m", { value: "2" })), "@a/m");
  assert.equal(spec("@a/m").versions.length, 1);
  const changed = nb("changed.html", mod("@a/m", { value: "3" }));
  assert.deepEqual(state(old), { "@a/m": "old" });
  assert.deepEqual(state(changed), { "@a/m": "changed" });
  assert.equal(lope("outdated", old, "--from", lib).status, 3);
  const before = readFileSync(old, "utf8");
  assert.equal(lope("update", old, "--from", lib, "--dry-run").status, 0);
  assert.equal(readFileSync(old, "utf8"), before);
  assert.equal(lope("update", old, "--from", lib).status, 0);
  const after = readFileSync(old, "utf8"), without = (h) => h.replace(/<script id="@a\/m"[\s\S]*?<\/script>/, "");
  assert.notEqual(after, before);
  assert.equal(without(after), without(before));
  assert.deepEqual(state(old), { "@a/m": "current" });
  assert.equal(lope("outdated", old, "--from", lib).status, 0);
  // a changed copy is kept until it is named
  const kept = readFileSync(changed, "utf8"), r = lope("update", changed, "--from", lib);
  assert.match(r.stdout, /left @a\/m: changed/);
  assert.equal(readFileSync(changed, "utf8"), kept);
  lope("update", changed, "@a/m", "--from", lib);
  assert.deepEqual(state(changed), { "@a/m": "current" });
}));
test("publish refuses an earlier version; --revert makes it the latest again", lib(({ nb, publish, refused, state, lib, spec }) => {
  const one = nb("1.html", mod("@a/m")), two = nb("2.html", mod("@a/m", { value: "2" }));
  publish(one, "@a/m");
  publish(two, "@a/m");
  const was = spec("@a/m");
  refused(/its code .* is an earlier version/, one, "@a/m", "--base", was.hash);
  assert.equal(lope("publish", `${one}:@a/m`, "--to", lib, "--revert").status, 0);
  assert.deepEqual([spec("@a/m").hash, spec("@a/m").versions], [was.versions[0], [was.hash]]);
  assert.deepEqual([state(one), state(two)], [{ "@a/m": "current" }, { "@a/m": "old" }]);
}));
test("two people change the same version: the second is told, and loses nothing for either", lib(({ nb, publish, refused, spec }) => {
  publish(nb("base.html", mod("@a/m")), "@a/m");
  const base = spec("@a/m").hash, bob = nb("bob.html", mod("@a/m", { value: '"bob"' }));
  publish(nb("alice.html", mod("@a/m", { value: '"alice"' })), "@a/m");
  refused(/Give --base/, bob, "@a/m");
  refused(/changed 1 times since/, bob, "@a/m", "--base", base);
  refused(/is no version/, bob, "@a/m", "--base", "0123456789ab");
  refused(/is no version/, bob, "@a/m", "--base", spec("@a/m").hash.slice(0, 3));
  publish(nb("both.html", mod("@a/m", { value: '"alice and bob"' })), "@a/m");
  assert.equal(spec("@a/m").versions.length, 2);
}));
test("publish refuses an earlier file and a file left out", lib(({ nb, publish, refused, lib, spec }) => {
  const one = nb("1.html", file("@a/m/f.txt", "one"), mod("@a/m")), two = nb("2.html", file("@a/m/f.txt", "two"), mod("@a/m"));
  publish(one, "@a/m"); publish(two, "@a/m");
  const hash = spec("@a/m").hash;
  refused(/f\.txt .* is an earlier version/, one, "@a/m", "--base", hash);
  refused(/f\.txt .* is an earlier version/, nb("3.html", file("@a/m/f.txt", "one"), mod("@a/m", { value: "3" })), "@a/m", "--base", hash);
  // the command that the refusal names keeps the new code
  const mine = nb("5.html", file("@a/m/f.txt", "one"), mod("@a/m", { value: "5" })), r = lope("publish", `${mine}:@a/m`, "--to", lib, "--base", hash);
  const cmd = /lope (update .*? --files)/.exec(r.stderr)[1].split(" ");
  assert.equal(lope(...cmd).status, 0);
  assert.equal(lope("cat", `${mine}:@a/m/f.txt`).stdout, "two"); assert.match(lope("cat", `${mine}:@a/m#x`).stdout, /5/);
  assert.equal(lope("update", mine, "--files", "--from", lib).status, 2);
  const without = nb("4.html", mod("@a/m", { value: "4" }));
  refused(/lacks files of @a\/m: f\.txt/, without, "@a/m", "--base", hash);
  publish(one, "@a/m", "--revert");
  assert.equal(readFileSync(`${lib}/@a/m/f.txt`, "utf8"), "one");
  assert.ok(!spec("@a/m").files["f.txt"].was.includes(spec("@a/m").files["f.txt"].hash));
  publish(without, "@a/m", "--drop", "f.txt");
  assert.equal(spec("@a/m").files, undefined);
  assert.match(lope("publish", `${mine}:@a/m`, "--to", lib, "--base", spec("@a/m").hash).stderr, /now also has f\.txt/);
}));
test("publish leaves a .js alone that no .json describes", lib(({ t, nb }) => {
  mkdirSync(`${t}/lib/@a`, { recursive: true }); writeFileSync(`${t}/lib/@a/m.js`, "mine");
  assert.equal(lope("publish", `${nb("1.html", mod("@a/m"))}:@a/m`, "--to", `${t}/lib`).status, 1);
  assert.equal(readFileSync(`${t}/lib/@a/m.js`, "utf8"), "mine");
}));
test("a draft is not listed, and is replaced only when it is named", lib(({ t, nb, publish, state, lib }) => {
  const one = nb("1.html", mod("@a/m"), mod("@a/n"));
  publish(one, "@a/m"); publish(one, "@a/n");
  const two = nb("2.html", mod("@a/m", { value: "2" }), mod("@a/n", { value: "2" }));
  publish(two, "@a/m"); publish(two, "@a/n");
  writeFileSync(`${t}/1.json`, JSON.stringify({ draft: ["@a/m"] }));
  assert.doesNotMatch(lope("outdated", one, "--from", lib).stdout, /@a\/m/);
  assert.match(lope("update", one, "--from", lib).stdout, /left @a\/m: draft/);
  assert.deepEqual(state(one), { "@a/m": "draft", "@a/n": "current" });
  assert.equal(lope("outdated", one, "--from", lib).status, 0);
  lope("update", one, "@a/m", "--from", lib);
  assert.deepEqual(state(one), { "@a/m": "current", "@a/n": "current" });
}));
test("an update with one module refused writes nothing; an import in a string is none", lib(({ nb, publish, state, lib }) => {
  const one = nb("1.html", mod("@a/m"), mod("@a/n"));
  publish(one, "@a/m"); publish(one, "@a/n");
  publish(nb("2.html", mod("@a/m", { value: "`\n  main.define(\"module @a/none\", async () => runtime.module((await import(\"/@a/none.js?v=4\")).default));\n`" })), "@a/m");
  publish(nb("3.html", mod("@a/n", { imports: ["@a/none"] })), "@a/n");
  const before = readFileSync(one, "utf8"), r = lope("update", one, "--from", lib);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /refused @a\/n: it imports @a\/none/); assert.doesNotMatch(r.stderr, /refused @a\/m/);
  assert.equal(readFileSync(one, "utf8"), before);
  assert.equal(lope("update", one, "@a/m", "--from", lib).status, 0);
  assert.deepEqual(state(one), { "@a/m": "current", "@a/n": "old" });
}));
test("files: an old one is replaced, a missing one goes in before its module, state is kept", lib(({ t, nb, publish, state, lib, spec }) => {
  const old = nb("old.html", file("@a/m/a%40b.txt", "one"), file("@a/m/saved.json", "mine"), mod("@a/m"));
  publish(old, "@a/m");
  assert.equal(readFileSync(`${lib}/@a/m/a@b.txt`, "utf8"), "one");
  const s = spec("@a/m");
  writeFileSync(`${lib}/@a/m.json`, JSON.stringify({ ...s, state: ["saved.json"] }));
  publish(nb("new.html", file("@a/m/a%40b.txt", "two"), file("@a/m/saved.json", "theirs"), file("@a/m/c.txt", "new"), mod("@a/m")), "@a/m");
  assert.equal(readFileSync(`${lib}/@a/m/saved.json`, "utf8"), "mine");
  assert.deepEqual(spec("@a/m").state, ["saved.json"]);
  assert.equal(spec("@a/m").files["a@b.txt"].was.length, 1);
  const own = nb("own.html", file("@a/m/a%40b.txt", "one"), file("@a/m/saved.json", "my settings"), mod("@a/m"));
  assert.deepEqual(state(own), { "@a/m": "old" });
  lope("update", own, "--from", lib);
  const cat = (n) => lope("cat", `${own}:@a/m/${n}`).stdout, html = readFileSync(own, "utf8");
  assert.deepEqual([cat("a@b.txt"), cat("saved.json"), cat("c.txt")], ["two", "my settings", "new"]);
  assert.ok(html.indexOf('"@a/m/c.txt"') < html.indexOf('"@a/m"'));
  assert.deepEqual(state(nb("edited.html", file("@a/m/a%40b.txt", "edited"), file("@a/m/c.txt", "new"), file("@a/m/saved.json", "x"), mod("@a/m"))), { "@a/m": "changed" });
  // the directory reads like a notebook
  assert.equal(lope("cat", `${lib}:@a/m/a@b.txt`).stdout, "two");
  assert.match(lope("cat", `${lib}:@a/m#x`).stdout, /1/);
}));
test("update brings the imports a notebook lacks, and refuses one that nobody has", lib(({ nb, publish, state, lib }) => {
  const v1 = nb("v1.html", mod("@a/m")), v2 = nb("v2.html", mod("@a/m", { value: "2", imports: ["@a/dep"] }), mod("@a/dep", { imports: ["@a/deep"] }), mod("@a/deep"));
  publish(v1, "@a/m"); publish(v2, "@a/m");
  const before = readFileSync(v1, "utf8"), no = lope("update", v1, "--from", lib);
  assert.equal(no.status, 1);
  assert.match(no.stderr, /refused @a\/m: it imports @a\/dep/);
  assert.equal(readFileSync(v1, "utf8"), before);
  publish(v2, "@a/dep"); publish(v2, "@a/deep");
  assert.equal(lope("update", v1, "--from", lib).status, 0);
  assert.deepEqual(state(v1), { "@a/m": "current", "@a/dep": "current", "@a/deep": "current" });
}));
test("from a notebook, which keeps no versions: differs, and update needs the name", lib(({ nb }) => {
  const a = nb("a.html", mod("@a/m")), b = nb("b.html", mod("@a/m", { value: "2" }));
  assert.match(lope("outdated", a, "--from", b).stdout, /differs +@a\/m/);
  assert.match(lope("update", a, "--from", b).stdout, /0 updated/);
  assert.match(lope("update", a, "@a/m", "--from", b).stdout, /1 updated/);
  assert.equal(lope("diff", `${a}:@a/m`, b).stdout, "nothing differs\n");
}));
test("diff names the cells and imports that differ", lib(({ nb }) => {
  const r = JSON.parse(lope("diff", `${nb("a.html", mod("@a/m"))}:@a/m`, nb("b.html", mod("@a/m", { value: "2" })), "--json").stdout);
  assert.deepEqual(r, { removed: [], added: [], changed: ["x"], importsRemoved: [], importsAdded: [], files: [] });
  const two = (n, f) => `${block("@a/m", "application/javascript", `const long = "${"x".repeat(70)}";
export default function define(runtime, observer) {
  const main = runtime.module();
  main.variable(observer()).define(["md"], function(md){return( md\`${"same start ".repeat(8)}${n}\` )});
  main.variable(observer()).define(["md"], function(md){return( md\`${"same start ".repeat(8)}end\` )});
  return main;
}`).trimEnd()}\n${file("@a/m/f.txt", f)}`;
  const u = lope("diff", `${nb("c.html", two("1", "one"))}:@a/m`, nb("d.html", two("2", "two"))).stdout;
  assert.match(u, /changed \(1\): \(unnamed\)/); assert.match(u, /files \(1\): f\.txt/);
}));
test("outdated, update, publish, diff: a missing argument is exit 2", () => {
  for (const a of [["outdated", NB], ["update", NB], ["publish", `${NB}:@tomlarkworthy/exporter-3`], ["diff", NB]]) assert.equal(lope(...a).status, 2, a.join(" "));
});
