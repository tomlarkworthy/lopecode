// `lope test` on a fixture notebook: the exporter-3 notebook with two small modules, of which only these boot.
// Runs bin/lope.mjs with Bun, whatever runs this file. node --test cli/test-command.test.mjs
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CAPABILITIES } from "./headless/capabilities.js";

const BIN = new URL("./bin/lope.mjs", import.meta.url).pathname;
const T = mkdtempSync(join(tmpdir(), "lope-tc-"));
after(() => rmSync(T, { recursive: true, force: true }));

const module = (cells, imports = "") => `${cells.map(([n, , f], i) => `const _${i} = ${f};`).join("\n")}
export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => { main.variable(observer(name)).define(name, deps, fn).pid = pid; };
${cells.map(([n, d], i) => `  $def("_${i}", ${JSON.stringify(n)}, ${JSON.stringify(d)}, _${i});`).join("\n")}
${imports}  return main;
}`;

const BASIC = module([
  ["test_passes", [], "function(){return 'ok';}"],
  ["test_skips", [], "function(){return 'skipped: no reason to run';}"],
  ["test_throws", [], "function(){throw new Error('boom');}"],
  ["test_hangs", [], "function(){return new Promise(() => {});}"],
  ["ready", [], "async function*(){yield false; await new Promise((r) => setTimeout(r, 300)); yield true;}"],
  ["slow", [], "async function(){await new Promise((r) => setTimeout(r, 1500)); return 1;}"],
  ["test_latest", ["ready"], "function(ready){if (!ready) throw new Error('not ready'); return 'ok';}"],
  ["test_latest_holds_the_run_open", ["slow"], "function(slow){return slow;}"],
  ["viewof go", [], "function(){const b = document.createElement('input'); b.value = 'no'; return b;}"],
  ["go", ["Generators", "viewof go"], "(G, _) => G.input(_)"],
  ["test_gated", ["go", "invalidation"], "function(go, invalidation){return go === 'yes' ? 'ok' : invalidation;}"],
  ["test_hash", ["location"], "function(location){if (!location.hash.includes('arm')) throw new Error('hash ' + location.hash); return 'ok';}"],
]);

// one cell for each capability, named for it: it passes with the capability and not without it
const CAP = {
  "inline-module-shim": "function(){return new Promise((res) => {const s = document.createElement('script'); s.type = 'module-shim'; s.textContent = 'window.__inline = 7'; s.onload = () => res('ran ' + window.__inline); document.head.appendChild(s);});}",
  "script-innerhtml-is-text": "function(){const s = document.createElement('script'); s.innerHTML = 'Cell<number>'; if (s.textContent !== 'Cell<number>') throw new Error(s.textContent); return 'ok';}",
  "frames": "async function(){const at = []; await new Promise((res) => {requestAnimationFrame((t) => {at.push(t); for (const e = performance.now() + 5; performance.now() < e;);}); requestAnimationFrame((t) => {at.push(t); res();});}); if (at[0] !== at[1]) throw new Error('two frames: ' + at); return 'ok';}",
  "symbol-keys-on-form-proxies": "function(){if (Object.hasOwn(document.createElement('form'), Symbol('x'))) throw new Error('has it'); return 'ok';}",
  "worker": "function(){return new Promise((res, rej) => {const w = new Worker(URL.createObjectURL(new Blob(['self.onmessage = (e) => self.postMessage(e.data + 1)'], {type: 'text/javascript'}))); w.onerror = rej; w.onmessage = (e) => {w.terminate(); e.data === 2 ? res('ok') : rej(new Error(String(e.data)));}; w.postMessage(1);});}",
  "realm-structured-clone": "function(){const c = structuredClone({m: new Map([[1, [2]]])}); if (!(c.m instanceof Map && c.m.get(1) instanceof Array)) throw new Error('not of this realm'); return 'ok';}",
  "realm-messages": "function(){return new Promise((res, rej) => {const {port1, port2} = new MessageChannel(); port1.onmessage = (e) => {port1.close(); e.data instanceof Map ? res('ok') : rej(new Error('not of this realm'));}; port2.postMessage(new Map([[1, 2]]));});}",
  "mutation-observers-past-gc": "async function(){const d = document.createElement('div'); let n = 0; const mo = new MutationObserver((r) => {n += r.length;}); mo.observe(d, {childList: true}); await new Promise((r) => setTimeout(r, 300)); d.appendChild(document.createElement('p')); await new Promise((r) => setTimeout(r, 50)); mo.disconnect(); if (n !== 1) throw new Error(n + ' records'); return 'ok';}",
  "base-uri-without-a-search": "function(){const at = (w) => {if (document.baseURI !== w || document.body.baseURI !== w) throw new Error(document.baseURI + ' and ' + document.body.baseURI + ', not ' + w);}; at(location.href); const b = document.createElement('base'); b.href = 'https://example.com/a/'; document.head.appendChild(b); at('https://example.com/a/'); b.remove(); at(location.href); const d = document.createElement('div'); d.innerHTML = '<base href=\"https://example.com/b/\">'; document.body.appendChild(d); at('https://example.com/b/'); d.remove(); at(location.href); let n = 0; const q = document.querySelector; document.querySelector = function(s){n++; return q.call(this, s);}; try {document.body.baseURI;} finally {delete document.querySelector;} if (n) throw new Error('searched the document'); const kept = () => document.body[Object.getOwnPropertySymbols(document.body).find((y) => String(y) === 'Symbol(affectsCache)')].length; const k = kept(); document.baseURI; if (kept() !== k) throw new Error('document.baseURI searched the document'); return 'ok';}",
};
const capTest = (name) => `test_${name.replaceAll("-", "_")}`;
const CAPS = module([...Object.entries(CAP).map(([n, f]) => [capTest(n), [], f]),
  ["test_host_objects", [], "async function(){const b = structuredClone({b: new Blob(['hi'])}).b; if (await b.text() !== 'hi') throw new Error('blob'); const c = new MessageChannel(), d = new MessageChannel(); const e = await new Promise((res) => {c.port1.onmessage = res; c.port2.postMessage({port: d.port2}, [d.port2]);}); c.port1.close(); if (typeof e.data.port.postMessage !== 'function') throw new Error('port'); e.data.port.close(); return 'ok';}"]]);

