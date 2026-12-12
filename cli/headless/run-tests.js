// The process behind `lope test`: boots one notebook and runs its test_* cells. It is a process of its own
// because core.js replaces Blob, Response, fetch and URL.createObjectURL, which a notebook here needs native.
//   bun run-tests.js <result.json> <config.json text>
// config: { notebook, module?, cell?, filter?, hash?, boot?: [ids], setup?: path, timeout, without: [names], gc, verbose }
// It writes { error, code } or { engine, dom, capabilities, bootMs, setupMs, testsMs, unnamed, results: [{name, module, state, ms, detail?}] }.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadNotebook, followComputed, LopecodeExecution } from "./load-notebook.js";
import { ABSENT, CAPABILITIES } from "./capabilities.js";

const [out, text] = process.argv.slice(2);
const opt = JSON.parse(text);
const finish = (r) => { writeFileSync(out, JSON.stringify(r)); process.exit(0); };
const refuse = (error, code = 1) => finish({ error, code });

for (const w of opt.without) if (!CAPABILITIES.some((c) => c.name === w)) refuse(`no capability ${w}; there are ${CAPABILITIES.map((c) => c.name).join(", ")}`, 2);
const installed = CAPABILITIES.filter((c) => !opt.without.includes(c.name));

// the notebook's console is not this tool's output
for (const k of ["log", "info", "warn", "error", "debug", "trace"]) console[k] = opt.verbose ? (...a) => process.stderr.write(a.map(String).join(" ") + "\n") : () => {};
process.on("unhandledRejection", (e) => { if (opt.verbose) process.stderr.write(`unhandled rejection: ${e?.stack ?? e}\n`); });
if (opt.gc > 0) setInterval(() => Bun.gc(true), opt.gc).unref();

for (const c of installed) c.preBoot?.();
const t0 = performance.now();
let ex;
try {
  ex = await loadNotebook(opt.notebook, {
    settleTimeout: 30000,
    // Each poll also calls runtime._computeNow(), a compute a browser does not make. SoundScript's
    // test_spec_S7_7 fails without it, and test_spec_S7_5 at 250 ms (cause not found).
    pollInterval: 100,
    ...(opt.hash ? { hash: opt.hash } : {}),
    ...(opt.boot ? { mains: opt.boot } : {}),
    log: (m) => { if (opt.verbose) process.stderr.write(m + "\n"); },
    instrument: (runtime) => { for (const c of installed) c.install((n) => runtime._global(n), runtime); },
  });
} catch (e) { refuse(`${opt.notebook} did not boot: ${e?.message ?? e}`); }
const rt = ex.runtime;
const tBoot = performance.now();

if (opt.setup) {
  try {
    const setup = (await import(pathToFileURL(resolve(opt.setup)).href)).default;
    if (typeof setup !== "function") throw new Error("its default export is not a function");
    await setup(rt, ex.context);
  } catch (e) { refuse(`--setup ${opt.setup}: ${e?.message ?? e}`); }
}
const tSetup = performance.now();

// a module's name: its bootconf main, or the `module <name>` variable that imports it
const nameOf = new Map();
for (const v of rt._variables) if (typeof v._name === "string" && v._name.startsWith("module ") && v._value) nameOf.set(v._value, v._name.slice(7));
for (const [n, m] of rt.mains ?? []) nameOf.set(m, n);
const moduleOf = (v) => nameOf.get(v._module) ?? null;

const cells = [...rt._variables].filter((v) => typeof v._name === "string" && v._name.startsWith("test_")
  && (!opt.module || moduleOf(v) === opt.module) && (!opt.cell || v._name === opt.cell) && (!opt.filter || v._name.includes(opt.filter)));
// A test can make a module with test_* cells of its own (@tomlarkworthy/tests does); those are its fixtures.
const tests = cells.filter((v) => moduleOf(v) !== null);
if (!tests.length) {
  if (opt.module && ![...nameOf.values()].includes(opt.module)) refuse(`${opt.module} is in the notebook, but nothing that boots loads it; try --boot ${opt.module}`);
  const which = opt.cell ? `test_* cell named ${opt.cell}` : `test_* cell${opt.filter ? ` with ${opt.filter} in its name` : ""}`;
  refuse(`no ${which} in ${opt.module ?? `the modules of ${opt.notebook} that booted`}`);
}

process.stderr.write(`booted in ${((tSetup - t0) / 1000).toFixed(1)} s; ${tests.length} tests\n`);

// A cell runs again when an input changes, and its latest outcome counts. The run ends when every test has
// settled once or reached its timeout. ms is from here to the outcome, 0 for a cell that settled during boot.
const latest = new Map();
await Promise.all(tests.map((v) => new Promise((res) => {
  const t = performance.now(), base = { name: v._name, module: moduleOf(v) };
  const record = (r) => { latest.set(v, { ...base, ms: Math.round(performance.now() - t), ...r }); clearTimeout(tid); res(); };
  const tid = setTimeout(() => record({ state: "timeout", detail: `no value after ${opt.timeout} ms` }), opt.timeout);
  const ok = (x) => {
    const why = LopecodeExecution.skipReason(x);
    record(why === null ? { state: "passed" } : { state: "skipped", detail: why });
  };
  const bad = (e) => record({ state: "failed", detail: e?.message || String(e) });
  if (v._value !== undefined) ok(v._value);
  else followComputed(v, ok, bad);
  v._observer = { fulfilled: ok, rejected: bad, pending() {} };
  rt._dirty?.add(v);
  rt._compute();
})));
const tEnd = performance.now();

const results = [...latest.values()];
for (const r of results) {
  const need = r.state === "failed" && ABSENT.find((x) => x.test === r.name && x.module === r.module);
  if (need && !need.present((n) => rt._global(n))) Object.assign(r, { state: "skipped", detail: `needs ${need.capability}, which this host lacks; it failed with: ${r.detail}` });
}
results.sort((a, b) => (a.module < b.module ? -1 : a.module > b.module ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
const dom = JSON.parse(readFileSync(createRequire(import.meta.url).resolve("happy-dom/package.json"), "utf8")).version;
finish({ engine: `bun ${Bun.version}`, dom: `happy-dom ${dom}`, capabilities: installed.map((c) => c.name), bootMs: Math.round(tBoot - t0), setupMs: Math.round(tSetup - tBoot), testsMs: Math.round(tEnd - tSetup), unnamed: cells.length - tests.length, results });
