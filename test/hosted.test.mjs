import { test } from "node:test";
import assert from "node:assert/strict";
import research from "../api/investigate.js";
import status from "../api/status.js";

const host = "receipts.example";
const question = { id: "34", question: "What is proposed for Silverado Canyon?" };

async function call(handler, options = {}) {
  const res = {
    headers: {},
    statusCode: 200,
    text: "",
    setHeader(name, value) {
      this.headers[name] = value;
    },
    write(value) {
      this.text += value;
    },
    end(value = "") {
      this.text += value;
    },
  };
  const req = {
    method: options.method ?? "POST",
    headers: {
      host,
      origin: "https://" + host,
      "content-type": "application/json",
      ...options.headers,
    },
    body: options.body ?? question,
  };
  await handler(req, res);
  assert.equal(res.headers["Cache-Control"], "no-store");
  return res;
}

test("public settings have no shared account or local CLI", async () => {
  const response = await call(status, { method: "GET" });
  assert.deepEqual(JSON.parse(response.text), {
    hosted: true,
    anthropic: false,
    tavily: false,
    cli: false,
  });
});

test("hosted research returns a cited answer without a key and ignores CLI options", async () => {
  const res = await call(research, { body: { ...question, keys: { cli: true } } });
  assert.equal(res.statusCode, 200);
  const events = res.text.trim().split("\n").map(JSON.parse);
  const { result } = events.at(-1);
  assert.equal(result.via, "Local records");
  assert.match(result.text, /3,158,000/);
  assert.equal(result.refs[0].doc, "34-8");
  assert.ok(result.handoff.pages.length);
  assert.equal(
    events.some((e) => e.stage),
    false,
  );
});

test("public research rejects unsupported methods, origins, content and invalid items", async () => {
  for (const [options, expected] of [
    [{ method: "GET" }, 405],
    [{ headers: { origin: "https://elsewhere.example" } }, 403],
    [{ headers: { "content-type": "text/plain" } }, 415],
    [{ body: { ...question, id: "unknown" } }, 400],
    [{ body: { ...question, question: " " } }, 400],
    [{ body: { ...question, keys: { tavily: "x".repeat(5201) } } }, 413],
  ]) {
    assert.equal((await call(research, options)).statusCode, expected);
  }
});

test("visitor credentials are used for one request and never included in the result", async (t) => {
  const fetchStub = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    assert.equal(options.headers["x-api-key"], "test-only-key");
    return Response.json({}, { status: 401 });
  });
  const res = await call(research, { body: { ...question, keys: { anthropic: "test-only-key" } } });
  assert.ok(!res.text.includes("test-only-key"));
  assert.match(res.text, /Local records/);
  await call(research);
  assert.equal(fetchStub.mock.callCount(), 1);
});