const block = (id, body) => `<script id="${id}"\n  type="text/plain"\n  data-mime="application/javascript"\n>\n${body}\n</scr` + "ipt>\n";
const NB = join(T, "nb.html");
{
  const html = readFileSync(new URL("../notebooks/@tomlarkworthy_exporter-3.html", import.meta.url), "utf8");
  const at = html.indexOf('<script id="bootconf.json"');
  writeFileSync(NB, html.slice(0, at) + block("@t/basic", BASIC) + block("@t/caps", CAPS) + html.slice(at));
}
const lope = (...a) => spawnSync("bun", [BIN, "test", ...a], { encoding: "utf8", cwd: T, timeout: 120000 });
const run = (addr, ...a) => {
  const r = lope(addr, "--json", ...a);
  assert.ok(r.stdout, `exit ${r.status}: ${r.stderr}`);
  const report = JSON.parse(r.stdout);
  return { status: r.status, report, state: Object.fromEntries(report.results.tests.map((t) => [t.name, t.extra.lopecodeState])) };
};
const basic = (...a) => run(`${NB}:@t/basic`, "--boot", "@t/basic", "--timeout", "2500", ...a);

test("pass, skip, fail, timeout; the latest outcome counts; exit 3", () => {
  const { status, state } = basic();
  assert.equal(status, 3);
  assert.deepEqual(state, { test_gated: "timeout", test_hangs: "timeout", test_hash: "failed", test_latest: "passed", test_latest_holds_the_run_open: "passed", test_passes: "passed", test_skips: "skipped", test_throws: "failed" });
});
test("text output: one line per test that did not pass, then the host and the counts", () => {
  const r = lope(`${NB}:@t/basic`, "--boot", "@t/basic", "--filter", "s", "--timeout", "2500", "--without", "worker");
  assert.equal(r.status, 3);
  assert.match(r.stdout, /^FAIL @t\/basic#test_throws \(\d+\.\d s\): boom$/m);
  assert.match(r.stdout, /^SKIP @t\/basic#test_skips .*: no reason to run$/m);
  assert.doesNotMatch(r.stdout, /test_passes/);
  assert.match(r.stdout, /^lope \d+\.\d+\.\d+, bun \S+, happy-dom \S+; host capabilities: .*frames.*; removed: worker$/m);
  assert.match(r.stdout, /\d+ passed, \d+ failed, \d+ timed out, 1 skipped\n$/);
});
test("a cell address runs that cell; exit 0 when nothing failed", () => {
  const { status, state } = run(`${NB}:@t/basic#test_passes`, "--boot", "@t/basic");
  assert.equal(status, 0);
  assert.deepEqual(state, { test_passes: "passed" });
});
test("--hash sets location.hash", () => {
  assert.equal(basic("--filter", "test_hash", "--hash", "#view=x&arm").state.test_hash, "passed");
});
test("--setup is awaited before the tests, with the runtime and the page; if it throws, no test runs", () => {
  writeFileSync(join(T, "setup.mjs"), `export default async function (runtime, page) {
    await new Promise((r) => setTimeout(r, 50));
    const el = [...runtime._variables].find((v) => v._name === "viewof go")._value;
    el.value = "yes";
    el.dispatchEvent(new page.Event("input", { bubbles: true }));
  }`);
  assert.equal(basic("--filter", "test_gated", "--setup", "setup.mjs").state.test_gated, "passed");
  writeFileSync(join(T, "bad.mjs"), "export default () => { throw new Error('not loaded'); }");
  const r = lope(`${NB}:@t/basic`, "--boot", "@t/basic", "--setup", "bad.mjs");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--setup bad\.mjs: not loaded/);
  assert.equal(r.stdout, "");
});
test("--report then --baseline: a test that stopped passing is named", () => {
  const ok = lope(`${NB}:@t/basic`, "--boot", "@t/basic", "--filter", "test_hash", "--hash", "#arm", "--report", "r.json");
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  const r = lope(`${NB}:@t/basic`, "--boot", "@t/basic", "--filter", "test_hash", "--baseline", "r.json");
  assert.equal(r.status, 3);
  assert.match(r.stdout, /against r\.json: 1 regressed, 0 now skipped/);
  assert.match(r.stdout, /regressed: @t\/basic#test_hash/);
  const j = run(`${NB}:@t/basic`, "--boot", "@t/basic", "--filter", "test_passes", "--baseline", "r.json");
  assert.equal(j.status, 0);
  assert.deepEqual(j.report.results.extra.lopecode.baseline.removed, ["@t/basic#test_hash"]);
});
test("refusals", () => {
  for (const [args, status, err] of [
    [[`${NB}:@t/none`], 1, /has no module @t\/none/],
    [[`${NB}:@t/basic`], 1, /nothing that boots loads it; try --boot @t\/basic/],
    [[NB, "--boot", "@t/basic", "--filter", "zzz"], 1, /no test_\* cell with zzz/],
    [[NB, "--boot", "@t/basic", "--without", "zzz"], 2, /no capability zzz; there are inline-module-shim/],
    [[NB, "--bogus"], 2, /no option --bogus/],
    [[NB, "--timeout", "soon"], 2, /takes milliseconds/],
    [[NB, "--filter"], 2, /--filter needs a value/],
  ]) {
    const r = lope(...args);
    assert.equal(r.status, status, args.join(" ") + r.stderr);
    assert.match(r.stderr, err);
    assert.equal(r.stdout, "");
  }
});
test("under Node: says it needs Bun, exit 1", () => {
  const r = spawnSync(process.execPath, [new URL("./adapters/node.mjs", import.meta.url).pathname, "test", NB], { encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /runs under Bun only/);
});

const caps = (...a) => run(`${NB}:@t/caps`, "--boot", "@t/caps", "--timeout", "3000", "--gc", "20", ...a);
test("with every capability, every capability's cell passes", () => {
  assert.deepEqual(Object.keys(CAP).sort(), CAPABILITIES.map((c) => c.name).sort());
  const { state } = caps();
  for (const n of Object.keys(CAP)) assert.equal(state[capTest(n)], "passed", n);
});
test("a clone or a message keeps a Blob and a port as they are", () => {
  const { state } = run(`${NB}:@t/caps`, "--boot", "@t/caps", "--timeout", "3000", "--filter", "test_host_objects");
  assert.deepEqual(state, { test_host_objects: "passed" });
});
for (const n of Object.keys(CAP)) test(`--without ${n}: its cell does not pass`, () => {
  assert.notEqual(caps("--filter", capTest(n), "--without", n).state[capTest(n)], "passed");
});
