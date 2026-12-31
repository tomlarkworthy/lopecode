#!/usr/bin/env node
// Node host: native ESM loader hooks (module.registerHooks) and node:zlib.
//   node cli/adapters/node.mjs <command> …
// registerHooks is in Node 22.15+ and 23.5+ (measured 2026-12-10: 22.14 and 23.4 lack it).
import * as nodeModule from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { boot } from "../core.js";
import { fs, md5 } from "../fs.js";
import { renderPrerender } from "../headless/host.js";

const NB = process.env.LOPE_CLI_NOTEBOOK ?? new URL("../lope-cli.html", import.meta.url);
if (!process.env.LOPE_CLI_NOTEBOOK && !existsSync(NB)) {
  process.stderr.write("lope: lope-cli.html is missing; in a lopecode checkout build it with: node cli/build.mjs\n");
  process.exit(1);
}
if (typeof nodeModule.registerHooks !== "function") {
  process.stderr.write(`lope: needs Node 22.15 or later, or 23.5 or later (this is ${process.version}); or run it with Bun: bunx --bun @lopecode/cli\n`);
  process.exit(1);
}
nodeModule.registerHooks({
  resolve(spec, ctx, next) {
    const parent = ctx.parentURL?.startsWith("lope:") ? decodeURIComponent(ctx.parentURL.slice(5)) : undefined;
    const key = globalThis.__lope?.resolve(spec, parent);
    return key ? { url: "lope:" + encodeURIComponent(key), shortCircuit: true } : next(spec, ctx);
  },
  load(url, ctx, next) {
    if (!url.startsWith("lope:")) return next(url, ctx);
    return { format: "module", source: globalThis.__lope.source(decodeURIComponent(url.slice(5))), shortCircuit: true };
  },
});

await boot({
  argv: process.argv.slice(2),
  notebookHtml: readFileSync(NB, "utf8"),
  readText: fs.readText,
  md5,
  runTests: async () => ({ error: "test runs under Bun only: bunx --bun @lopecode/cli test …", code: 1 }),
  prerender: renderPrerender,
  fs,
  base64Decode: (s) => new Uint8Array(Buffer.from(s, "base64")),
  base64Encode: (u8) => Buffer.from(u8).toString("base64"),
  utf8Decode: (u8) => Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString("utf8"),
  gunzip: (u8) => new Uint8Array(gunzipSync(u8)),
  print: (s) => process.stdout.write(s + "\n"),
  writeOut: (u8) => process.stdout.write(u8),
  printErr: (s) => process.stderr.write(s + "\n"),
  // exit once stdout has drained: process.exit straight after a large write to a pipe can cut it off
  exit: (c) => process.stdout.write("", () => process.exit(c)),
  importId: (key) => import("lope:" + encodeURIComponent(key)),
});
