// Hosted research uses only the credentials supplied for the current request.
export default function status(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.statusCode = 405;
    return res.end(JSON.stringify({ error: "Use GET." }));
  }
  res.end(JSON.stringify({ hosted: true, anthropic: false, tavily: false, cli: false }));
}
