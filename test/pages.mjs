import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.RECEIPTS_PAGES_URL || "http://127.0.0.1:43980/app/";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (r) => {
      if (r.status() >= 400 || r.url().includes("/api/")) errors.push(r.url());
    });
    page.setDefaultTimeout(15000);
    await page.goto(base);
    await page.click(".shortcuts [data-id=silverado-canyon]");
    assert.match(await page.textContent(".figure"), /3,158,000/);
    await page.locator(".localRow").nth(1).click();
    assert.match(await page.textContent("mark"), /0174.*1,507,000/);
    const href = await page.getAttribute(".paperNav a", "href");
    assert.equal(new URL(href, base).pathname, new URL("papers/34-8.pdf", base).pathname);
    await page.keyboard.press("Escape");
    await page.click(".localStory [data-do=ask]");
    await page.fill("#question", "Does Silverado Canyon Road need a detour?");
    await page.click("#run");
    await page.waitForSelector("#response [data-do=handoff]");
    assert.match(await page.textContent("#response"), /detour plans/);
    await page.click("#response [data-do=handoff]");
    assert.match(await page.inputValue("#packet"), /Silverado Canyon Road/);
    await page.click("[data-do=back]");
    await page.click("#response [data-do=draft]");
    assert.match(await page.inputValue("#letter"), /detour/);
    await page.keyboard.press("Escape");
    await page.click("header [data-tab=projects]");
    await page.waitForSelector(".mapDot");
    assert.equal(await page.locator(".mapDot").count(), 10);
    await page.click("header [data-do=settings]");
    assert.match(await page.textContent("#modal"), /22 county documents/);
    assert.equal(await page.locator("#modal input").count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    await page.close();
    console.log("PASS · public guide, original PDF, questions, drafts and map at", width);
  }
} finally {
  await browser.close();
}
