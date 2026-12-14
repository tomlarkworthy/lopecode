// node --test scripts/check-modules.test.mjs   (cli's npm test runs it too)
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const here = (p) => new URL(p, import.meta.url).pathname;
const run = (cwd, cmd, ...a) => spawnSync(cmd, a, { cwd, encoding: "utf8" });
const CLOSE = "</scr" + "ipt>";
const page = (...blocks) => `<!DOCTYPE html>\n<html><head><title>t</title></head><body>\n${blocks.join("\n")}\n<script id="bootconf.json"\n  type="text/plain"\n  data-mime="application/json"\n>\n{"mains":[]}\n${CLOSE}\n</body></html>\n`;
const mod = (id, value) => `<script id="${id}"\n  type="text/plain"\n  data-mime="application/javascript"\n>\nconst _x = function _x(){return(\n${value}\n)};
export default function define(runtime, observer) {\n  const main = runtime.module();\n  main.variable(observer("x")).define("x", [], _x);\n  return main;\n}\n${CLOSE}`;

// a repository whose modules/ has @a/m at version 2
const repo = (f) => () => {
  const t = mkdtempSync(join(tmpdir(), "lope-check-"));
  try {
    run(here("../cli"), process.execPath, "build.mjs");
    mkdirSync(`${t}/notebooks`);
    const git = (...a) => run(t, "git", "-c", "user.name=t", "-c", "user.email=t@t.invalid", "-c", "core.hooksPath=/dev/null", ...a);
    git("init", "-q");
    const write = (value, side) => { writeFileSync(`${t}/notebooks/n.html`, page(mod("@a/m", value))); if (side) writeFileSync(`${t}/notebooks/n.json`, JSON.stringify(side)); };
    const commit = (...a) => { write(...a); git("add", "-A"); const r = git("commit", "-qm", "x"); assert.equal(r.status, 0, r.stderr); };
    for (const v of [1, 2]) { writeFileSync(`${t}/src.html`, page(mod("@a/m", v))); const r = run(t, process.execPath, here("../cli/bin/lope.mjs"), "publish", "src.html:@a/m", "--to", "modules", ...(v > 1 ? ["--base", JSON.parse(readFileSync(`${t}/modules/@a/m.json`, "utf8")).hash] : [])); assert.equal(r.status, 0, r.stderr); }
    const check = (...a) => { const r = run(t, process.execPath, here("./check-modules.mjs"), ...(a.length ? a : ["notebooks/n.html"]), "--from", "modules"); return { code: r.status, out: r.stdout + r.stderr }; };
    f({ t, write, commit, check });
  } finally { rmSync(t, { recursive: true, force: true }); }
};

test("the latest passes, an older one does not, a draft does", repo(({ write, check }) => {
  write(2); assert.equal(check().code, 0);
  write(1); const r = check();
  assert.equal(r.code, 1); assert.match(r.out, /1 older than modules\/: @a\/m/); assert.match(r.out, /lope update notebooks\/n\.html --from modules/);
  write(1, { draft: ["@a/m"] }); assert.equal(check().code, 0);
}));
test("new work on the latest version: publish it", repo(({ t, commit, write, check }) => {
  commit(1); commit(2); commit(3); write(4);
  const r = check();
  assert.equal(r.code, 1); assert.match(r.out, /@a\/m is changed here/); assert.match(r.out, /lope publish notebooks\/n\.html:@a\/m/); assert.doesNotMatch(r.out, /may lack newer/);
  // the command it prints works
  const cmd = /lope (publish .*)/.exec(r.out)[1].split(" "), p = run(t, process.execPath, here("../cli/bin/lope.mjs"), ...cmd);
  assert.equal(p.status, 0, p.stderr); assert.equal(check().code, 0);
}));
test("new work on an earlier version: the newer changes come first", repo(({ commit, write, check }) => {
  commit(1); write(4);
  const r = check();
  assert.equal(r.code, 1); assert.match(r.out, /may lack newer changes/); assert.match(r.out, /lope diff/); assert.match(r.out, /then, to make it the latest .* --base/);
}));
test("new work in a notebook with no known version in its history says so", repo(({ write, check }) => {
  write(4); assert.match(check().out, /not in this notebook's history/);
}));
test("--changed takes the published notebooks whose .html changed, and lists what may be published", repo(({ t, write, check }) => {
  const changed = (list, auto) => { write(1, { publish: { atproto: { auto } } }); writeFileSync(`${t}/in.txt`, list); rmSync(`${t}/out.txt`, { force: true }); const r = check("--changed", "in.txt", "out.txt"); return [r.code, readFileSync(`${t}/out.txt`, "utf8")]; };
  assert.deepEqual(changed("notebooks/n.html\nnotebooks/n.json\nnotebooks/z.json\nREADME.md\n", true), [1, "notebooks/z.json\nREADME.md\n"]);
  assert.deepEqual(changed("notebooks/n.json\n", true), [1, ""]); // a new title publishes the notebook too
  assert.equal(check("notebooks/n.json").code, 1);
  assert.deepEqual(changed("notebooks/n.json\n", false), [0, "notebooks/n.json\n"]);
  assert.equal(check("notebooks/n.json").code, 0);
  assert.deepEqual(changed("notebooks/n.html\n", false), [0, "notebooks/n.html\n"]);
}));
test("--library finds a module edited by hand; no modules/ is an error", repo(({ t, write, check }) => {
  assert.equal(check("--library").code, 0);
  mkdirSync(`${t}/modules/@a/m`); writeFileSync(`${t}/modules/@a/m/old.txt`, "x");
  assert.match(check("--library").out, /m\/old\.txt is not in its \.json/);
  writeFileSync(`${t}/modules/@a/m.js`, readFileSync(`${t}/modules/@a/m.js`, "utf8") + "// x\n");
  assert.match(check("--library").out, /@a\/m\.js is not the version its \.json names/);
  rmSync(`${t}/modules`, { recursive: true }); write(1);
  assert.equal(check().code, 1);
}));
test("a printed command works for a notebook with a space in its name", repo(({ t, write, check }) => {
  write(1); renameSync(`${t}/notebooks/n.html`, `${t}/notebooks/n b.html`);
  const r = check("notebooks/n b.html"), cmd = /lope (update .*? --from \S+)/.exec(r.out)[1];
  assert.equal(run(t, "sh", "-c", `"${process.execPath}" "${here("../cli/bin/lope.mjs")}" ${cmd}`).status, 0, cmd);
  assert.equal(check("notebooks/n b.html").code, 0);
}));
