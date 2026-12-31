// lopeHost.runTests under Bun: run-tests.js in its own process, its result through a file.
// lopeHost.prerender: render-prerender.js in its own process; Node needs --experimental-vm-modules.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export async function runTests(config) {
  const script = fileURLToPath(new URL("./run-tests.js", import.meta.url));
  // in a `bun build --compile` binary there is no script file to start
  if (!existsSync(script)) return { error: "test is not in the compiled binary; use: bunx --bun @lopecode/cli test", code: 1 };
  const dir = mkdtempSync(join(tmpdir(), "lope-test-")), out = join(dir, "result.json");
  try {
    const child = spawn(process.execPath, [script, out, JSON.stringify(config)], { stdio: ["ignore", 2, "inherit"] });
    const stop = () => child.kill("SIGTERM");
    process.once("SIGTERM", stop);
    const how = await new Promise((res, rej) => { child.on("error", rej); child.on("close", (code, signal) => res(signal ?? `exit code ${code}`)); });
    process.off("SIGTERM", stop);
    return existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : { error: `the test process ended with no result (${how}); --verbose shows its output`, code: 1 };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

export async function renderPrerender(html) {
  const script = fileURLToPath(new URL("./render-prerender.js", import.meta.url));
  if (!existsSync(script)) return { error: "prerender is not in the compiled binary; use: bunx --bun @lopecode/cli bundle … --prerender", code: 1 };
  const dir = mkdtempSync(join(tmpdir(), "lope-prerender-")), nb = join(dir, "notebook.html"), out = join(dir, "result.json");
  try {
    writeFileSync(nb, html);
    const args = [...(globalThis.Bun ? [] : ["--experimental-vm-modules"]), script, out, nb];
    const child = spawn(process.execPath, args, { stdio: ["ignore", 2, "inherit"] });
    const stop = () => child.kill("SIGTERM");
    process.once("SIGTERM", stop);
    const how = await new Promise((res, rej) => { child.on("error", rej); child.on("close", (code, signal) => res(signal ?? `exit code ${code}`)); });
    process.off("SIGTERM", stop);
    return existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : { error: `the prerender process ended with no result (${how})`, code: 1 };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
