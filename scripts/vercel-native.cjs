// Adaptador para la CLI nativa actual. Los argumentos y secretos no pasan por un shell.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const npm = process.env.npm_execpath;
if (!npm || !fs.existsSync(npm)) {
  console.error("Ejecuta esta herramienta mediante npm run.");
  process.exit(1);
}
const env = { ...process.env };
for (const key of Object.keys(env)) if (/^npm_config_(call|package)$/i.test(key)) delete env[key];
const result = spawnSync(process.execPath,
  [npm, "exec", "--yes", "--package=vercel", "--", "vercel", ...process.argv.slice(2)],
  { stdio: "inherit", windowsHide: true, env });
process.exit(result.status ?? 1);
