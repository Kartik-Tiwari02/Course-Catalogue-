import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const output = path.resolve("dist");
const pages = readdirSync(output).filter((name) => name.endsWith(".html"));
if (!pages.includes("index.html")) throw new Error("Missing deployment home page.");
for (const page of pages) {
  const html = readFileSync(path.join(output, page), "utf8");
  for (const match of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    const reference = match[1];
    if (/^(?:[a-z]+:|\/\/|#)/i.test(reference)) continue;
    const file = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
    if (file && !existsSync(path.join(output, file))) {
      throw new Error(`${page} references missing file ${file}`);
    }
  }
}
console.log(`Validated references in ${pages.length} deployment pages.`);
