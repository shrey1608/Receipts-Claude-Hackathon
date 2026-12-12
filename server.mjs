import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { statSync, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { assets } from "./assets.mjs";
import { investigate } from "./investigate.mjs";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const data = JSON.parse(assets.get("/records.json"));
const types = {
  webp: "image/webp",
  ics: "text/calendar; charset=utf-8",
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  svg: "image/svg+xml",
  json: "application/json",
  woff2: "font/woff2",
  pdf: "application/pdf",
  txt: "text/plain",
};
const envCache = new Map();
async function localEnv(path) {
  try {
    if (!existsSync(path)) return {};
    const stat = statSync(path),
      old = envCache.get(path);
    if (old?.time === stat.mtimeMs) return old.value;
    const value = readFile(path, "utf8")
      .then(parseEnv)
      .catch(() => {
        envCache.delete(path);
        return {};
      });
    envCache.set(path, { time: stat.mtimeMs, value });
    return value;
  } catch {
    return {};
  }
}
async function credentials() {
  const local = await localEnv(".env");
  const env = { ...local, ...process.env };
  return {
    tavily: env.TAVILY_API_KEY,
    anthropic: env.ANTHROPIC_API_KEY,
    model: env.ANTHROPIC_MODEL,
    cli: env.RECEIPTS_CLAUDE_CLI === "1",
  };
}
const port = Number(process.env.PORT) || 4174;
credentials();
let busy = false;
createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'; form-action 'none'; object-src 'self'",
  );
  const fail = (status, error) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify({ error }));
  };
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host))
    return fail(403, "Loopback access only.");
  const path = req.url.split("?")[0];
  try {
    if (path.startsWith("/api/")) {
      res.setHeader("Cache-Control", "no-store");
      const config = await credentials();
      if (req.method === "GET" && path === "/api/status") {
        res.setHeader("Content-Type", "application/json");
        return res.end(
          JSON.stringify({
            anthropic: !!config.anthropic,
            tavily: !!config.tavily,
            cli: config.cli,
          }),
        );
      }
      if (path !== "/api/investigate" || req.method !== "POST") return fail(404, "No route.");
      if (
        req.headers.origin !== "http://" + req.headers.host ||
        req.headers["content-type"] !== "application/json"
      )
        return fail(403, "Open the app locally.");
      if (busy) return fail(429, "A source check is in progress. Try again when it finishes.");
      let body = "";
      for await (const part of req) {
        body += part;
        if (body.length > 5200) return fail(413, "Request is too large.");
      }
      const { id, question, keys } = JSON.parse(body);
      if (
        !data.items.some((a) => a.id === id) ||
        typeof question !== "string" ||
        !question.trim() ||
        question.length > 400
      )
        return fail(400, "Select a valid agenda item and enter a short question.");
      for (const key of ["tavily", "anthropic"])
        if (typeof keys?.[key] === "string" && keys[key].trim()) config[key] = keys[key].trim();
      if (keys?.cli === true) config.cli = true;
      if (busy) return fail(429, "Another check is in progress.");
      busy = true;
      res.writeHead(200, { "content-type": "application/x-ndjson" });
      const send = (x) => res.write(JSON.stringify(x) + "\n");
      try {
        send({ result: await investigate(data, { id, question }, config, send) });
      } catch {
        send({ error: "The check was interrupted. The saved documents are available." });
      } finally {
        busy = false;
        res.end();
      }
      return;
    }
    const url = path === "/" ? "/index.html" : path;
    const file = assets.get(url);
    if (!file || !["GET", "HEAD"].includes(req.method)) return fail(404, "No file.");
    res.setHeader("Content-Type", types[url.split(".").at(-1)] || "application/octet-stream");
    res.setHeader("Cache-Control", "no-cache");
    if (url.endsWith(".pdf")) {
      res.setHeader("Content-Disposition", 'inline; filename="OC-' + url.split("/").pop() + '"');
      res.setHeader("Accept-Ranges", "bytes");
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
      if (range) {
        const start = +range[1],
          end = range[2] ? Math.min(+range[2], file.length - 1) : file.length - 1;
        if (start > end) {
          res.writeHead(416);
          return res.end();
        }
        res.writeHead(206, {
          "Content-Range": "bytes " + start + "-" + end + "/" + file.length,
          "Content-Length": end - start + 1,
        });
        return res.end(file.subarray(start, end + 1));
      }
    }
    res.setHeader("Content-Length", file.length);
    res.end(file);
  } catch {
    if (!res.headersSent) fail(400, "Could not read request.");
    else res.end();
  }
}).listen(port, "127.0.0.1", () => console.log("Receipts · http://127.0.0.1:" + port));
