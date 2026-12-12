import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  calculate,
  search,
  quickAnswer,
  prompts,
  agendaEntry,
  packetFlag,
  projectLine,
  timeline,
  verify,
  parseReply,
} from "../public/model.js";
import { investigateSaved, sourcePages } from "../public/packet.js";
import { investigate, tavily } from "../investigate.mjs";
const data = JSON.parse(readFileSync("public/records.json"));
const { docs, items, projects, contractors } = data;
const item = items.find((a) => a.id === "34");
const q = { id: "34", question: prompts[1] };
const clean = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();
const has = (s, part) => assert.ok(clean(s).includes(clean(part)), part);
test("all 22 records match the hashes and agenda page anchors", () => {
  assert.equal(items.length, 56);
  assert.equal(new Set(items.map((a) => a.id)).size, 56);
  assert.equal(Object.keys(docs).length, 22);
  assert.equal(Object.values(docs).flatMap((d) => d.pages).length, 77);
  for (const [id, d] of Object.entries(docs)) {
    const pdf = readFileSync("public/papers/" + id + ".pdf");
    assert.equal(pdf.slice(0, 4).toString(), "%PDF");
    assert.equal(createHash("sha256").update(pdf).digest("hex"), d.sha);
    assert.equal(new URL(d.url).host, "ocagendaext.oc.gov");
  }
  for (const a of items) {
    const entry = agendaEntry(data, a);
    assert.ok(entry.startsWith(a.id));
    has(docs.board.pages[a.page - 1], entry);
    assert.ok(entry.length > 30, a.id);
  }
  const flagged = items.filter((a) => packetFlag(data, a));
  assert.deepEqual(
    flagged.map((a) => a.id),
    ["18", "22", "29", "32", "S38G"],
  );
  assert.deepEqual(
    flagged.filter((a) => packetFlag(data, a).includes("Deleted")).map((a) => a.id),
    ["29", "32"],
  );
});
test("totals reconcile to the six amendments and 12 rows individually", () => {
  assert.deepEqual(calculate(data), {
    before: 3600000,
    change: 14400000,
    after: 18000000,
    estimate: 17914000,
    difference: 86000,
    pct: 400,
  });
  assert.equal(contractors.length, 6);
  assert.equal(projects.length, 12);
  for (const [i, c] of contractors.entries()) {
    for (const term of [c.id, "$2,400,000", "$3,000,000", "$200,000"])
      has(docs[c.code].pages[0], term);
    has(docs["34-0"].pages[2], c.id);
    has(docs["34-7"].pages[i], c.name);
  }
  for (const p of projects) has(docs["34-8"].pages[0], projectLine(p));
  for (const [, , , page, needle] of timeline) has(docs["34-0"].pages[page - 1], needle);
  const corrupt = structuredClone(data);
  corrupt.contractors[0].change = 12;
  assert.throws(() => calculate(corrupt));
  assert.throws(() => calculate({ ...data, contractors: [...contractors, contractors[0]] }));
});
test("search covers items, projects and vendors", () => {
  assert.equal(search(data, "Item 34")[0].id, "34");
  assert.equal(search(data, "Silverado").filter((a) => a.type === "Project").length, 3);
  assert.equal(search(data, "#S38H")[0].id, "S38H");
  assert.equal(search(data, "AECOM")[0].id, "34-1");
  assert.equal(search(data, "Dana Point").filter((a) => a.type === "Project").length, 2);
});
test("suggested questions link to matching pages, including ambiguous estimates", () => {
  for (const question of [
    ...prompts,
    "What explains the $86,000 difference?",
    "When can I submit public comment?",
    "Silverado",
    "Silverado bridge 0174",
    "Trabuco Canyon",
    "Dana Point",
    ...contractors.map((c) => "What changes for " + c.id + "?"),
  ]) {
    const result = quickAnswer(data, "34", question);
    assert.ok(result, question);
    for (const p of result.refs) has(docs[p.doc].pages[p.page - 1], p.needle);
  }
  assert.match(quickAnswer(data, "34", "Silverado").text, /3,158,000/);
  assert.match(quickAnswer(data, "34", "Silverado 0174").text, /1,507,000/);
  assert.match(
    quickAnswer(data, "34", "Has the county spent $18 million?").text,
    /do not establish/,
  );
  for (const a of items)
    for (const p of sourcePages(data, a, "public comment"))
      has(docs[p.doc].pages[p.page - 1], p.text);
});
test("only real quote and source pairs pass, including mixed valid and invalid citations", () => {
  const page = {
    id: "S1",
    doc: "34-0",
    page: 3,
    text: "These services will be authorized through individual task orders.",
  };
  const ok = { id: "S1", quote: "individual task orders" };
  const valid = verify({ answer: "See this.", proof: [ok] }, [page]);
  assert.equal(valid.refs[0].page, 3);
  for (const proof of [
    [],
    [{ ...ok, id: "S3" }],
    [ok, { ...ok, quote: "The county has spent the entire amount." }],
  ]) {
    assert.throws(() => verify({ answer: "Invalid", proof }, [page]));
  }
});
test("Tavily source filtering, retry, and independent figure checks", async () => {
  const events = [];
  const live = await tavily(data, item, q.question, "demo", async (url, options) => {
    const body = JSON.parse(options.body);
    events.push(body);
    assert.equal(options.headers.Authorization, "Bearer demo");
    if (url.endsWith("/search"))
      return Response.json({
        results: [
          {
            url: "https://oc.gov.invalid",
            content: "OC Loop bikeway Coyote Creek Channel in Buena Park is wonderful.",
          },
          {
            url: "https://oc.gov",
            content: "This announcement covers unrelated department matters.",
          },
        ],
      });
    return Response.json({
      results: body.urls
        .filter((u) => u !== docs["34-0"].url || body.extract_depth === "advanced")
        .map((u) => ({
          url: u,
          raw_content: Object.values(docs)
            .find((d) => d.url === u)
            .pages.join(" "),
        })),
    });
  });
  assert.equal(events.length, 3);
  assert.equal(events.at(-1).extract_depth, "advanced");
  assert.equal(live.sources.length, 3);
  assert.ok(live.checks.length === 3 && live.checks.every((c) => c.seen && c.excerpt));
});
test("an actual retrieved source reaches the Claude request and maps to its original URL (stubbed transport)", async () => {
  const events = [];
  const result = await investigate(
    data,
    q,
    { anthropic: "test", tavily: "test" },
    (e) => events.push(e),
    async (url, options) => {
      const body = JSON.parse(options.body);
      if (url.endsWith("/extract")) return Response.json({ results: [] });
      if (url.endsWith("/search"))
        return Response.json({
          results: [
            {
              url: "https://oc.gov/loop",
              title: "OC Loop",
              content: "The Coyote Creek Channel bikeway project is in Buena Park.",
            },
          ],
        });
      assert.equal(url, "https://api.anthropic.com/v1/messages");
      const input = JSON.parse(body.messages[0].content);
      assert.equal(input.arithmetic.after, 18000000);
      const source = input.sources.find((x) => x.title === "OC Loop");
      assert.ok(source);
      return Response.json({
        content: [
          {
            type: "text",
            text: JSON.stringify({
              answer: "One potential project is a bikeway.",
              proof: [{ id: source.id, quote: "Coyote Creek Channel bikeway project" }],
              question: "What comes next?",
            }),
          },
        ],
      });
    },
  );
  assert.equal(result.via, "Claude API");
  assert.equal(result.refs[0].url, "https://oc.gov/loop");
  assert.equal(result.follow, "What comes next?");
  assert.ok(events.some((e) => e.live));
});
test("provider failures, deleted entries and ungrounded answers fail safely", async () => {
  const fail = () => Response.json({}, { status: 401 });
  const bad = () =>
    Response.json({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            answer: "Nonsense",
            proof: [{ id: "S0", quote: "made up evidence in a report" }],
          }),
        },
      ],
    });
  for (const fetcher of [fail, bad]) {
    const result = await investigate(
      data,
      q,
      { anthropic: "demo", tavily: "demo" },
      () => {},
      fetcher,
    );
    assert.equal(result.via, "Local records");
    assert.ok(result.issues.length);
    assert.match(result.text, /6,000,000/);
  }
  const removed = await investigate(
    data,
    { id: "29", question: "when?" },
    { anthropic: "demo" },
    () => {},
    () => assert.fail("deleted proposal"),
  );
  assert.match(removed.text, /deleted/);
  assert.equal(removed.refs[0].doc, "board");
  await assert.rejects(investigate(data, { id: "-2", question: "Hello" }, {}, () => {}));
});

