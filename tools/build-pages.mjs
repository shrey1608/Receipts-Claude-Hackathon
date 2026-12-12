import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { assets } from "../assets.mjs";

// Keep the submission video at the original URL and serve the browser app under /app/.
cpSync("docs", "dist", { recursive: true });
for (const [path, content] of assets) {
  const target = join("dist/app", path);
  mkdirSync(dirname(target), { recursive: true });
  if (path === "/index.html") {
    const html = content.toString().replace('<html lang="en">', '<html lang="en" data-static>');
    if (!html.includes("data-static")) throw Error("Static edition was not enabled");
    writeFileSync(target, html);
  } else {
    writeFileSync(target, content);
  }
}
console.log("Prepared the presentation and", assets.size, "app files in dist/");
