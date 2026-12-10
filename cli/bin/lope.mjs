#!/usr/bin/env node
// The package's command: the Bun adapter under Bun (bunx --bun @lopecode/cli), the Node adapter otherwise.
if (globalThis.Bun) await import("../adapters/bun.ts");
else await import("../adapters/node.mjs");
