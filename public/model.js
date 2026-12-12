// The totals are computed from the six amendments and the 12 rows in Attachment H.
export const usd = (n) => "$" + n.toLocaleString("en-US");
export const short = (n) =>
  n >= 1000000
    ? "$" + Number((n / 1e6).toFixed(3)) + "M"
    : n >= 1000
      ? "$" + Number((n / 1000).toFixed(1)) + "K"
      : usd(n);
export function calculate(data) {
  const sum = (list, k) => list.reduce((t, r) => t + r[k], 0),
    c = data.contractors,
    p = data.projects;
  if (
    !c.length ||
    c.some((r) => r.before + r.change !== r.after) ||
    new Set(c.map((r) => r.id)).size !== c.length
  )
    throw Error("Contract totals cannot be reconciled");
  const before = sum(c, "before"),
    change = sum(c, "change"),
    after = sum(c, "after"),
    estimate = sum(p, "amount");
  return {
    before,
    change,
    after,
    estimate,
    difference: after - estimate,
    pct: Math.round((100 * change) / before),
  };
}
export const headlines = {
  34: "Construction management & inspection",
  19: "Housing funding strategy for 2027–31",
  29: "Behavioral health administration",
  32: "New emergency operations center",
  33: "County elevator maintenance",
  35: "Pavement maintenance contracts",
  36: "Landfill engineering services",
  37: "Youth reentry and mentoring services",
  38: "Education services for foster youth",
  S38E: "Planning for the 2028 Olympic Games",
  S38G: "Airport name change in county ordinances",
  S38H: "Costa Mesa warehouse purchase",
  S38N: "Shelter diversion in District 4",
};
export const itemName = (a) =>
  headlines[a.id] ||
  a.title.split(";")[0].slice(0, 112) + (a.title.split(";")[0].length > 112 ? "…" : "");
export function agendaEntry(data, item) {
  const page = data.docs.board.pages[item.page - 1];
  const lines = page.split("\n");
  const start = lines.findIndex((s) =>
    s
      .trimStart()
      .replace(/\s+\./, ".")
      .startsWith(item.id + "."),
  );
  if (start === -1) throw Error("Missing agenda entry " + item.id);
  const entry = lines.slice(start);
  const end = entry.findIndex(
    (s, i) => i > 0 && /^\s*(?:[A-Z]*\d+[A-Z]*\s*\.\s|AGENDA - BOARD OF)/.test(s),
  );
  return entry
    .slice(0, end < 0 ? entry.length : end)
    .join("\n")
    .trim();
}
export function isDeleted(data, item) {
  return /^\S+\.\s+DELETED\b/.test(agendaEntry(data, item));
}
export function packetFlag(data, item) {
  const entry = agendaEntry(data, item);
  return isDeleted(data, item)
    ? "Deleted from agenda"
    : /REVISED TITLE TO READ/.test(entry)
      ? "Revised title"
      : "";
}
export const projectLine = (p) => p.name + " " + usd(p.amount);
export const citation = (doc, page, needle = "") => ({ doc, page, needle });
export const timeline = [
  [
    "Jun 26, 2025",
    "County invited firms to qualify",
    "OC Public Works received 28 submissions. Five did not meet the requirements.",
    2,
    "June 26, 2025",
  ],
  [
    "Jan 13, 2026",
    "Six contracts began",
    "The original three-year contracts limited each firm to $200,000 a year, or $600,000 over the term.",
    2,
    "January 13, 2026",
  ],
  [
    "May 19, 2026",
    "Board approved the capital plan",
    "The seven-year capital plan includes projects that could use these management and inspection services.",
    2,
    "May 19, 2026",
  ],
  [
    "Dec 15, 2026",
    "Board to consider the increase",
    "Item 34 asks supervisors to authorize six amendments. Approval and individual work orders are separate decisions.",
    3,
    "$18 million",
  ],
  [
    "Jan 12, 2029",
    "Scheduled end of the contracts",
    "The proposal would leave the existing end date in place.",
    3,
    "January 12, 2029",
  ],
];
export const prompts = [
  "Has the county spent $18 million?",
  "What would the $6M for Coyote Creek cover?",
  "Why increase the limits by 400%?",
  "Which contractors could receive work?",
  "Who would pay for this?",
];
export const normalize = (x) =>
  String(x)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const hit = (s, q) =>
  normalize(q)
    .split(" ")
    .every((w) => normalize(s).includes(w));
