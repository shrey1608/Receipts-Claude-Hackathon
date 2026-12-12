import { readFileSync } from "node:fs";
import { join } from "node:path";
import { investigate } from "../investigate.mjs";

const records = JSON.parse(readFileSync(join(process.cwd(), "public", "records.json"), "utf8"));

export default async function research(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const fail = (status, error) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error }));
  };

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(405, "Use POST.");
  }
  const { host, origin } = req.headers;
  if (!host || origin !== "https://" + host) return fail(403, "Open the app to ask a question.");
  if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json")
    return fail(415, "Send a JSON request.");
  if (Number(req.headers["content-length"]) > 5200) return fail(413, "Request is too large.");

  let body;
  try {
    // Vercel's Node runtime provides a parsed JSON body.
    body = req.body;
    if (Buffer.byteLength(JSON.stringify(body)) > 5200) return fail(413, "Request is too large.");
  } catch {
    return fail(400, "Could not read request.");
  }
  const { id, question, keys } = body ?? {};
  if (
    !records.items.some((a) => a.id === id) ||
    typeof question !== "string" ||
    !question.trim() ||
    question.length > 400
  )
    return fail(400, "Select a valid agenda item and enter a short question.");

  // Never forward arbitrary client settings or enable the local Claude Code process.
  const config = { cli: false };
  for (const name of ["tavily", "anthropic"]) {
    if (typeof keys?.[name] === "string") config[name] = keys[name].trim();
  }

  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  const send = (event) => res.write(JSON.stringify(event) + "\n");
  try {
    const result = await investigate(records, { id, question }, config, send);
    send({ result });
  } catch {
    send({ error: "The check was interrupted. The saved documents are available." });
  } finally {
    res.end();
  }
}
