// Runs after `next build`: writes out/sw.js with this build's version and the site's base path.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

function version() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 12);
  try {
    return execSync("git rev-parse --short=12 HEAD").toString().trim() + "-" + Date.now();
  } catch {
    return String(Date.now());
  }
}

const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");
const sw = readFileSync(new URL("./sw-template.js", import.meta.url), "utf8")
  .replaceAll("__VERSION__", version())
  .replaceAll("__BASE__", base);
writeFileSync(new URL("../out/sw.js", import.meta.url), sw);
console.log(`Wrote out/sw.js (base "${base || "/"}")`);
