// Bun adapter. Bun 1.4's runtime plugins do not see a dynamic import() and it has no node:module registerHooks,
// so modules are evaluated as vm.SourceTextModule, whose importModuleDynamically hook Bun honours and whose
// functions keep their source text (a plain import() runs Bun's transpiler, which rewrites it).
//   bun cli/adapters/bun.ts <command> …   |   bun build --compile cli/adapters/bun.ts (then codesign -s - on macOS)
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { boot } from "../core.js";
import { fs, md5 } from "../fs.js";
import { runTests, renderPrerender } from "../headless/host.js";
// @ts-ignore: embedded as text at compile time
import notebookHtml from "../lope-cli.html" with { type: "text" };

const lope = () => (globalThis as any).__lope;
const modules = new Map<string, Promise<any>>();
const load = (key: string): Promise<any> => {
  if (!modules.has(key)) {
    modules.set(key, (async () => {
      const m = new (vm as any).SourceTextModule(lope().source(key), { identifier: key, importModuleDynamically });
      await m.link((spec: string, ref: any) => load(lope().resolve(spec, ref.identifier)));
      await m.evaluate();
      return m;
    })());
  }
  return modules.get(key)!;
};
function importModuleDynamically(spec: string, ref: any) {
  const key = lope().resolve(String(spec), ref?.identifier);
  if (!key) throw new Error(`lope-cli: cannot resolve ${spec}`);
  return load(key);
}

await boot({
  argv: process.argv.slice(2),
  notebookHtml,
  readText: (p: string) => readFileSync(p, "utf8"),
  fs,
  md5,
  runTests,
  prerender: renderPrerender,
  base64Decode: (s: string) => new Uint8Array(Buffer.from(s, "base64")),
  base64Encode: (u8: Uint8Array) => Buffer.from(u8).toString("base64"),
  utf8Decode: (u8: Uint8Array) => Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString("utf8"),
  gunzip: (u8: Uint8Array) => Bun.gunzipSync(u8),
  print: (s: string) => process.stdout.write(s + "\n"),
  writeOut: (u8: Uint8Array) => process.stdout.write(u8),
  printErr: (s: string) => process.stderr.write(s + "\n"),
  exit: (c: number) => { process.exitCode = c; },
  importId: async (key: string) => (await load(key)).namespace,
});
