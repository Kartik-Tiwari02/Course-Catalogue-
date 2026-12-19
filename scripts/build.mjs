import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "frontend");
const output = path.join(root, "dist");
if (!existsSync(path.join(source, "index.html"))) {
  throw new Error("The frontend directory is missing.");
}

execFileSync(process.execPath, [path.join(root, "test_catalogue.cjs")], {
  cwd: root,
  stdio: "inherit",
});

// Only the generated deployment directory is replaced.
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
const extensions = new Set([".html", ".css", ".js"]);
for (const entry of readdirSync(source, { withFileTypes: true })) {
  if (entry.isFile() && extensions.has(path.extname(entry.name))) {
    cpSync(path.join(source, entry.name), path.join(output, entry.name));
  }
}
cpSync(path.join(source, "assets"), path.join(output, "assets"), {
  recursive: true,
  filter: (entry) => path.extname(entry) !== ".json",
});
execFileSync(process.execPath, [path.join(root, "scripts/check-dist.mjs")], {
  cwd: root,
  stdio: "inherit",
});
console.log("Deployment files are ready in dist/.");
