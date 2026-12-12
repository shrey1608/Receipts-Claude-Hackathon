import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
const base = process.env.RECEIPTS_URL || "http://127.0.0.1:4174";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  timezoneId: "America/Los_Angeles",
});
const loc = (s) => p.locator(s).first(),
  click = (s) => loc(s).click(),
  has = async (s, v) => assert.match(await loc(s).textContent(), v);
const close = () => p.keyboard.press("Escape"),
  tab = (t) => click("#tabs [data-tab=" + t + "]");
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(5000);
const fit = async () =>
  assert.ok(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth + 1 &&
        (!document.querySelector("dialog[open]") ||
          document.querySelector("dialog").scrollWidth <=
            document.querySelector("dialog").clientWidth + 1),
    ),
    "overflow at " + p.viewportSize().width,
  );
try {
  await p.goto(base, { waitUntil: "networkidle" });
  await has(".welcome h1", /near you/);
  await fit();
  assert.ok(await loc("#detail").isHidden());
  await click("#find");
  await p.fill("#find", "Silverado");
  await has("#results", /3 projects/);
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await has(".figure", /3,158,000/);
  await click(".localRow");
  await has("mark", /0177.*826,000/);
  await close();
  await click(".localStory [data-do=ask]");
  await has("#response", /3,158,000/);
  await click("#response [data-do=draft]");
  assert.match(await p.inputValue("#letter"), /3,158,000/);
  await close();
  await click("#neighborhood .explain summary");
  await click(".explain[open] [data-do=draft]");
  assert.equal(await p.inputValue("#focus"), "schedule");
  assert.match(await p.inputValue("#letter"), /Silverado/);
  await close();
  await click("[data-do=localmap]");
  await has("#counts", /3,158,000/);
  await p.goBack();
  await loc("#neighborhood").waitFor();
  await has(".figure", /3,158,000/);
  await click(".brand");
  await click(".shortcuts [data-id=dana-point]");
  await has(".figure", /882,000/);
  await click(".brand");
  await p.fill("#find", "Buena Park");
  await click(".go");
  await has(".figure", /6,000,000/);
  await click(".brand");
  await p.fill("#find", "No city like this");
  await has("#results", /couldn’t find/);
  await p.keyboard.press("Escape");
  assert.equal(await loc("#find").getAttribute("aria-expanded"), "false");
  await click(".featureActions [data-tab=overview]");
  await has("#hero h1", /14.4M/);
  console.log("PASS · search, grouped areas, keyboard, citations, contextual drafts, history");
  for (const path of ["/.env", "/server.mjs", "/tools/meeting.html", "/../.env"])
    assert.equal((await p.request.get(base + path)).status(), 404);
  const range = await p.request.get(base + "/papers/34-8.pdf", { headers: { Range: "bytes=0-3" } });
  assert.equal(range.status(), 206);
  assert.equal((await range.body()).toString(), "%PDF");
  assert.equal(
    (
      await p.request.post(base + "/api/investigate", { data: { id: "34", question: "test" } })
    ).status(),
    403,
  );
  assert.equal(
    (
      await p.request.post(base + "/api/investigate", {
        headers: { origin: base },
        data: { id: "wrong", question: "test" },
      })
    ).status(),
    400,
  );
  await click("[data-do=math]");
  await has(".math", /86,000/);
  await click("dialog [data-doc='34-8']");
  await has("mark", /17,914,000/);
  await click("dialog [data-do=back]");
  await has("#title", /math/);
  await close();
  assert.match(
    await (await p.request.get(base + "/meeting.ics")).text(),
    /DTSTART:20261215T173000Z/,
  );
  await click("[data-do=agenda]");
  await has("#agendaRows .count", /56/);
  await click("[data-group=changes]");
  await has("#agendaRows .count", /5/);
  await click("#agendaRows [data-id='29']");
  await has("#modal .problems", /deleted/);
  assert.equal(await p.locator("#modal [data-do=draft]").count(), 0);
  await click(".problems .proof");
  await has("mark", /29.\s+DELETED/);
  await close();
  await click("#hero [data-do=save]");
  await p.reload();
  await click("[data-do=saved]");
  await has("#agendaRows .count", /1 item/);
  await click("#agendaRows button");
  await click("#modal [data-do=save]");
  await click("[data-do=back]");
  await has("#agendaRows", /0 items/);
  await close();
  console.log("PASS · records, access controls, deleted entries, bookmarks");
  await tab("projects");
  assert.equal(await p.locator(".mapDot").count(), 10);
  await p.fill("#area", "Silverado");
  await has("#counts", /3,158,000/);
  await click(".mapDot.hot");
  await has("#modal p", /3,158,000/);
  await click("#modal [data-id='8']");
  await has("#selected", /0174/);
  await click("#selected .proof");
  await has("mark", /0174.*1,507,000/);
  await close();
  await p.fill("#area", "");
  await click("#projectRows [data-id='10']");
  await click("#selected .proof");
  await has("mark", /Trabuco.*1,507,000/);
  await close();
  await p.keyboard.press("Control+k");
  await p.fill("#query", "Coyote");
  await p.keyboard.press("Enter");
  await has("#selected", /6,000,000/);
  await click("#selected [data-do=draft]");
  assert.equal(await p.inputValue("#draftProj"), "9");
  await click("#personalize summary");
  await p.selectOption("#focus", "impact");
  await p.fill("#personal", "I cycle here on weekends.");
  assert.match(await p.inputValue("#letter"), /cycle here/);
  assert.match(await p.inputValue("#letter"), /disruptions/);
  await p.fill("#letter", "My own question about the trail.");
  await p.selectOption("#stance", "oppose");
  assert.equal(await p.inputValue("#letter"), "My own question about the trail.");
  assert.ok((await p.getAttribute("#email", "href")).startsWith("mailto:comments@cob.oc.gov"));
  await click("[data-do=regenerate]");
  assert.match(await p.inputValue("#letter"), /oppose/);
  await click("dialog [data-doc=board]");
  await has("mark", /comments@cob/);
  await click("[data-do=back]");
  assert.match(await p.inputValue("#letter"), /oppose/);
  await close();
  await tab("contractors");
  assert.equal(await p.locator(".vendorTable button").count(), 6);
  for (let i = 1; i < 7; i++) {
    await click(".vendor[data-id='34-" + i + "']");
    await click("dialog .proof");
    await has("mark", /2,400,000/);
    await click("[aria-label='Next page']");
    await has(".paperNav", /Page 2/);
    await close();
  }
  await tab("timeline");
  assert.equal(await p.locator(".event").count(), 5);
  await tab("records");
  assert.equal(await p.locator(".fileCard").count(), 9);
  console.log("PASS · all vendors, project matches, public comment and evidence navigation");
  await click("[data-do=export]");
  const download = async (selector) =>
    (await Promise.all([p.waitForEvent("download"), click(selector)]))[0];
  const csv = await download("[data-do=csv]");
  assert.equal(readFileSync(await csv.path(), "utf8").split("\r\n").length, 13);
  const html = await download("[data-do=download]");
  const out = readFileSync(await html.path(), "utf8");
  assert.ok(out.includes("$17,914,000") && !out.includes("cycle here"));
  if (process.env.EXPORT_PDF === "1") {
    mkdirSync("output/pdf", { recursive: true });
    const brief = await browser.newPage();
    await brief.setContent(out);
    await brief.pdf({
      path: "output/pdf/Receipts-brief.pdf",
      preferCSSPageSize: true,
      printBackground: true,
    });
  }
  await close();
  await tab("overview");
  await click("#hero [data-do=ask]");
  await click("[data-do=question]");
  await has("#response", /orders and paid invoices/);
  await click("#response .proof");
  await has("mark", /individual task orders/i);
  await click("[data-do=back]");
  // Simulated transport is scoped to this test page only.
  await p.route("**/api/investigate", async (route) => {
    const live = {
      checks: [{ label: "$18M", seen: true, excerpt: "$18 million", url: "https://oc.gov" }],
      sources: [
        { title: "Official site", text: "One project.", kind: "Extract", url: "https://oc.gov" },
      ],
    };
    const result = {
      ...live,
      via: "Claude API",
      text: "Example answer",
      follow: "When will the Board publish the invoices?",
      refs: [{ doc: "34-0", page: 3, needle: "individual task orders" }],
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: [{ stage: "Working" }, { live }, { result }]
        .map((e) => JSON.stringify(e) + "\n")
        .join(""),
    });
  });
  await click("#run");
  await has("#response .quotes", /individual task orders/);
  await click("summary.checkLine");
  await has(".fresh blockquote", /18 million/);
  await click("#response [data-do=draft]");
  assert.match(await p.inputValue("#letter"), /publish the invoices/);
  await close();
  await p.unroute("**/api/investigate");
  await p.route("**/api/investigate", async (route) => {
    const result = {
      via: "Local records",
      text: "Saved guide",
      refs: [],
      sources: [],
      checks: [],
      issues: ["Connect Claude"],
      handoff: {
        prompt: "Test packet",
        pages: [
          {
            id: "S1",
            doc: "34-0",
            page: 3,
            text: "through individual task orders based on project requirements",
          },
        ],
      },
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: JSON.stringify({ result }) + "\n",
    });
  });
  await click("#hero [data-do=ask]");
  await click("#run");
  await click("[data-do=handoff]");
  assert.equal(await p.inputValue("#packet"), "Test packet");
  const reply = {
    answer: "The record mentions task orders.",
    question: "What is the next task order?",
    proof: [{ id: "S1", quote: "a fabricated citation" }],
  };
  await p.fill("#pasted", JSON.stringify(reply));
  await click("[data-do=validate]");
  await has("#manualError", /Could not match/);
  reply.proof[0].quote = "individual task orders";
  await p.fill("#pasted", JSON.stringify(reply));
  await click("[data-do=validate]");
  await has("#response .kicker", /Imported reply/);
  await click("#response .proof");
  await has("mark", /individual task orders/);
  await close();
  await click("header [data-do=settings]");
  await p.fill("#anthropicKey", "test-only");
  await click("[data-do=connect]");
  assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes("test-only"));
  await p.reload();
  await click("header [data-do=settings]");
  assert.equal(await p.inputValue("#anthropicKey"), "");
  await close();
  console.log("PASS · HTML, CSV, simulated answer to comment, ephemeral keys");
  for (const width of [1280, 960, 768, 690, 480, 390, 320]) {
    await p.setViewportSize({ width, height: 810 });
    await fit();
    await click(".brand");
    await fit();
    for (const place of ["silverado-canyon", "coyote-creek", "dana-point"]) {
      await click(".shortcuts [data-id=" + place + "]");
      await fit();
      await click(".localRow");
      await fit();
      await close();
      await click(".brand");
    }
    await click(".featureActions [data-tab=overview]");
    await fit();
    for (const name of ["projects", "contractors", "timeline", "records", "overview"]) {
      await tab(name);
      await fit();
    }
    await click("[data-do=agenda]");
    await fit();
    await close();
    await click("#hero [data-do=draft]");
    await fit();
    await close();
    await click("#hero [data-do=ask]");
    await fit();
    await close();
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  await click(".brand");
  assert.equal(
    await loc(".welcome h1").evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await p.fill("#find", "Item 34");
  await p.keyboard.press("Enter");
  await loc("#hero").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS · reduced motion, eight viewport widths from 320 to 1440, zero browser exceptions",
  );
} finally {
  await browser.close();
}
