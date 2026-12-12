import { spawn } from "node:child_process";
import { mkdtempSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { quickAnswer, normalize, itemName, isDeleted, parseReply } from "./public/model.js";
import { compact, bestPassage, system, researchPacket, savedAnswer } from "./public/packet.js";
const domains = [
  "oc.gov",
  "ocgov.com",
  "ocpublicworks.com",
  "ochealthinfo.com",
  "octa.net",
  "oclandfills.com",
];
function allowed(u) {
  try {
    const x = new URL(u);
    return (
      x.protocol === "https:" &&
      !x.username &&
      !x.password &&
      domains.some((d) => x.hostname === d || x.hostname.endsWith("." + d))
    );
  } catch {
    return false;
  }
}
async function post(url, headers, body, timeout, fetcher) {
  const r = await fetcher(url, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
    signal: AbortSignal.timeout(timeout),
    redirect: "error",
  });
  if (!r.ok)
    throw new Error(
      [401, 403].includes(r.status)
        ? "key rejected"
        : r.status === 429
          ? "rate limit"
          : "HTTP " + r.status,
    );
  return r.json();
}
export async function tavily(data, a, question, key, fetcher = fetch) {
  const urls =
    a.id === "34"
      ? ["34-0", "34-8", "34-7"].map((k) => data.docs[k].url)
      : [...new Set([a.files[0]?.url || a.url, a.url])];
  const query = (
    a.id === "34"
      ? /coyote|loop/i.test(question)
        ? "Orange County OC Loop Segments OPQ Coyote Creek Channel bikeway project Buena Park"
        : /silverado/i.test(question)
          ? "Orange County Public Works Silverado Canyon Road Bridge 55C-0175 replacement"
          : "Orange County Public Works 2026 construction management inspection capital improvement program May 19"
      : "Orange County California 2026 Board of Supervisors " + itemName(a) + " " + question
  ).slice(0, 390);
  const call = (name, body) =>
    post(
      "https://api.tavily.com/" + name,
      { Authorization: "Bearer " + key },
      body,
      20000,
      fetcher,
    );
  const pair = await Promise.allSettled([
    call("search", {
      query,
      include_domains: domains,
      max_results: 5,
      search_depth: "basic",
      include_raw_content: false,
    }),
    call("extract", { urls, extract_depth: "basic", format: "text", timeout: 15 }),
  ]);
  const extracted = pair[1].value?.results || [];
  const missing = urls.filter(
    (u) => !extracted.some((p) => p.url === u && p.raw_content?.length > 35),
  );
  if (missing.length && pair[1].status === "fulfilled") {
    try {
      const second = await call("extract", {
        urls: missing,
        extract_depth: "advanced",
        format: "markdown",
        timeout: 15,
      });
      extracted.push(...(second.results || []));
    } catch {}
  }
  const rows = [],
    seen = new Set();
  for (const i of [1, 0])
    for (const page of i ? extracted : pair[0].value?.results || []) {
      const text = compact(page.raw_content || page.content || "");
      if (text.length < 35 || !allowed(page.url) || seen.has(page.url)) continue;
      seen.add(page.url);
      if (!i) {
        const body = normalize((page.title || "") + " " + text);
        const terms = normalize(query)
          .split(" ")
          .filter(
            (w) =>
              w.length >= 5 &&
              !["california", "orange", "county", "board", "supervisors", "public"].includes(w),
          );
        if (new Set(terms.filter((w) => body.includes(w))).size < 2) continue;
      }
      const doc = Object.values(data.docs).find((d) => d.url === page.url);
      rows.push({
        url: page.url,
        title:
          doc?.name ||
          (page.title && !page.title.startsWith("http") ? page.title : new URL(page.url).hostname),
        kind: i ? "Extract" : "Search",
        text: bestPassage(text, question),
        full: text,
      });
    }
  const checks = [];
  if (a.id === "34") {
    const test = (id, pattern, label) => {
      const page = rows.find((r) => r.url === data.docs[id].url && r.kind === "Extract");
      const hit = page?.full.match(pattern);
      checks.push({
        label,
        url: data.docs[id].url,
        seen: !!hit,
        available: !!page,
        excerpt: hit
          ? page.full.slice(Math.max(0, hit.index - 65), hit.index + hit[0].length + 65)
          : "",
      });
    };
    test("34-0", /\$18\s*million\b|\$18,000,000\b/i, "$18M proposed limit");
    test("34-8", /\b17,914,000\b/, "$17,914,000 in estimates");
    test("34-7", /\$3,000,000\b/, "$3M per contract");
  }
  return {
    sources: rows.map(({ full, ...d }) => d),
    checks,
    issues: pair.flatMap((v, i) =>
      v.status === "rejected" ? [(i ? "Extract" : "Search") + " could not finish."] : [],
    ),
  };
}
const schema = {
  type: "object",
  additionalProperties: false,
  required: ["answer", "proof", "question"],
  properties: {
    answer: { type: "string" },
    question: { type: "string" },
    proof: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "quote"],
        properties: { id: { type: "string" }, quote: { type: "string" } },
      },
    },
  },
};
function viaCLI(input) {
  return new Promise((resolve, reject) => {
    const cwd = mkdtempSync(join(tmpdir(), "receipts-"));
    const proc = spawn(
      "claude",
      [
        "-p",
        "--tools",
        "",
        "--no-session-persistence",
        "--strict-mcp-config",
        "--setting-sources",
        "",
        "--output-format",
        "json",
        "--model",
        "haiku",
        "--effort",
        "low",
        "--system-prompt",
        system,
      ],
      {
        cwd,
        env: { PATH: process.env.PATH, HOME: process.env.HOME, LANG: "en_US.UTF-8" },
        stdio: ["pipe", "pipe", "ignore"],
        timeout: 42000,
      },
    );
    let buf = "";
    proc.stdout.on("data", (x) => {
      buf += x;
      if (buf.length > 300000) proc.kill();
    });
    proc.stdin.on("error", () => {});
    proc.stdin.end(input);
    proc.on("error", () => reject(Error("Claude Code is unavailable.")));
    proc.on("close", () => {
      try {
        rmdirSync(cwd);
      } catch {}
      try {
        const out = JSON.parse(buf);
        if (out.is_error || !out.result) throw Error();
        resolve(out.result);
      } catch {
        reject(Error("Sign in to Claude Code or add an Anthropic key."));
      }
    });
  });
}
export async function investigate(data, req, config, send, fetcher = fetch) {
  const a = data.items.find((x) => x.id === req.id),
    q = compact(req.question || "");
  if (!a || !q || q.length > 400)
    throw Error("Select an agenda item and ask a question of 1–400 characters.");
  const base = quickAnswer(data, a.id, q);
  let live = { sources: [], checks: [], issues: [] };
  if (config.tavily) {
    send({ stage: "Tavily is searching local agencies and reading the meeting packet…" });
    live = await tavily(data, a, q, config.tavily, fetcher);
    if (!live.sources.length)
      live.issues.push("Tavily returned no usable pages. Showing the saved packet.");
  } else live.issues.push("Add a Tavily key to refresh local sources.");
  send({ live });
  const { pages, input } = researchPacket(data, a, q, live.sources);
  let via = "Local records",
    result;
  if (isDeleted(data, a)) {
    result = base;
  } else if (config.anthropic || config.cli) {
    try {
      send({ stage: "Claude is comparing the records and finding supporting passages…" });
      let raw;
      if (config.anthropic) {
        const out = await post(
          "https://api.anthropic.com/v1/messages",
          { "x-api-key": config.anthropic, "anthropic-version": "2023-06-01" },
          {
            model: config.model || "claude-sonnet-4-6",
            max_tokens: 1250,
            system,
            messages: [{ role: "user", content: input }],
            output_config: { format: { type: "json_schema", schema } },
          },
          48000,
          fetcher,
        );
        raw = out.content.find((x) => x.type === "text").text;
      } else raw = await viaCLI(input);
      result = parseReply(raw, pages);
      via = config.anthropic ? "Claude API" : "Claude Code";
    } catch (e) {
      live.issues.push(
        e.message === "No verifiable excerpt"
          ? "Claude’s citations could not be matched. Showing the saved packet."
          : config.anthropic
            ? "Claude API did not return a usable answer. Check the key and credits."
            : "Claude Code could not answer. Sign in or add an API key.",
      );
    }
  } else live.issues.push("Connect Claude to interpret a custom question.");
  if (!result) result = base || savedAnswer(data, a, q);
  const handoff =
    via === "Local records" && !isDeleted(data, a)
      ? { prompt: system + "\n\n" + input, pages }
      : undefined;
  return { via, ...result, ...live, handoff, checked: new Date().toISOString() };
}
