// Build lope-cli.html: the canonical exporter-3 notebook with @tomlarkworthy/lope-cli as its only main.
//   node cli/build.mjs [out.html]          (from the lopecode repo root)
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { findSpan, blocks } from "./blocks.js";

const BASE = new URL("../notebooks/@tomlarkworthy_exporter-3.html", import.meta.url);
const ID = "@tomlarkworthy/lope-cli";
const out = process.argv[2] ?? new URL("./lope-cli.html", import.meta.url);
let html = readFileSync(BASE, "utf8");
const mod = readFileSync(new URL("./lope-cli.js", import.meta.url), "utf8");
if (mod.includes("</scr" + "ipt")) throw new Error("lope-cli.js contains a closing script tag; escape it as </scr\\ipt");
const boot = findSpan(html, "bootconf.json");
const conf = JSON.parse(blocks(html).find((b) => b.id === "bootconf.json").content);
conf.mains = [ID];
const block = `<script id="${ID}"\n  type="text/plain"\n  data-mime="application/javascript"\n>\n${mod}\n</scr` + `ipt>\n`;
const bootBlock = `<script id="bootconf.json"\n  type="text/plain"\n  data-mime="application/json"\n>\n${JSON.stringify(conf)}\n</scr` + `ipt>`;
html = html.slice(0, boot.start) + block + bootBlock + html.slice(boot.end);
// write then rename, so a concurrent `lope` (tools/lope rebuilds on demand) never reads half a file
const tmp = `${out instanceof URL ? out.pathname : out}.${process.pid}.tmp`;
writeFileSync(tmp, html);
renameSync(tmp, out);
console.log(`${out}: ${html.length} bytes`);
