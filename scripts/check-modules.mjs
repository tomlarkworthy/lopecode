#!/usr/bin/env node
// Do these notebooks carry the latest shared modules? modules/ holds the latest of each; see modules/README.md.
//   node scripts/check-modules.mjs notebooks/a.html …        (also from lopebooks, as ../lopecode/scripts/…)
//   node scripts/check-modules.mjs --changed in.txt out.txt   the publish job: checks those in the list that are published, and
//                                                             writes the list without the ones that failed
//   node scripts/check-modules.mjs --library                 is modules/ itself in order?
// A .json stands for its notebook when that is published, because a new title publishes it again.
// A module under "draft" in the notebook's sibling .json is left out. Exit 1 when something has to be done.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { blocks } from "../cli/blocks.js";

const args = process.argv.slice(2), at = args.indexOf("--from"); // another directory of modules, for the tests
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."), LIB = at === -1 ? join(ROOT, "modules") : resolve(args.splice(at, 2)[1]);
const md5 = (x) => createHash("md5").update(x).digest("hex");
const here = (p) => { const r = relative(process.cwd(), p) || "."; return /^[\w@./:+-]+$/.test(r) ? r : `'${r.replaceAll("'", "'\\''")}'`; };

function library() {
  const bad = [], ids = [];
  for (const user of readdirSync(LIB).filter((d) => d.startsWith("@")))
    for (const f of readdirSync(join(LIB, user)).filter((f) => f.endsWith(".js"))) ids.push(`${user}/${f.slice(0, -3)}`);
  const specs = new Map(ids.map((id) => [id, existsSync(join(LIB, `${id}.json`)) ? JSON.parse(readFileSync(join(LIB, `${id}.json`), "utf8")) : null]));
  for (const [id, s] of specs) {
    if (!s) { bad.push(`${id} has no ${id}.json`); continue; }
    if (md5(readFileSync(join(LIB, `${id}.js`), "utf8").trim()) !== s.hash) bad.push(`${id}.js is not the version its .json names; change a module in a notebook, then: lope publish <notebook.html>:${id} --to ${here(LIB)}`);
    if (s.versions.includes(s.hash)) bad.push(`${id}: the latest version is also listed as an earlier one`);
    for (const [name, f] of Object.entries(s.files ?? {})) {
      const p = join(LIB, id, name);
      if (!existsSync(p) || md5(readFileSync(p)) !== f.hash) bad.push(`${id}/${name} is not the file its .json names`);
      if (f.was?.includes(f.hash)) bad.push(`${id}/${name}: the latest file is also listed as an earlier one`);
    }
    if (existsSync(join(LIB, id))) for (const name of readdirSync(join(LIB, id), { recursive: true }))
      if (statSync(join(LIB, id, name)).isFile() && !s.files?.[name]) bad.push(`${id}/${name} is not in its .json; delete it`);
    for (const d of s.dependsOn ?? []) if (d.startsWith("@tomlarkworthy/") && !specs.has(d)) console.log(`note: ${id} imports ${d}, which is not in modules/`);
  }
  for (const b of bad) console.error(b);
  if (!bad.length) console.log(`modules/: ${ids.length} modules in order`);
  return bad.length ? 1 : 0;
}

// The last version of the module in this notebook's history that modules/ knows: what the change was made from. Its files count too.
function madeFrom(html, id, spec) {
  const cwd = dirname(resolve(html)), git = (...a) => execFileSync("git", ["-C", cwd, ...a], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
  try {
    for (const commit of git("log", "--max-count=60", "--format=%H", "--", basename(html)).split("\n").filter(Boolean)) {
      let text; try { text = git("show", `${commit}:./${basename(html)}`); } catch { continue; }
      const all = blocks(text), b = all.find((b) => b.id === id);
      if (!b) continue;
      const h = md5(b.raw.trim());
      if (h !== spec.hash && !spec.versions.includes(h)) continue;
      const oldFile = Object.entries(spec.files ?? {}).some(([name, f]) => {
        const x = !spec.state?.includes(name) && all.find((b) => b.id === `${id}/${encodeURIComponent(name)}`);
        return x && f.was?.includes(md5(/data-encoding="base64"/.test(x.attrs) ? Buffer.from(x.raw.trim(), "base64") : x.raw));
      });
      return { latest: h === spec.hash && !oldFile };
    }
  } catch {}
  return null;
}

// the notebooks that did not pass
function notebooks(paths) {
  const failed = [];
  const LOPE = [join(ROOT, "cli/bin/lope.mjs")];
  const build = spawnSync(process.execPath, [join(ROOT, "cli/build.mjs")], { encoding: "utf8" });
  if (build.status) { console.error(`cannot build the lope CLI: ${build.stderr}`); return paths; }
  for (const html of paths) {
    const r = spawnSync(process.execPath, [...LOPE, "outdated", html, "--from", LIB, "--json"], { encoding: "utf8", maxBuffer: 1 << 28 });
    if (r.status !== 0 && r.status !== 3) { console.error(`${html}: ${r.stderr}`); failed.push(html); continue; }
    const rows = JSON.parse(r.stdout).filter((x) => x.state !== "current" && x.state !== "draft");
    if (!rows.length) continue;
    failed.push(html);
    const old = rows.filter((x) => x.state === "old"), changed = rows.filter((x) => x.state === "changed");
    console.error(`\n${html}`);
    if (old.length) console.error(`  ${old.length} older than modules/: ${old.map((x) => x.id.replace("@tomlarkworthy/", "")).join(", ")}\n    lope update ${here(resolve(html))} --from ${here(LIB)}   then run its tests: lope test ${here(resolve(html))}`);
    for (const x of changed) {
      const spec = JSON.parse(readFileSync(join(LIB, `${x.id}.json`), "utf8")), from = madeFrom(html, x.id, spec), at = here(`${resolve(html)}:${x.id}`);
      console.error(`  ${x.id} is changed here (${x.what.join(", ")})`);
      if (!from?.latest) console.error(`    ${from ? "this notebook's last commit has an earlier version of it, so it may lack newer changes" : "which version it was made from is not in this notebook's history"}.\n    Compare, and bring in what is missing: lope diff ${at} ${here(LIB)}`);
      console.error(`    ${from?.latest ? "to" : "then, to"} make it the latest for all: lope publish ${at} --to ${here(LIB)} --base ${spec.hash.slice(0, 12)}`);
      console.error(`    to keep it in this notebook only: add "${x.id}" to "draft" in ${basename(html).replace(/\.html$/, ".json")}`);
    }
  }
  return failed;
}

const published = (html) => { const side = html.replace(/\.html$/, ".json"); return existsSync(html) && existsSync(side) && JSON.parse(readFileSync(side, "utf8")).publish?.atproto?.auto === true; };
const notebookOf = (p) => p.replace(/\.json$/, ".html");

if (args[0] === "--library") process.exitCode = library();
else if (args[0] === "--changed") {
  const list = readFileSync(args[1], "utf8").split("\n").map((l) => l.trim()).filter(Boolean);
  const failed = new Set(notebooks([...new Set(list.filter((p) => /^notebooks\/.+\.(html|json)$/.test(p)).map(notebookOf))].filter(published)));
  writeFileSync(args[2], list.filter((p) => !failed.has(notebookOf(p))).map((p) => p + "\n").join(""));
  process.exitCode = failed.size ? 1 : 0;
} else process.exitCode = notebooks([...new Set(args.filter((p) => p.endsWith(".html") || published(notebookOf(p))).map(notebookOf))]).length ? 1 : 0;
