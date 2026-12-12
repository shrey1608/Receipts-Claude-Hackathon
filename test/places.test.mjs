import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { places, localMatches, friendly } from "../public/places.js";
const data = JSON.parse(readFileSync("public/records.json"));
test("every project has one neighborhood and a readable name", () => {
  const ids = places.flatMap((p) => p.ids);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(
    ids.sort((a, b) => a - b),
    data.projects.map((p) => p.id),
  );
  for (const id of ids) assert.ok(friendly[id]);
});
test("search distinguishes geographic groups, individual projects, records and empty states", () => {
  for (const [query, action, id] of [
    ["Silverado", "place", "silverado-canyon"],
    ["Dana Point", "place", "dana-point"],
    ["Buena Park", "localproject", 9],
    ["0174", "localproject", 8],
    ["#34", "proposal", "34"],
    ["AECOM", "vendor", "34-1"],
  ]) {
    const result = localMatches(data, query)[0];
    assert.equal(result.action, action, query);
    assert.equal(result.id, id, query);
  }
  assert.equal(localMatches(data, "silverado").length, 1);
  assert.equal(localMatches(data, "!?!").length, 0);
  assert.equal(localMatches(data, "unlisted place").length, 0);
});
