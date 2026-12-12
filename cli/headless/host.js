// lopeHost.runTests under Bun: run-tests.js in its own process, its result through a file.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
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
