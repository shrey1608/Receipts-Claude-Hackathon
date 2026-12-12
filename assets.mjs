import { readFileSync } from "node:fs";

// The local server and portable build expose exactly the same files.
const files = [
  "index.html",
  "style.css",
  "app.js",
  "map.js",
  "model.js",
  "packet.js",
  "places.js",
  "logo.svg",
  "icons.svg",
  "coast.webp",
  "serif.woff2",
  "sans.woff2",
  "italic.woff2",
  "mono.woff2",
  "licenses.txt",
  "geography.json",
  "meeting.ics",
  "records.json",
];
const read = (name) => readFileSync(new URL("./public/" + name, import.meta.url));
export const assets = new Map(files.map((name) => ["/" + name, read(name)]));
const { docs } = JSON.parse(assets.get("/records.json"));
for (const code of Object.keys(docs)) {
  if (!/^[A-Za-z0-9-]+$/.test(code)) throw new Error("Invalid document ID");
  const filename = "papers/" + code + ".pdf";
  assets.set("/" + filename, read(filename));
}
