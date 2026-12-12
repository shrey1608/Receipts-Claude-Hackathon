import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { assets } from "./assets.mjs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const payload = Array.from(assets, ([path, bytes]) => [path, bytes.toString("base64")]);
const encoded = gzipSync(JSON.stringify(payload), { level: 9 }).toString("base64");

// Inline the shared model and research client. Leave Node built-ins as imports.
const model = read("public/model.js");
const packet = read("public/packet.js").replace(
  /^import\s*\{[^}]*\}\s*from\s*["']\.\/model\.js["'];?/m,
  "",
);
const research = read("investigate.mjs")
  .replace(/^import\s*\{[^}]*\}\s*from\s*["']\.\/public\/packet\.js["'];?/m, () => packet)
  .replace(/^import\s*\{[^}]*\}\s*from\s*["']\.\/public\/model\.js["'];?/m, () => model);
const unpack = `
import { gunzipSync } from "node:zlib";
const packed = gunzipSync(Buffer.from("${encoded}", "base64"));
const assets = new Map(JSON.parse(packed).map(([path, data]) => [path, Buffer.from(data, "base64")]));
`;
const code = read("server.mjs")
  .replace(/^import\s*\{\s*assets\s*\}\s*from\s*["']\.\/assets\.mjs["'];?/m, () => unpack)
  .replace(
    /^import\s*\{\s*investigate\s*\}\s*from\s*["']\.\/investigate\.mjs["'];?/m,
    () => research,
  );

if (/^import\s+[^;]*?from\s*["']\.\//m.test(code)) {
  throw new Error("Portable build still has local imports");
}
writeFileSync(new URL("./Receipts.mjs", import.meta.url), code);
console.log("Packed", assets.size, "assets and records");
