// Starts `next dev` from the canonical-case project path.
//
// On Windows, VS Code terminals (and some tools) start in `c:\...` with a
// lowercase drive letter. Turbopack compares paths case-sensitively, so some of
// its PostCSS workers then receive an empty file path. Tailwind resolves that
// to the folder above the project, fails with "Can't resolve 'tailwindcss' in
// 'c:\Dev'", and Turbopack respawns workers until the machine runs out of
// processes. Starting from the path as Windows stores it (`C:\...`) avoids it.
import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import { createRequire } from "node:module";

const cwd = realpathSync.native(process.cwd());
const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");

const child = spawn(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