export function search(data, q) {
  q = q.trim().replace(/^(?:item\s*|#)(?=\w)/i, "");
  const list = [];
  if (!q) return list;
  for (const a of data.items)
    if (a.id.toLowerCase() === q.toLowerCase())
      list.push({
        type: "Item",
        id: a.id,
        name: itemName(a),
        desc: isDeleted(data, a) ? "Deleted from agenda" : "December 15 board agenda",
      });
  for (const p of data.projects)
    if (hit(p.name + " " + p.area + " " + p.label + " " + usd(p.amount) + " " + short(p.amount), q))
      list.push({
        type: "Project",
        id: p.id,
        name: p.name,
        desc: p.area + " · " + usd(p.amount) + " estimated",
      });
  for (const c of data.contractors)
    if (hit([c.id, c.name, c.area, ...c.subs].join(" "), q))
      list.push({ type: "Contract", id: c.code, name: c.name, desc: c.id + " · " + c.area });
  for (const a of data.items)
    if (
      hit(a.title + " " + itemName(a) + " " + a.id, q) &&
      !list.some((x) => x.type === "Item" && x.id === a.id)
    )
      list.push({
        type: "Item",
        id: a.id,
        name: itemName(a),
        desc: isDeleted(data, a) ? "Deleted from agenda" : "December 15 board agenda",
      });
  return list;
}
export function quickAnswer(data, id, query) {
  const a = data.items.find((i) => i.id === id),
    t = calculate(data);
  const q = normalize(query),
    ref = (p, n) => citation("34-0", p, n),
    doc = (code) => citation(code, 1);
  if (!a) return null;
  const make = (text, ...refs) => ({ text, refs });
  if (isDeleted(data, a))
    return make(
      "The final agenda marks Item " +
        id +
        " as deleted. The original staff report is retained for context. Check the county’s updated agenda before planning to speak.",
      citation("board", a.page, id + ". DELETED"),
    );
  if (id === "34") {
    if (/\b(detours?|road closures?|closed roads?)\b/.test(q) && /silverado|017[457]/.test(q)) {
      return {
        ...make(
          "The county lists three possible bridge replacements along Silverado Canyon Road. Item 34 covers management and inspection services. The packet gives no road closure dates or detour plans for those bridges.",
          citation("34-8", 1, "Silverado Canyon Road Bridge"),
          ref(3, "individual task orders"),
        ),
        follow: "If a detour is needed, how far in advance will families hear about it?",
      };
    }
    const bridge = /\b017[457]\b/.exec(q)?.[0];
    const p =
      (bridge && data.projects.find((p) => p.name.includes(bridge))) ||
      data.projects.find((p) => q.includes(normalize(p.name)) || q.includes(normalize(p.area))) ||
      data.projects.find((p) => q.includes(normalize(p.label))) ||
      (/coyote|oc loop/.test(q) ? data.projects.find((p) => p.id === 9) : null);
    if (/dana point/.test(q) && !/dock|harbor|beach/.test(q))
      return make(
        "The Dana Point dock replacement and Capistrano Beach adaptation total $882,000 in estimated oversight services across two potential projects.",
        citation("34-8", 1, "Dana Point Dock Replacement"),
      );
    if (/silverado/.test(q) && !/(017[457])/.test(q))
      return make(
        "Three Silverado Canyon bridge projects together account for " +
          usd(
            data.projects
              .filter((p) => p.area === "Silverado Canyon")
              .reduce((n, p) => n + p.amount, 0),
          ) +
          " in estimated management and inspection services. The estimates do not assign work to a contractor.",
        citation("34-8", 1, "Silverado"),
      );
    if (p)
      return make(
        p.name +
          " has a " +
          usd(p.amount) +
          " estimate for managing construction and inspecting work. This is only one possible project. The attachment does not specify a contractor or the total construction budget.",
        citation("34-8", 1, projectLine(p)),
        ref(3, "individual task orders"),
      );
    if (/spent|paid|payments|spending|actual|waste|received|payout|expense|invoice/.test(q))
      return make(
        "The records do not establish how much has been paid. " +
          short(t.after) +
          " is the combined ceiling if all six amendments are approved. Public Works would issue individual task orders as work is needed. To verify spending, ask for the orders and paid invoices.",
        ref(3, "individual task orders"),
      );
    if (/fund|tax|who.*pay|pay for|paying|source of money/.test(q))
      return make(
        "Public Works lists an even split between the road and flood capital improvement funds. The staff report does not break that split down by individual project.",
        ref(4, "50%"),
      );
    if (!/gap|difference|86 ?000|86k/.test(q) && /why|400|justify|reason|increase/.test(q))
      return make(
        "Public Works says the existing annual caps would fall short of its capital plan. It estimates " +
          usd(t.estimate) +
          " in upcoming services. The proposal would increase the total ceiling by " +
          usd(t.change) +
          " and leave the January 2029 end date in place.",
        ref(3, "insufficient"),
        citation("34-8", 1, usd(t.estimate)),
      );
    if (/gap|difference|86 ?000|86k/.test(q))
      return make(
        "The six proposed limits add up to " +
          usd(t.after) +
          ". The project estimates add up to " +
          usd(t.estimate) +
          ", a difference of " +
          usd(t.difference) +
          ". The list is provisional. That difference does not establish savings or unaccounted spending.",
        ref(3, "$18 million"),
        citation("34-8", 1, usd(t.estimate)),
      );
    const c = data.contractors.find(
      (c) =>
        q.includes(normalize(c.id)) ||
        (" " + q + " ").includes(" " + normalize(c.name.split(" ")[0]) + " "),
    );
    if (c)
      return make(
        c.name +
          " has an existing ceiling of " +
          usd(c.before) +
          ". The proposed change of " +
          usd(c.change) +
          " raises that limit to " +
          usd(c.after) +
          ". Actual assignments and payments are not specified.",
        citation(c.code, 1, "$2,400,000"),
        citation("34-7", data.contractors.indexOf(c) + 1, "SUBCONTRACTORS"),
      );
    if (/contractor|companies|vendors|firms|who|bids/.test(q))
      return make(
        "The proposed limits apply to " +
          data.contractors.map((c) => c.name.replace(", Inc.", "")).join(", ") +
          ". Each could receive up to $3M in assignments over the contract term. The county has not allocated specific projects in this proposal.",
        ref(3, "AECOM"),
        doc("34-7"),
      );
    if (/project|largest|where|estimate|breakdown/.test(q))
      return make(
        "Attachment H lists 12 potential projects totaling " +
          usd(t.estimate) +
          " for management and inspection. The largest is the OC Loop at Coyote Creek, estimated at $6M. The list does not represent signed work orders.",
        citation("34-8", 1, "$6,000,000"),
      );
  }
  if (/meeting|public comment|speak|submit|when.*(vote|board)/.test(q))
    return make(
      "The meeting is scheduled for 9:30 AM Pacific on December 15, 2026, at 400 W. Civic Center Drive in Santa Ana. The speaker portal opens an hour before the meeting. Email written comments before the meeting begins for inclusion in the public record.",
      citation("board", 1, "9:30"),
      citation("board", 2, "comments@"),
    );
  return null;
}

export function verify(result, pages) {
  if (!Array.isArray(result?.proof)) throw Error("No verifiable excerpt");
  const clean = (t) =>
    String(t).trim().replace(/\s+/g, " ").toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  const match = result?.proof
    ?.flatMap((p) => {
      const source = pages.find((r) => r.id === p?.id);
      if (
        !source ||
        typeof p.quote !== "string" ||
        p.quote.trim().length < 15 ||
        p.quote.length > 250 ||
        !clean(source.text).includes(clean(p.quote))
      )
        return [];
      return [
        {
          doc: source.doc,
          page: source.page,
          url: source.url,
          title: source.title,
          needle: p.quote,
        },
      ];
    })
    .slice(0, 3);
  if (
    !match?.length ||
    match.length !== result.proof.length ||
    typeof result.answer !== "string" ||
    !result.answer.trim()
  )
    throw Error("No verifiable excerpt");
  return {
    text: result.answer.slice(0, 950),
    refs: match,
    follow: typeof result.question === "string" ? result.question.slice(0, 260) : "",
  };
}

export function parseReply(raw, pages) {
  const text = raw
    .trim()
    .replace(/^\x60{3}(?:json)?/i, "")
    .replace(/\x60{3}\s*$/, "");
  return verify(JSON.parse(text), pages);
}
