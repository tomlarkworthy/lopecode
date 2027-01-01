// The process behind `lope bundle --prerender`: boots a notebook in happy-dom (no browser) and writes
// the frame snapshot as exporter-3's prerenderHTML: head styles, then the cloned page without scripts.
// The frame root is #lopepage-2, or #lopepage for a notebook that still boots the v1 frame.
//   node --experimental-vm-modules render-prerender.js <result.json> <notebook.html>
import { writeFileSync } from "node:fs";
import { loadNotebook } from "./load-notebook.js";
import { CAPABILITIES } from "./capabilities.js";

const [out, notebook] = process.argv.slice(2);
const finish = (r) => { writeFileSync(out, JSON.stringify(r)); process.exit(0); };
const refuse = (error, code = 1) => finish({ error, code });

for (const k of ["log", "info", "warn", "error", "debug", "trace"]) console[k] = () => {};
process.on("unhandledRejection", () => {});
for (const c of CAPABILITIES) c.preBoot?.();

let ex;
try {
  ex = await loadNotebook(notebook, {
    settleTimeout: 30000,
    pollInterval: 250,
    instrument: (runtime) => { for (const c of CAPABILITIES) c.install((n) => runtime._global(n), runtime); },
  });
} catch (e) { refuse(`${notebook} did not boot: ${e?.message ?? e}`); }

try {
  const d = ex.document;
  let root = d.querySelector("#lopepage-2");
  if (!root) {
    // happy-dom can leave lopepage-2's page element unconnected; append it for the snapshot.
    const page = ex.getVariable?.("lp2_page")?.value;
    if (page && page.nodeType === 1) { d.body.appendChild(page); root = page; }
  }
  if (!root) root = d.querySelector("#lopepage");
  if (!root) refuse("no #lopepage-2 or #lopepage after boot; cannot prerender this notebook");
  const clone = root.cloneNode(true);
  clone.querySelectorAll("script").forEach((s) => s.remove());
  const headCss = [...d.head.querySelectorAll("style")].filter((s) => s.id !== "lope-prerender-style").map((s) => s.outerHTML).join("\n");
  const prerenderHTML = headCss + clone.outerHTML;
  ex.dispose?.();
  finish({ prerenderHTML });
} catch (e) { refuse(`prerender failed: ${e?.message ?? e}`); }
