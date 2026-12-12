import { test } from "node:test";
import assert from "node:assert/strict";
import { assets } from "../assets.mjs";

test("the server and portable build include every indexed PDF and local page dependency", () => {
  const { docs } = JSON.parse(assets.get("/records.json"));
  const papers = Object.keys(docs).map((code) => "/papers/" + code + ".pdf");
  assert.deepEqual(
    [...assets.keys()].filter((path) => path.endsWith(".pdf")).sort(),
    papers.sort(),
  );

  const html = assets.get("/index.html").toString();
  const css = assets.get("/style.css").toString();
  const paths = [
    ...Array.from(html.matchAll(/(?:src|href)="\.?(\/[^"]+)"/g), (match) => match[1]),
    ...Array.from(css.matchAll(/url\(["']?\.?(\/[^"')]+)["']?\)/g), (match) => match[1]),
    "/places.js",
    "/model.js",
    "/packet.js",
    "/map.js",
    "/icons.svg",
    "/geography.json",
    "/meeting.ics",
  ];
  for (const path of paths) {
    if (path !== "/") assert.ok(assets.get(path)?.length, "Missing asset " + path);
  }
  for (const path of ["/.env", "/.env.example", "/server.mjs", "/tools/meeting.html"]) {
    assert.equal(assets.has(path), false, path);
  }
});
