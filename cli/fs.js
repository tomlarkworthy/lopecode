// The file access a host gives the CLI module (lopeHost.fs). node:fs, so Node and Bun share it.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

export const fs = {
  readText: (p) => readFileSync(p, "utf8"),
  readBytes: (p) => new Uint8Array(readFileSync(p)),
  write: (p, data) => (mkdirSync(dirname(p), { recursive: true }), writeFileSync(p, data)),
  list: (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name))),
};

export const md5 = (s) => createHash("md5").update(s).digest("hex");