test("manual handoff verifies against actual source IDs, no credentials included", async () => {
  const response = await investigate(
    data,
    q,
    { tavily: "fake-secret" },
    () => {},
    () => Response.json({ results: [] }),
  );
  assert.ok(!JSON.stringify(response).includes("fake-secret"));
  const { prompt, pages } = response.handoff;
  const source = pages.find((s) => s.doc === "34-8");
  assert.ok(prompt.includes(source.text));
  const example = {
    answer: "Potential project.",
    proof: [{ id: source.id, quote: "OC Loop OPQ - Coyote Creek Channel" }],
    question: "What happens next?",
  };
  assert.equal(parseReply(JSON.stringify(example), pages).refs[0].doc, source.doc);
  example.proof[0].quote = "This was paid in full in advance";
  assert.throws(() => parseReply(JSON.stringify(example), pages));
});

test("the public guide answers the presentation question and supports manual citation checks", () => {
  const answer = investigateSaved(
    data,
    "34",
    "I drive my daughter to school on Silverado Canyon Road. Does Item 34 say if we’ll need a detour?",
  );
  assert.match(answer.text, /detour/);
  for (const ref of answer.refs) has(docs[ref.doc].pages[ref.page - 1], ref.needle);
  assert.match(answer.handoff.prompt, /Silverado Canyon/);
  assert.ok(answer.handoff.pages.some((page) => page.doc === "34-8"));
  assert.equal(investigateSaved(data, "29", "What changed?").handoff, undefined);
  assert.ok(investigateSaved(data, "34", "Unusual question").refs.length > 0);
});
