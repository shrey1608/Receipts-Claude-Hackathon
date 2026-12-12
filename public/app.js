import { places, friendly, localMatches } from "./places.js";
import {
  usd,
  short,
  calculate,
  itemName,
  timeline,
  prompts,
  search,
  normalize,
  quickAnswer,
  isDeleted,
  packetFlag,
  agendaEntry,
  projectLine,
  parseReply,
} from "./model.js";
import { projectMap } from "./map.js";
import { investigateSaved } from "./packet.js";
const staticEdition = document.documentElement.hasAttribute("data-static");
const $ = (s) => document.querySelector(s);
const x = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" class="icon" aria-hidden="true"><use href="./icons.svg#${name}"/></svg>`;
document.querySelectorAll("[data-icon]").forEach((e) => (e.outerHTML = icon(e.dataset.icon)));
const [data, geo] = await Promise.all(
  ["records", "geography"].map((n) => fetch("./" + n + ".json").then((r) => r.json())),
);
const { projects, contractors, items, docs } = data,
  T = calculate(data),
  featured = items.find((i) => i.id === "34");
const flags = Object.fromEntries(items.map((a) => [a.id, packetFlag(data, a)]));
const dia = $("#modal");
const read = (name, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(name)) ?? fallback;
  } catch {
    return fallback;
  }
};
const persist = (name, val) => {
  try {
    localStorage.setItem(name, JSON.stringify(val));
    return true;
  } catch {
    return false;
  }
};
let saved = read("receipts-oc-saved", []),
  answers = {},
  keys = {},
  selected = 9,
  tab = "overview",
  filter = "",
  sort = "amount",
  busy = false,
  toastTimer,
  activePaper,
  stack = [];
let focusBefore = null,
  group = "all";
const btn = (act, label, cls = "", attrs = "") =>
  `<button class="${cls}" data-do="${act}" ${attrs}>${label}</button>`;
const link = (url, label, cls = "link") =>
  `<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${x(url)}">${label} ${icon("arrow-up-right", 15)}</a>`;
const recordName = (code) =>
  code === "board"
    ? "Meeting agenda"
    : code.endsWith("-0")
      ? "Staff report · Item " + code.split("-")[0]
      : docs[code].name.split(/ - | – /)[0];
const proof = (doc, page = 1, needle = "", label = "") =>
  btn(
    "proof",
    (label || recordName(doc) + " · p. " + page) + " " + icon("arrow-up-right", 14),
    "proof",
    `data-doc="${doc}" data-page="${page}" data-find="${x(needle)}"`,
  );
const source34 = (pg, find = "", name = "") =>
  proof("34-0", pg, find, name || "Staff report · p. " + pg);
const draftBtn = (id = "34", p = "") =>
  btn(
    "draft",
    icon("pen-line") + "Draft public comment",
    "btn outline",
    `data-id="${id}" data-project="${p}"`,
  );
const askBtn = (id = "34", question = "", label = "Investigate") =>
  btn("ask", icon("sparkles") + label, "btn dark", `data-id="${id}" data-q="${x(question)}"`);
const toggleSave = (id = "34", name = "Save item") =>
  btn(
    "save",
    icon(saved.includes(id) ? "bookmark-check" : "bookmark", 19),
    saved.includes(id) ? "iconButton saved" : "iconButton",
    `data-id="${id}" aria-label="${saved.includes(id) ? "Remove from saved" : name}" aria-pressed="${saved.includes(id)}" title="${saved.includes(id) ? "Saved" : "Save"}"`,
  );
const allsum = (arr) => arr.reduce((s, p) => s + p.amount, 0);
const pName = (p) => friendly[p.id] || p.name;
const titleFor = (id) => itemName(items.find((a) => a.id === id));
const stateTitle = (s) => (s.length > 76 ? s.slice(0, 76) + "…" : s);
function toast(text) {
  const target = dia.open ? $("#dialogStatus") : $("#notice");
  if (!target) return;
  clearTimeout(toastTimer);
  document.querySelectorAll(".showToast").forEach((e) => e.classList.remove("showToast"));
  target.textContent = text;
  target.classList.add("showToast");
  toastTimer = setTimeout(() => target.classList.remove("showToast"), 3000);
}
function show(title, eyebrow, content, kind = "", keep = false) {
  if (!dia.open) {
    focusBefore = document.activeElement;
    stack = [];
  } else if (!keep) {
    const old = $("#panel").firstElementChild;
    if (old)
      stack.push({ node: old, scroll: dia.scrollTop, kind: dia.className, paper: activePaper });
  }
  dia.className = kind;
  $("#panel").innerHTML =
    `<div class="inside"><div class="dialogTop">${stack.length ? btn("back", icon("chevron-left", 17) + "Back", "back") : `<span class="kicker">${eyebrow}</span>`}${btn("close", icon("x", 21), "iconButton", 'aria-label="Close"')}</div>
 ${stack.length ? `<div class="kicker">${eyebrow}</div>` : ""}<h2 id="title" tabindex="-1">${x(title)}</h2>${content}<div id="dialogStatus" role="status"></div></div>`;
  if (!dia.open) dia.showModal();
  dia.scrollTop = 0;
  $("#title").focus({ preventScroll: true });
}
function close() {
  dia.close();
  stack = [];
  $("#panel").replaceChildren();
  focusBefore?.focus?.({ preventScroll: true });
}
function back() {
  if (!stack.length) return close();
  const old = stack.pop();
  dia.className = old.kind;
  $("#panel").replaceChildren(old.node);
  activePaper = old.paper;
  dia.scrollTop = old.scroll;
  $("#title").focus({ preventScroll: true });
}
function renderHero() {
  const barcode = Array.from(
    { length: 49 },
    (_, i) =>
      `<b style="width:${1 + (((i * 17) % 7) % 4)}px;margin-right:${1 + (((i * 13) % 9) % 3)}px"></b>`,
  ).join("");
  $("#hero").innerHTML = `
 <div class="lead">
  <div class="meta"><span class="tag"><b></b>Proposed</span> Dec 15, 2026 ${toggleSave()}</div>
  <h1>A <em>${short(T.change)}</em> increase in contract limits</h1>
  <p>The county wants to raise the limit on six contracts for managing and inspecting construction. The vote would set a maximum. Each job still needs a separate order.</p>
  <div class="actions">${askBtn("34", "", "Ask Receipts")}${draftBtn()}</div>
  </div>
 <div class="billPaper">
 <div class="ticketWrap"><div class="tape"></div>
 <div class="ticket">
   <div class="receiptHead">${icon("landmark", 23)}<span>COUNTY OF ORANGE</span></div>
   <div class="ticketMeta">PUBLIC WORKS &nbsp;·&nbsp; ITEM #34</div>
   <div class="receiptLine"><span>Current limit<span class="unit">6 × $600,000</span></span><b>${usd(T.before)}</b></div>
   <div class="receiptLine gain"><span>Proposed increase<span class="unit">6 × $2,400,000</span></span><b>+${usd(T.change)}</b></div>
   <div class="receiptTotal"><span>IF APPROVED</span><strong>${usd(T.after)}</strong></div>
   <div class="ticketFoot"><div><div class="barcode">${barcode}</div><small>OC · 2026 · 26001845</small></div>
   <span class="stamp">PROPOSED</span></div>
 </div></div><div class="mathLink">${btn("math", icon("calculator", 16) + "Check the math", "link")}</div></div>`;
  $("#saveTitle").textContent = "Saved" + (saved.length ? " (" + saved.length + ")" : "");
}
const tabs = [
  ["overview", "Summary"],
  ["projects", "Project map"],
  ["contractors", "Firms"],
  ["timeline", "Timeline"],
  ["records", "Sources"],
];
const homeLink = () => btn("home", icon("arrow-left", 16) + "Home", "link homeLink");
const finder = $("#find"),
  results = $("#results");
let choice = -1;
const narrow = matchMedia("(max-width: 690px)");
function sizeHint() {
  finder.placeholder = narrow.matches
    ? "Search places or projects"
    : "Search by city, neighborhood, or project";
}
sizeHint();
narrow.addEventListener("change", sizeHint);
function hideMatches() {
  results.hidden = true;
  finder.setAttribute("aria-expanded", "false");
  finder.removeAttribute("aria-activedescendant");
  choice = -1;
}
function showMatches() {
  const query = finder.value;
  const rows = localMatches(data, query);
  const extra = rows.length
    ? []
    : [{ action: "tab", id: "projects", icon: "map", label: "View all 12 projects", info: "Map" }];
  if (query.trim() && rows.length > 8)
    extra.push({ action: "search", id: "", icon: "search", label: "Search all records", info: "" });
  const shown = [...rows.slice(0, query.trim() ? 8 : 9), ...extra];
  const note = rows.length
    ? query.trim()
      ? "Matching records"
      : "Areas in this proposal"
    : "We couldn’t find that in this meeting.";
  $("#resultCount").textContent = rows.length ? rows.length + " matches" : note;
  results.innerHTML =
    `<div class="hint" role="presentation">${note}</div>` +
    shown
      .map((r, i) =>
        btn(
          r.action,
          icon(r.icon) + `<span>${x(r.label)}</span><small>${x(r.info)}</small>`,
          "option",
          `id="match-${i}" role="option" aria-selected="false" tabindex="-1" data-id="${x(r.id)}" data-tab="${x(r.id)}"`,
        ),
      )
      .join("");
  results.hidden = false;
  results.scrollTop = 0;
  choice = -1;
  finder.removeAttribute("aria-activedescendant");
  finder.setAttribute("aria-expanded", "true");
}
finder.addEventListener("input", showMatches);
finder.addEventListener("focus", showMatches);
finder.addEventListener("click", () => {
  if (results.hidden) showMatches();
});
finder.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    hideMatches();
    e.preventDefault();
    return;
  }
  if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
  e.preventDefault();
  if (results.hidden) showMatches();
  const rows = Array.from(results.querySelectorAll("button"));
  choice =
    choice < 0
      ? e.key === "ArrowDown"
        ? 0
        : rows.length - 1
      : (choice + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
  rows.forEach((el, i) => el.setAttribute("aria-selected", String(choice === i)));
  const next = rows[choice];
  finder.setAttribute("aria-activedescendant", next.id);
  next.scrollIntoView({ block: "nearest" });
});
$("#localSearch").addEventListener("submit", (e) => {
  e.preventDefault();
  if (results.hidden) showMatches();
  if (choice < 0 && !finder.value.trim()) {
    finder.focus();
    return;
  }
  const buttons = results.querySelectorAll("button");
  if (
    choice < 0 &&
    buttons.length > 1 &&
    !places.some((p) => normalize(p.name) === normalize(finder.value)) &&
    !/^#?(?:item\s*)?[0-9]+$/i.test(finder.value)
  ) {
    finder.focus();
    return;
  }
  if (choice < 0 && buttons[0]?.dataset.do === "tab") {
    finder.focus();
    return;
  }
  buttons[Math.max(0, choice)]?.click();
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".finder")) hideMatches();
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest(".finder")) hideMatches();
});
function route(name, write = true) {
  if (dia.open) close();
  hideMatches();
  const place = places.find((p) => name === "near/" + p.slug);
  const single = name.startsWith("project/") && projects.find((p) => name === "project/" + p.id);
  const detail = tabs.some((t) => t[0] === name);
  const local = !!(place || single);
  const home = !local && !detail;
  const dest = home ? "home" : name;
  if (write && location.hash.slice(1) !== dest)
    history.pushState({}, "", dest === "home" ? location.pathname : "#" + dest);
  $("#landing").hidden = !home;
  $("#neighborhood").hidden = !local;
  $("#detail").hidden = !detail;
  document
    .querySelectorAll("header [data-tab]")
    .forEach((b) => b.classList.toggle("isHere", name === b.dataset.tab));
  document.title = home
    ? "Receipts · Orange County"
    : local
      ? (place?.name || friendly[single.id]) + " · Receipts"
      : tabs.find((t) => t[0] === name)[1] + " · Receipts";
  tab = dest;
  if (local) areaPage(place, single);
  if (detail) {
    $(".trail").innerHTML =
      homeLink() +
      `<span>/</span>` +
      btn("item", "Item 34 " + icon("arrow-up-right", 14), "link", "data-id=34") +
      `<span class="spacer"></span>` +
      btn("export", icon("download", 16) + "Export brief", "link");
    $("#hero").hidden = name !== "overview";
    $("#tabs").innerHTML = tabs
      .map(([t, label]) =>
        btn(
          "tab",
          label,
          tab === t ? "active" : "",
          `data-tab="${t}" ${tab === t ? 'aria-current="page"' : ""}`,
        ),
      )
      .join("");
    if (name === "projects") mapView();
    else
      $("#view").innerHTML = {
        overview,
        contractors: vendors,
        timeline: historyView,
        records: library,
      }[name]();
    $("#tabs .active").scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  if (home) {
    finder.value = "";
    filter = "";
    selected = 9;
  }
  if (write) $("#report").focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}
function navigate(name) {
  if (name === "projects") {
    filter = "";
    selected = 9;
  }
  route(name);
}
function areaPage(place, single) {
  const rows = single ? [single] : projects.filter((p) => place.ids.includes(p.id));
  const title = place?.name || friendly[single.id];
  const current = single || rows[0],
    multi = rows.length > 1;
  const summary =
    place?.summary ||
    "This project in " + current.area + " is on the county’s list of possible work.";
  const bill = rows
    .map((p) =>
      btn(
        "proof",
        `<span>${x(friendly[p.id])}</span><b>${usd(p.amount)}</b>${icon("arrow-up-right", 15)}`,
        "localRow",
        `data-doc="34-8" data-page="1" data-find="${x(projectLine(p))}"`,
      ),
    )
    .join("");
  const question = multi
    ? "What is proposed for " + title + "?"
    : current.id === 9
      ? prompts[1]
      : "What is proposed for " + current.name + "?";
  $("#neighborhood").innerHTML =
    `<div class="trail">${homeLink()}<span>/</span>Nearby projects<span class="spacer"></span>${btn("localmap", icon("map", 16) + "See map", "link", 'data-id="' + current.id + '" data-value="' + x(multi ? title : current.name) + '"')}</div>
 <div class="localLayout">
  <div class="localStory">
   <div class="byline">${icon("map-pin", 16)} Orange County <span>·</span> Dec 15 vote</div>
   <h1>${x(title)}</h1><p>${x(summary)}</p>
   <div class="actions">${askBtn("34", question, "Ask about this")}${btn("draft", icon("pen-line", 17) + "Write a comment", "btn outline", `data-id="34" data-project="${multi ? "" : current.id}" data-place="${place?.slug || ""}"`)}</div>
  </div>
  <div class="localSlip">
   <div class="slipTop">${icon("receipt-text", 20)} Estimated oversight costs</div>
   <strong class="figure">${usd(allsum(rows))}</strong>
   <p>For managing and inspecting the work. Construction costs are separate.</p>
   <div class="localList">${bill}</div>
   <small>Choose a line to see the county’s estimate.</small>
  </div>
 </div>
 <div class="answers">
  <h2>What this means for you</h2>
  ${expand("When would work start?", "The project list gives no start dates. You can ask the Board for a schedule and how residents will hear about closures.", btn("draft", "Ask about timing " + icon("arrow-right", 15), "link", `data-id="34" data-focus="schedule" data-project="${multi ? "" : current.id}" data-place="${place?.slug || ""}"`))}
  ${expand("Has the money been spent?", "This is an estimate. The county would order work separately as needed. To check payments, ask for work orders and invoices.", source34(3, "individual task orders", "Read the staff report"))}
  ${expand("What is the Board voting on?", "On December 15, the Board will consider increasing the limits on six contracts. The vote itself would award no individual project.", btn("tab", "View the proposal " + icon("arrow-right", 15), "link", "data-tab=overview"))}
 </div>`;
}
function expand(label, body, after) {
  return `<details class="explain" name="basics"><summary>${label}${icon("plus", 19)}</summary><div><p>${body}</p>${after}</div></details>`;
}
function overview() {
  return `<div class="answers">
 <h2>What this means for you</h2>
 ${expand("Why does the county want a higher limit?", "Public Works says the current limits are too low for its seven-year plan. It estimates $17,914,000 in management and inspection costs across 12 possible projects.", source34(3, "insufficient", "Read the staff report") + " " + proof("34-8", 1, "$17,914,000", "Project list"))}
 ${expand("Has the county spent $18 million?", "The $18 million is a proposed maximum. This proposal doesn’t show payments. The county would issue separate work orders for individual jobs.", source34(3, "individual task orders", "See how work is assigned"))}
 ${expand("Where would the money come from?", "The county expects its road and flood improvement funds to cover half each.", source34(4, "50%", "See the funding split"))}
 ${expand("How do the numbers add up?", "Six contracts would each increase by $2.4 million. That’s $14.4 million more in total.", btn("math", icon("calculator", 16) + "Check the math", "link"))}
 ${expand("How do I speak up?", "The Board meets December 15 at 9:30 AM in Santa Ana. You can write a comment here and review it before opening your email app.", draftBtn())}
 </div>`;
}
window.addEventListener("popstate", () => route(location.hash.slice(1), false));

function math() {
  show(
    "Check the math",
    "Item 34 / verified arithmetic",
    `<p>Receipts adds the six amendments separately, then compares their combined limit with the project list.</p>
 <div class="budgetCompare" aria-hidden="true"><div><span style="width:${(T.before / T.after) * 100}%"></span><b>Current</b></div><div><span style="width:100%"></span><b>Proposed</b></div></div>
 <div class="math">${[
   ["Before", "6 × $600,000", T.before],
   ["Increase", "6 × $2,400,000", T.change],
   ["If approved", "6 × $3,000,000", T.after],
   ["Project estimates", "12 rows in Attachment H", T.estimate],
   ["Difference", "Limit less estimates", T.difference],
 ]
   .map(
     ([label, detail, n]) =>
       `<div><span><b>${label}</b><small>${detail}</small></span><strong>${usd(n)}</strong></div>`,
   )
   .join("")}</div>
 <p>The proposed limit is five times the current one, a 400% increase.</p>
 <p>The $86,000 difference compares two planning figures. The packet doesn’t show that this money has been spent or set aside.</p>
 <div class="refs">${source34(3, "$18 million")}${proof("34-8", 1, "17,914,000", "Project list")}</div><div class="actions">${btn("tab", "Review all six amendments " + icon("arrow-right"), "btn dark", "data-tab=contractors")}</div>`,
  );
}
function vendors() {
  return `<div class="heading"><h2>Who could receive work?</h2>${proof("34-7", 1, "", "Contract summaries")}</div>
 <p class="intro">All six firms have the same proposed cap. Select a firm for its amendment and listed subcontractors.</p>
 <div class="vendorTable"><div class="vendor head"><span>Contractor</span><span>Current</span><span>Increase</span><span>Proposed</span><span></span></div>
 ${contractors.map((c) => btn("vendor", `<span><strong>${x(c.name)}</strong><small>${c.id} · ${c.area}</small></span><span>${usd(c.before)}</span><span>+${short(c.change)}</span><span>${short(c.after)}</span>${icon("chevron-right")}`, "vendor", "data-id=" + c.code)).join("")}
 <div class="vendor total"><span>Combined limit</span><span>${short(T.before)}</span><span>+${short(T.change)}</span><span>${short(T.after)}</span></div></div>`;
}
function vendor(code) {
  const c = contractors.find((c) => c.code === code);
  show(
    c.name,
    "Contract " + c.id,
    `<p>Public Works proposes raising this three-year limit from <b>${usd(c.before)}</b> to <b>${usd(c.after)}</b>. The end date stays January 12, 2029.</p>
 <div class="refs">${proof(code, 1, "$2,400,000", "Amendment " + c.letter)}${proof("34-7", contractors.indexOf(c) + 1, "SUBCONTRACTORS", "Summary form")}</div>
 <h3>Listed subcontractors</h3><ul>${c.subs.map((s) => "<li>" + x(s) + "</li>").join("")}</ul><p>The county lists the subcontract amounts as unknown. No firm has a guaranteed share of the proposed limit.</p>
 <div class="actions">${askBtn("34", "What changes for " + c.id + "?", "Ask about this contract")}</div>`,
  );
}
function historyView() {
  return `<div class="heading"><h2>How we got here</h2></div><div class="timeline">${timeline.map(([date, title, body, pg, n], i) => `<section class="event e${i}"><time>${date}</time><div><h3>${title}</h3><p>${body}</p>${source34(pg, n)}</div></section>`).join("")}</div>`;
}
function library() {
  return `<div class="heading"><h2>Original records</h2>${link(featured.url, "County packet")}</div>
 <p class="intro">Nine files from Item 34, saved December 12. Open the text or the original PDF.</p>
 <div class="fileGrid">${featured.files.map((f) => btn("proof", icon("file-text", 23) + `<span><small>${recordName(f.code)} · ${docs[f.code].pages.length} ${docs[f.code].pages.length === 1 ? "page" : "pages"}</small><strong>${x(f.code === "34-0" ? "Public Works recommendation" : f.code === "34-7" ? "Contract summary forms" : f.code === "34-8" ? "Potential projects and estimates" : contractors.find((c) => c.code === f.code).name)}</strong></span>` + icon("arrow-up-right"), "fileCard", "data-doc=" + f.code)).join("")}</div>`;
}
function projectRow(p) {
  return btn(
    "project",
    `<span><strong>${x(pName(p))}</strong><small>${p.area}</small></span><b>${usd(p.amount)}</b>${icon("chevron-right", 16)}`,
    "projectRow" + (tab === "projects" && selected === p.id ? " chosen" : ""),
    "data-id=" + p.id,
  );
}
function filteredProjects() {
  return projects
    .filter((p) => normalize(p.name + " " + p.label + " " + p.area).includes(normalize(filter)))
    .sort((a, b) => (sort === "amount" ? b.amount - a.amount : a.id - b.id));
}
function mapView() {
  $("#view").innerHTML =
    `<div class="heading"><h2>Project map</h2>${proof("34-8", 1, "$17,914,000", "Attachment H")}</div>
 <p class="intro">Select a project to see its estimated oversight costs. Locations are approximate.</p>
 <div class="mapLayout"><div class="mapList"><div class="mapTools"><label>${icon("search", 16)}<input id="area" placeholder="Filter by area or project" aria-label="Filter by area or project" value="${x(filter)}"></label><select id="sort" aria-label="Sort projects"><option value="amount">Largest first</option><option value="id">List order</option></select></div>
 <div id="counts"></div><div id="projectRows"></div></div><div><div id="map" role="region" aria-label="Orange County project locations"></div><div id="selected"></div></div></div>`;
  $("#sort").value = sort;
  renderMap();
}
function renderMap() {
  const rows = filteredProjects();
  if (!rows.some((p) => p.id === selected)) selected = rows[0]?.id;
  const p = rows.find((m) => m.id === selected);
  $("#counts").innerHTML =
    `<b>${rows.length} of 12 projects</b><span>${usd(allsum(rows))} estimated</span>`;
  $("#projectRows").innerHTML =
    rows.map(projectRow).join("") ||
    '<p class="empty">No matching projects. Try Dana Point or Silverado.</p>';
  $("#map").innerHTML = projectMap(geo, projects, selected, rows);
  $("#selected").innerHTML = p
    ? `<div class="selectedBox"><h3>${x(pName(p))}</h3><p>${usd(p.amount)} estimated for management and inspections</p><div class="actions">${proof("34-8", 1, projectLine(p), "Show estimate")}${btn("draft", "Write a comment " + icon("arrow-right", 15), "link", "data-id=34 data-project=" + p.id)}</div></div>`
    : "";
}
function displayProject(id, scroll = false) {
  if (dia.open) close();
  selected = +id;
  if (tab !== "projects" || !filteredProjects().some((p) => p.id === selected)) {
    filter = "";
    route("projects");
  } else renderMap();
  if (scroll) {
    const list = $("#projectRows"),
      row = $("#projectRows .chosen");
    if (row) {
      const pos = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (pos < 0 || pos + row.offsetHeight > list.clientHeight) list.scrollTop += pos;
    }
  }
  if (innerWidth < 801) $("#map").scrollIntoView({ block: "start" });
}
function excerpt(page, needle) {
  if (!needle) return x(page);
  const pattern = needle
    .trim()
    .split(/\s+/)
    .map((v) =>
      v
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/[‘’']/g, "[‘’']")
        .replace(/[“”"]/g, '[“”"]'),
    )
    .join("\\s+");
  if (!pattern) return x(page);
  const m = new RegExp(pattern, "i").exec(page);
  if (!m) return x(page);
  return (
    x(page.slice(0, m.index)) +
    "<mark>" +
    x(m[0]) +
    "</mark>" +
    x(page.slice(m.index + m[0].length))
  );
}
function paper(doc, page = 1, needle = "", keep = false) {
  const d = docs[doc];
  if (!d) return;
  page = Math.min(d.pages.length, Math.max(1, Number(page) || 1));
  const href = "./papers/" + doc + ".pdf#page=" + page;
  show(
    recordName(doc),
    "Source record / Orange County",
    `<p class="caption">${x(d.name)}</p>
 <div class="paperNav">${btn("page", icon("chevron-left"), "iconButton", `aria-label="Previous page" data-page="${page - 1}" ${page === 1 ? "disabled" : ""}`)}<span>Page ${page} / ${d.pages.length}</span>${btn("page", icon("chevron-right"), "iconButton", `aria-label="Next page" data-page="${page + 1}" ${page === d.pages.length ? "disabled" : ""}`)}
 <span class="spacer"></span>${link(href, "Original PDF", "btn outline compact")}</div>
 <div class="pageText"><pre>${excerpt(d.pages[page - 1], needle)}</pre></div>
 <div class="between"><small>Extracted text · Check the PDF for exact layout</small>${link(d.url + "#page=" + page, "County site")}</div>`,
    "paper",
    keep,
  );
  activePaper = { doc, page, needle };
  const mark = $(".pageText mark");
  if (mark) {
    const view = $(".pageText");
    view.scrollTop = mark.offsetTop - 72;
    if (mark.offsetLeft + mark.offsetWidth > view.clientWidth)
      view.scrollLeft = Math.max(0, mark.offsetLeft - 26);
  }
}
function searchModal() {
  show(
    "Find a record",
    "December 15 / Board of Supervisors",
    `<label class="field find">${icon("search", 20)}<input id="query" type="search" placeholder="Try Silverado, AECOM, airport or Item 34" aria-label="Search records"></label>
 <div class="chips">${["Silverado", "Dana Point", "AECOM", "Airport", "Costa Mesa"].map((q) => btn("preset", q, "chip", 'data-value="' + q + '"')).join("")}</div><div id="matches"></div>`,
  );
  $("#query").focus();
  matches("");
}
function matches(q) {
  let rows = search(data, q);
  if (!q.trim())
    rows = ["34", "37", "S38H", "S38G"].map((id) => ({
      type: "Item",
      name: titleFor(id),
      desc: "Board agenda",
      id,
    }));
  $("#matches").innerHTML =
    `<div class="kicker count">${q.trim() ? rows.length + " results" : "Featured records"}</div>` +
    (rows
      .map((d) =>
        btn(
          d.type === "Project" ? "project" : d.type === "Contract" ? "vendor" : "item",
          `<span class="number">${d.type === "Item" ? "#" + d.id : icon(d.type === "Project" ? "map-pin" : "building-2")}</span><span><strong>${x(d.name)}</strong><small>${x(d.desc)}</small></span>${icon("chevron-right", 16)}`,
          "itemLine",
          "data-id=" + d.id,
        ),
      )
      .join("") || "<p>No matches in this meeting. Try a contractor, area or agenda number.</p>");
}
function agenda(savedOnly = false) {
  group = savedOnly ? "saved" : "all";
  show(
    savedOnly ? "Saved items" : "Board agenda",
    "Orange County / Dec 15, 2026",
    `<p>Tuesday, December 15 · 9:30 AM PT<br>400 W. Civic Center Drive, Santa Ana</p>
 <div class="refs">${proof("board", 1, "BOARD HEARING ROOM", "Meeting packet")}${link(data.meeting, "County index")}<a class="link" href="./meeting.ics" download="OC-Board-Dec-15.ics">${icon("calendar-plus", 15)} Save meeting</a></div>
 <label class="field find">${icon("search")}<input id="agendaFilter" placeholder="Filter agenda items" aria-label="Filter agenda items"></label>
 ${
   savedOnly
     ? ""
     : `<div class="chips">${[
         ["all", "All items"],
         ["reports", "Staff reports"],
         ["dollars", "Dollar amounts"],
         ["changes", "Agenda changes (" + Object.values(flags).filter(Boolean).length + ")"],
       ]
         .map(([key, s]) =>
           btn("group", s, "chip" + (key === "all" ? " active" : ""), "data-group=" + key),
         )
         .join("")}</div>`
 }
 <div id="agendaRows"></div>`,
    "wide",
  );
  drawAgenda();
}
function drawAgenda() {
  let q = normalize($("#agendaFilter").value);
  const arr = items.filter(
    (a) =>
      (group === "saved"
        ? saved.includes(a.id)
        : group === "changes"
          ? !!flags[a.id]
          : group === "dollars"
            ? a.title.includes("$")
            : group === "reports"
              ? !!docs[a.id + "-0"]
              : true) && normalize("item " + a.id + " " + a.title + " " + itemName(a)).includes(q),
  );
  $("#agendaRows").innerHTML =
    `<div class="kicker count">${arr.length} items</div>` +
    (arr
      .map((a) =>
        btn(
          "item",
          `<span class="number">#${a.id}</span><span><strong>${x(itemName(a))}</strong><small>${flags[a.id] ? '<b class="flag">' + flags[a.id] + "</b>" : a.id === "34" ? "Full investigation" : docs[a.id + "-0"] ? "Staff report available" : "Agenda text"}${saved.includes(a.id) ? " · Saved" : ""}</small></span>${icon("chevron-right", 16)}`,
          "itemLine",
          "data-id=" + a.id,
        ),
      )
      .join("") ||
      "<p>" +
        (group === "saved" && !q
          ? "Bookmark an item to save it on this device."
          : "No matching items.") +
        "</p>");
}
function item(id) {
  const a = items.find((a) => a.id === id);
  const removed = isDeleted(data, a),
    entry = agendaEntry(data, a);
  const subject = entry.match(/^[^\n]{1,85}/)[0];
  show(
    stateTitle(itemName(a)),
    "Board agenda / Item " + id,
    `<div class="between"><span class="tag"><b></b>Dec 15 · ${flags[id] || (id.includes("CS") ? "Closed session" : "Agenda item")}</span>${toggleSave(id)}</div>
 ${flags[id] ? `<div class="problems">${removed ? "The final agenda marks this item deleted. The earlier proposal is shown below for context." : "The final agenda revises this title. Check the updated text before commenting."} ${proof("board", a.page, subject, "See change")}</div>` : ""}
 <p class="agendaText">${x(a.title)}</p>
 <div class="refs">${proof("board", a.page, subject, "Agenda · p. " + a.page)}${docs[id + "-0"] ? proof(id + "-0", 1, "", "Staff report") : ""}${link(a.url, "County files")}</div>
 <div class="actions">${askBtn(id, "", "Ask Receipts")}${!removed && !id.includes("CS") ? draftBtn(id) : ""}</div>
 ${id === "34" ? btn("tab", "Explore the full investigation " + icon("arrow-right"), "link more", "data-tab=overview") : ""}
 ${a.files.length ? `<h3>Supporting documents</h3>` + a.files.map((f) => (docs[f.code] ? btn("proof", x(f.name) + icon("arrow-right", 15), "askLine", "data-doc=" + f.code) : link(f.url, x(f.name), "askLine"))).join("") : ""}`,
  );
}
function commentText(id, project, stance, focus, personal) {
  const p = projects.find((p) => p.id === +project),
    specific = id === "34";
  const stanceLine = {
    question: "I’m asking for clarification before you vote.",
    support: "I support the proposed action.",
    oppose: "I oppose the proposed action.",
    delay: "I ask you to continue this item for more information.",
  }[stance];
  const area = places.find((a) => a.slug === project);
  const subject = area
    ? "I’m writing about the " +
      area.ids.length +
      " projects in " +
      area.name +
      ". Attachment H estimates " +
      usd(allsum(projects.filter((r) => area.ids.includes(r.id)))) +
      " for management and inspection services."
    : specific
      ? p
        ? "Attachment H lists " +
          usd(p.amount) +
          " in potential management and inspection services for " +
          p.name +
          "."
        : "Together, the six proposed amendments would raise the contract ceiling from $3.6 million to $18 million. I understand that actual work would be assigned separately."
      : "I’m writing about " + stateTitle(titleFor(id)) + ".";
  const asks = specific
    ? {
        spending:
          "How much has already been authorized and paid under the six existing contracts? Please make the work orders and payments available by project and contractor.",
        schedule:
          "Which projects would start first, what are the expected dates, and how will nearby residents receive updates about changes?",
        oversight:
          "How will Public Works decide which firm receives each assignment? Please publish the selection criteria and the amounts paid to subcontractors.",
        impact:
          "What disruptions should nearby residents expect? Please describe how the county will maintain access for pedestrians, transit riders and people with disabilities.",
      }
    : {
        spending:
          "What costs would the county take on if this is approved, and which funds would cover them? Please explain any future obligations.",
        schedule:
          "What are the next steps after the vote and when can residents expect a public progress update?",
        oversight:
          "Who is responsible for implementation? Please identify how residents can check progress and raise concerns.",
        impact:
          "How will the county measure the impact on residents, and what opportunities will affected communities have to shape the outcome?",
      };
  return [
    "Members of the Orange County Board of Supervisors,",
    "I’m commenting on Item " + id + " on the December 15, 2026 agenda. " + stanceLine,
    subject,
    personal.trim(),
    asks[focus],
    "Thank you for considering my comments.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
function draft(id, project = "", follow = "", place = "", focus = "") {
  show(
    "Write to the Board",
    "Item " + id + " / December 15",
    `
 <p class="caption">Edit this draft before you send it. Public comments may become public records.</p>
 <details id="personalize"><summary>Customize your comment ${icon("chevron-down", 17)}</summary><div class="formgrid"><label>Position<select id="stance"><option value="question">Ask a question</option><option value="support">Support</option><option value="oppose">Oppose</option><option value="delay">Request more time</option></select></label>
 <label>Focus<select id="focus"><option value="spending">Spending</option><option value="schedule">Timing</option><option value="oversight">Oversight</option><option value="impact">Neighborhood impact</option></select></label></div>
 ${id === "34" ? `<label>Project<select id="draftProj"><option value="">All six contracts</option>${projects.map((p) => `<option value="${p.id}" ${+project === p.id ? "selected" : ""}>${x(p.name)}</option>`).join("")}</select></label>` : ""}
 <label>Your perspective (optional)<input id="personal" maxlength="450" placeholder="I use this road every day…"></label></details>
 <div class="between"><label for="letter">Your draft</label>${btn("regenerate", "Rebuild from choices", "link", "data-id=" + id)}</div>
 <textarea id="letter" data-id="${id}" rows="10"></textarea>
 <div class="between"><small id="wordcount"></small><small>Stays on this device</small></div>
 <div class="actions">${btn("copy", icon("copy", 16) + "Copy comment", "btn dark")}<a class="btn outline" id="email">${icon("mail", 16)}Open email draft</a></div>
 <p class="caption">Send before 9:30 AM PT on Dec 15 for inclusion in the record. Receipts never sends email.</p>
 <div class="refs">${proof("board", 2, "comments@cob.oc.gov", "Participation rules")}${link("https://board.oc.gov/meetings-agendas", "Speaker portal information")}<a class="link" href="./meeting.ics" download="OC-Board-Dec-15.ics">${icon("calendar-plus", 15)} Save meeting</a></div>`,
    "wide",
  );
  if (place && places.find((p) => p.slug === place)?.ids.length > 1) {
    const group = places.find((p) => p.slug === place);
    $("#draftProj").add(new Option(group.name + " projects", group.slug, true, true), 1);
    $("#draftProj").value = group.slug;
  }
  if (focus) $("#focus").value = focus;
  fillDraft();
  if (follow) {
    $("#letter").value = $("#letter")
      .value.split("\n\n")
      .slice(0, -2)
      .concat([follow, "Thank you for considering my comments."])
      .join("\n\n");
    $("#letter").dataset.dirty = "1";
    updateLetter();
  }
}
function fillDraft() {
  const letter = $("#letter");
  letter.value = commentText(
    letter.dataset.id,
    $("#draftProj")?.value,
    $("#stance").value,
    $("#focus").value,
    $("#personal").value,
  );
  letter.dataset.dirty = "";
  updateLetter();
}
function updateLetter() {
  const el = $("#letter"),
    count = el.value.trim().split(/\s+/g).filter(Boolean).length;
  $("#wordcount").textContent = count + " words · about " + Math.ceil((count * 60) / 130) + " sec";
  $("#email").href =
    "mailto:comments@cob.oc.gov?subject=" +
    encodeURIComponent("Public comment · Dec 15, 2026 · Item " + el.dataset.id) +
    "&body=" +
    encodeURIComponent(el.value);
}
function renderDraftChange() {
  if (!$("#letter").dataset.dirty) fillDraft();
  else toast("Draft edits preserved. Choose Rebuild to apply new choices.");
}
async function getStatus() {
  if (staticEdition) return { staticEdition: true };
  try {
    const response = await fetch("/api/status");
    if (!response.ok) throw Error("Settings unavailable");
    return await response.json();
  } catch {
    return { offline: true, hosted: !["localhost", "127.0.0.1"].includes(location.hostname) };
  }
}
async function settings() {
  if (staticEdition) {
    show("Research settings", "Saved guide", `
      <p>This public edition searches 22 county documents in your browser. You can explore the records without an account or API key.</p>
      <p>For a custom question, select <strong>Investigate</strong> and then <strong>Use Claude in browser</strong>. Paste the reply back here to check its quotes.</p>
      <p>For automatic Claude and Tavily searches, ${link("https://github.com/shrey1608/Receipts-Claude-Hackathon#run-locally", "run Receipts locally")}.</p>
    `);
    return;
  }
  const cfg = await getStatus();
  const cliOption = cfg.hosted
    ? ""
    : `<label class="box"><input type="checkbox" id="cli" ${keys.cli || cfg.cli ? "checked" : ""}>Use my signed-in Claude Code CLI when there’s no Anthropic key</label>`;
  const keyNotice = cfg.hosted
    ? "The saved guide works without keys. If you add your own, this tab keeps them in memory until reload. Investigate sends them through the Receipts server on Vercel to the respective providers."
    : "Keys entered here stay in this tab’s memory and travel through the local server to the respective provider. Reloading clears them. Keys in .env remain on the server. CLI use requires a local sign-in.";
  const input = (k, name) =>
    `<label>${name}<input type="password" autocomplete="off" placeholder="${keys[k] ? "Key in memory" : cfg[k] ? "Key loaded on server" : "Enter for this tab only"}" id="${k}Key"></label>`;
  show(
    "Research settings",
    "Tavily + Claude",
    `
 <p>Tavily searches public agency sites and reads source documents. Claude compares them with the saved meeting packet. A live check uses your connected provider credits.</p>
 ${input("tavily", "Tavily API key")}${input("anthropic", "Anthropic API key")}
 ${cliOption}
 <div class="actions">${btn("connect", "Apply settings", "btn dark")}${btn("forget", "Clear tab keys", "btn outline")}</div>
 <p class="caption">${keyNotice}</p>`,
  );
}
function liveSources(live) {
  if (!live?.sources?.length) return "";
  const n = live.sources.length;
  return `<div class="liveSources"><h3>Tavily · ${n} source${n === 1 ? "" : "s"}</h3>${live.checks.length ? `<p class="caption">Compared with the latest extracts</p>` : ""}
 ${live.checks.map((c) => `<details class="fresh"><summary class="checkLine ${c.seen ? "" : "uncertain"}">${icon(c.seen ? "circle-check" : "info", 16)} ${x(c.label)} ${c.seen ? "" : c.available ? "· no match" : "· unavailable"} ${icon("chevron-down", 13)}</summary>${c.excerpt ? `<blockquote>…${x(c.excerpt)}…</blockquote>` : ""}${link(c.url, "Open county record")}</details>`).join("")}
 <details><summary>Review retrieved pages</summary>${live.sources.map((s) => `<div class="webSource"><small>${s.kind} · ${x(new URL(s.url).hostname)}</small>${link(s.url, x(s.title))}<p>${x(s.text.slice(0, 245))}…</p></div>`).join("")}</details></div>`;
}
function answerView(r, id) {
  const area = places.find((p) => "near/" + p.slug === tab);
  const implied =
    projects.find((p) => r.refs.some((s) => s.needle?.includes(p.name)))?.id ||
    (/coyote creek/i.test(r.text) ? 9 : "");
  const related =
    id === "34"
      ? implied ||
        (area?.ids.length === 1 ? area.ids[0] : tab.startsWith("project/") ? tab.split("/")[1] : "")
      : "";
  return `<div class="answer">
 <div class="kicker">${x(r.via)}${r.checked ? " · " + new Date(r.checked).toLocaleTimeString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" }) + " PT" : ""}</div>
 <p>${x(r.text)}</p>
 <div class="refs">${r.refs.map((s) => (s.doc ? proof(s.doc, s.page, s.needle) : link(s.url, x(s.title)))).join("")}</div>
 ${r.via.startsWith("Claude") || r.imported ? `<div class="quotes">${r.refs.map((s) => `<blockquote>“${x(s.needle)}”</blockquote>`).join("")}</div><small>AI interpretation · Quoted text matched the supplied records. Check context before relying on it.</small>` : ""}
 ${r.follow ? `<h3>Ask the Board</h3><p>${x(r.follow)}</p>` : ""}
 ${
   id &&
   !id.includes("CS") &&
   !isDeleted(
     data,
     items.find((i) => i.id === id),
   )
     ? btn(
         "draft",
         icon("pen-line", 15) +
           (r.follow ? "Use this question in a comment" : "Draft a public comment"),
         "link",
         `data-id="${id}" data-follow="${x(r.follow)}" data-project="${related}" data-place="${!related && id === "34" ? area?.slug || "" : ""}"`,
       )
     : ""
 }</div>
 ${liveSources(r)}${r.issues?.length ? `<div class="problems">${x(r.issues.join(" "))} ${btn("settings", "Settings", "link")}</div>` : ""}
 ${r.handoff ? `<div class="actions">${btn("handoff", icon("copy", 16) + "Use Claude in browser", "btn outline compact", "data-id=" + id)}</div>` : ""}`;
}
function handoff(id) {
  const saved = answers[id];
  if (!saved?.r.handoff) return;
  show(
    "Use Claude in browser",
    "Item " + id + " / Manual review",
    `<p>Copy the question and public sources into a new Claude chat. The packet includes the retrieved text and citation instructions. Your keys and draft stay here.</p>
 <details><summary>Preview packet</summary><textarea id="packet" rows="6" readonly aria-label="Source packet">${x(saved.r.handoff.prompt)}</textarea></details>
 <div class="actions">${btn("copyPacket", icon("copy", 16) + "Copy packet", "btn dark")} ${link("https://claude.ai/new", "Open Claude", "btn outline")}</div>
 <label>Paste Claude’s JSON reply<textarea id="pasted" rows="5" maxlength="8000" placeholder="Paste the full response, including its quotes…"></textarea></label>
 <p id="manualError" role="alert" class="flag"></p>
 ${btn("validate", icon("check", 16) + "Check citations", "btn dark", "data-id=" + id)}
 <p class="caption">Receipts checks each quote against the source and labels pasted answers as imported. It cannot verify who wrote a reply.</p>`,
    "wide",
  );
}
function validateImport(id) {
  const current = answers[id]?.r;
  try {
    const result = parseReply($("#pasted").value, current.handoff.pages);
    const next = {
      ...current,
      ...result,
      via: "Imported reply",
      imported: true,
      issues: current.issues.filter((s) => !s.includes("Claude")),
      handoff: null,
    };
    back();
    answers[id].r = next;
    $("#response").innerHTML = answerView(next, id);
    dia.scrollTop = 0;
  } catch {
    $("#manualError").textContent =
      "Could not match this reply. Use valid JSON and exact quotes with the supplied source IDs. The saved answer is unchanged.";
  }
}
function ask(id = "34", question = "") {
  const recent = answers[id],
    q = question || recent?.q || "";
  const options =
    id === "34"
      ? prompts.slice(0, 3)
      : [
          "What decision is being requested?",
          "What costs and uncertainties are documented?",
          "When can I submit a public comment?",
        ];
  show(
    "Ask Receipts",
    "Item " + id + " / " + x(stateTitle(titleFor(id))),
    `
 <form id="ask" data-id="${id}"><textarea id="question" rows="2" placeholder="What would you like to know?" maxlength="400" required aria-label="Question">${x(q)}</textarea>
 <div class="between"><span id="statusText" class="fine">Checking connections…</span><button class="btn dark compact" id="run">${icon("sparkles", 17)}Investigate</button></div></form>
 <div id="progress" role="status"></div><div id="response"></div>
 <div class="suggestions"><span class="kicker">Try a question</span>${options.map((v) => btn("question", x(v) + icon("arrow-up-right", 16), "askLine", `data-q="${x(v)}"`)).join("")}</div>
 <p class="caption">${staticEdition ? "Your question stays in this browser unless you choose to share it." : "Investigate sends your question to the Receipts server and any connected services. Leave out personal details."} ${btn("settings", "Research settings", "link")}</p>`,
    "wide",
  );
  const status = $("#statusText");
  getStatus().then(
    (s) =>
      (status.textContent = [
        s.tavily || keys.tavily ? "Tavily" : "Saved packet",
        s.anthropic || keys.anthropic
          ? "Claude API"
          : s.cli || keys.cli
            ? "Claude Code"
            : "Local guide",
      ].join(" + ")),
  );
  if (recent && recent.q === q) $("#response").innerHTML = answerView(recent.r, id);
  else if (q) previewAnswer();
  $("#question").focus({ preventScroll: true });
}
function previewAnswer() {
  const r = quickAnswer(data, $("#ask").dataset.id, $("#question").value);
  $("#response").innerHTML = r
    ? answerView({ via: "Saved guide", ...r }, $("#ask").dataset.id)
    : "";
}
async function run() {
  const form = $("#ask"),
    id = form.dataset.id,
    q = $("#question").value.trim();
  if (!q) return toast("Type a question or choose one below.");
  if (busy) return toast("A check is already running.");
  const progress = $("#progress"),
    response = $("#response"),
    submit = $("#run"),
    box = $("#question"),
    inside = $(".inside");
  const paint = (t) => {
    progress.textContent = t;
    progress.classList.toggle("working", !!t);
  };
  busy = true;
  submit.disabled = true;
  box.disabled = true;
  paint("Opening the public records…");
  previewAnswer();
  try {
    if (staticEdition) {
      const result = investigateSaved(data, id, q);
      answers[id] = { q, r: result };
      response.innerHTML = answerView(result, id);
      paint("");
      return;
    }
    const res = await fetch("/api/investigate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, question: q, keys }),
      signal: AbortSignal.timeout(95000),
    });
    if (!res.ok) throw Error((await res.json()).error);
    let chunk = "",
      complete = false;
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      chunk += part.value;
      const lines = chunk.split("\n");
      chunk = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.error) throw Error(event.error);
        if (event.stage) paint(event.stage);
        if (event.live) response.insertAdjacentHTML("afterbegin", liveSources(event.live));
        if (event.result) {
          complete = true;
          answers[id] = { q, r: event.result };
          response.innerHTML = answerView(event.result, id);
          paint("");
          if (!inside.isConnected) toast("Investigation ready. Reopen Ask Receipts.");
        }
      }
    }
    if (!complete) throw Error("Check interrupted. Please try again.");
  } catch (e) {
    paint("");
    progress.textContent = e.message + " Saved documents remain available.";
  } finally {
    submit.disabled = false;
    box.disabled = false;
    busy = false;
  }
}
function about() {
  show(
    "How Receipts works",
    "Independent civic project",
    `<p>This edition covers the Orange County Board of Supervisors meeting scheduled for December 15, 2026. The records were retrieved December 12. The meeting date and agenda can change. Check the county site for the final vote.</p>
 <h3>What the numbers mean</h3><p>We extracted the amounts in amendments A–F and cross-checked all six contract identifiers against the staff report. We added the 12 estimates in Attachment H separately. The map uses approximate area markers and US Atlas county boundaries. “Las Patrones” follows the attachment’s spelling.</p>
 <h3>Source coverage</h3><p>We check the index against the final agenda for deleted items and revised titles. The local guide includes 56 listed items, 13 staff reports, and the eight attachments for Item 34. Other agenda items link to the county for additional files. Saved answers use local rules. ${staticEdition ? "This public edition lets you import answers from Claude for citation checking." : "Live checks use Tavily and, if connected, Claude."} The app checks that the excerpts match the supplied text. Interpretation can still be wrong.</p>
 <div class="refs">${link(data.meeting, "County agenda")}${link("https://github.com/topojson/us-atlas", "Map data")}${link("./licenses.txt", "Asset licenses")}</div>`,
  );
}
function brief() {
  show(
    "Export the investigation",
    "Public brief / Item 34",
    `<p>Take a copy of the financial breakdown, all 12 project estimates and links to the original records. The file excludes questions, keys and personal drafts.</p>
 <div class="actions">${btn("download", "Download brief " + icon("download", 16), "btn dark")}${btn("csv", "Project CSV", "btn outline")}${btn("print", "Print or save PDF", "btn outline")}</div>`,
  );
}
function download(name, parts, type) {
  const url = URL.createObjectURL(new Blob(parts, { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function reportHTML() {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Receipts · Orange County item 34</title>
 <style>@page{size:letter;margin:.55in}*{box-sizing:border-box}body{margin:30px auto;padding:0 24px;max-width:850px;font:15px/1.4 Arial;color:#20201d}header{font:bold 19px Georgia;border-bottom:2px solid;padding-bottom:10px}header span{float:right;font:12px monospace}h1{font:40px/1.05 Georgia;margin:20px 0 5px}h2{font:24px Georgia;margin:18px 0 4px}em,a{color:#bb391a}p{margin:8px 0}a{font-weight:bold}table{width:100%;border-collapse:collapse}td,th{text-align:left;border-bottom:1px solid #ccc;padding:5px 0}td:last-child,th:last-child{text-align:right;font-family:monospace}footer{border-top:1px solid;padding-top:10px;margin-top:24px;font-size:12px}section{break-inside:avoid}section+section{break-before:page;margin-top:60px}@media print{body{margin:0;padding:0;font-size:13.5px}section+section{margin-top:0}}</style>
 <section><header>Receipts <span>ORANGE COUNTY / 15 DEC 2026 / ITEM 34</span></header>
 <h1>Six contracts. <em>A $14.4M increase.</em></h1>
 <p>On December 15, supervisors will consider increasing the combined ceiling on six Public Works construction management and inspection contracts from $3.6 million to $18 million. The contracts would still end on January 12, 2029.</p>
 <h2>What would change?</h2><p>Each firm currently has a $200,000 annual cap, or $600,000 over three years. Each proposed amendment adds $2.4 million and replaces the annual limit with a $3 million cap for the term. Click a contractor to read its amendment.</p>
 <table><thead><tr><th>Firm</th><th>Contract</th><th>Proposed limit</th></tr></thead><tbody>${contractors.map((c) => `<tr><td><a href="${docs[c.code].url}">${x(c.name)}</a></td><td>${c.id}</td><td>${usd(c.after)}</td></tr>`).join("")}<tr><th>Combined limit</th><th>+400%</th><th>${usd(T.after)}</th></tr></tbody></table>
 <h2>Why now?</h2><p>Staff anticipate $17,914,000 in services across 12 potential projects. They say the annual caps are too low to support the capital plan. The county would assign work separately as needed, with funding split between the road and flood capital improvement funds.</p>
 <h2>What remains unknown?</h2><p>The new limits don’t show actual payments. Ask which work orders have been issued and how much each contractor has been paid.</p>
 <footer><a href="${docs["34-0"].url}">Staff report, pp. 2–4</a> · <a href="${docs["34-7"].url}">Contract summaries</a> · <a href="${featured.url}">County packet</a><p>Independent analysis · Snapshot from December 12, 2026 · Proposal pending at publication</p></footer></section>
 <section><header>Receipts <span>ORANGE COUNTY / PROJECT ESTIMATES</span></header><h1>Where the work could happen</h1>
 <p>These estimates cover management and inspection services only. The projects are potential assignments.</p>
 <table><thead><tr><th>Project</th><th>Estimated services</th></tr></thead><tbody>${projects.map((p) => `<tr><td>${x(p.name)}</td><td>${usd(p.amount)}</td></tr>`).join("")}<tr><th>Estimated total</th><th>${usd(T.estimate)}</th></tr></tbody></table>
 <p>The $86,000 difference between the proposed ceiling and estimated services does not establish any actual savings or spending.</p>
 <h2>Speak at the meeting</h2><p>December 15, 2026 at 9:30 AM Pacific · 400 W. Civic Center Drive, Santa Ana. Check the <a href="https://board.oc.gov/meetings-agendas">Board’s meeting page</a> for updates. The speaker portal opens one hour before the meeting. Sign up before Item 34 is read.</p>
 <footer><a href="${docs["34-8"].url}">Attachment H, project list</a> · <a href="${docs.board.url}">Board agenda, pp. 1–2 and 7</a><p>Independent analysis · Snapshot from December 12, 2026 · Proposal pending at publication</p></footer></section></html>`;
}
function exportReport(act) {
  if (act === "csv")
    return download(
      "OC-34-projects.csv",
      [
        "Number,Project,Estimated services USD,Source\r\n" +
          projects
            .map((p) =>
              [p.id, '"' + p.name.replaceAll('"', '""') + '"', p.amount, docs["34-8"].url].join(
                ",",
              ),
            )
            .join("\r\n"),
      ],
      "text/csv",
    );
  if (act === "download") return download("Receipts-OC-34.html", [reportHTML()], "text/html");
  const url = URL.createObjectURL(new Blob([reportHTML()], { type: "text/html" })),
    win = window.open(url, "_blank");
  if (win) win.addEventListener("load", () => win.print(), { once: true });
  else toast("Allow popups or download the brief.");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function save(id) {
  saved = saved.includes(id) ? saved.filter((i) => i !== id) : [...saved, id];
  const ok = persist("receipts-oc-saved", saved);
  $("#saveTitle").textContent = "Saved" + (saved.length ? " (" + saved.length + ")" : "");
  for (const el of document.querySelectorAll('#hero [data-do="save"]'))
    el.outerHTML = toggleSave(el.dataset.id);
  for (const el of document.querySelectorAll('#panel [data-do="save"]'))
    el.outerHTML = toggleSave(el.dataset.id);
  for (const old of stack)
    for (const el of old.node.querySelectorAll('[data-do="save"]'))
      el.outerHTML = toggleSave(el.dataset.id);
  toast(
    !ok
      ? "Updated for this session only"
      : saved.includes(id)
        ? "Item " + id + " saved"
        : "Item removed",
  );
}
document.addEventListener("submit", (e) => {
  if (e.target.id === "ask") {
    e.preventDefault();
    run();
  }
});
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (!dia.open) searchModal();
  }
  if (e.key === "Enter" && e.target.id === "query") {
    $("#matches button")?.click();
    e.preventDefault();
  }
  if (e.key === "Enter" && e.target.id === "question" && !e.shiftKey) {
    e.preventDefault();
    run();
  }
});
document.addEventListener("input", (e) => {
  switch (e.target.id) {
    case "area":
      filter = e.target.value;
      renderMap();
      break;
    case "query":
      matches(e.target.value);
      break;
    case "agendaFilter":
      drawAgenda();
      break;
    case "personal":
      renderDraftChange();
      break;
    case "question":
      $("#response").innerHTML = "";
      break;
    case "letter":
      e.target.dataset.dirty = "1";
      updateLetter();
      break;
  }
});
document.addEventListener("change", (e) => {
  if (["stance", "focus", "draftProj"].includes(e.target.id)) renderDraftChange();
  if (e.target.id === "sort") {
    sort = e.target.value;
    renderMap();
  }
});
dia.addEventListener("cancel", (e) => {
  e.preventDefault();
  close();
});
dia.addEventListener("click", (e) => {
  if (e.target === dia) {
    const r = dia.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      close();
  }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-do]");
  if (!b) return;
  const { do: act, id, doc, page, find, q } = b.dataset;
  if (b.closest("#results")) hideMatches();
  switch (act) {
    case "home":
      e.preventDefault();
      route("home");
      break;
    case "place":
      route("near/" + id);
      break;
    case "localproject":
      route("project/" + id);
      break;
    case "proposal":
      route("overview");
      break;
    case "localmap":
      filter = b.dataset.value;
      selected = Number(id);
      route("projects");
      break;
    case "back":
      back();
      if ($("#agendaRows")) drawAgenda();
      break;
    case "close":
      close();
      break;
    case "math":
      math();
      break;
    case "search":
      searchModal();
      if (b.closest("#results")) {
        $("#query").value = finder.value;
        matches(finder.value);
      }
      break;
    case "preset":
      $("#query").value = b.dataset.value;
      matches(b.dataset.value);
      $("#query").focus();
      break;
    case "agenda":
      agenda();
      break;
    case "saved":
      agenda(true);
      break;
    case "save":
      save(id);
      break;
    case "group":
      group = b.dataset.group;
      document
        .querySelectorAll('[data-do="group"]')
        .forEach((t) => t.classList.toggle("active", t === b));
      drawAgenda();
      break;
    case "item":
      item(id);
      break;
    case "tab":
      if (dia.open) close();
      navigate(b.dataset.tab);
      break;
    case "vendor":
      vendor(id);
      break;
    case "project":
      displayProject(id, true);
      break;
    case "cluster": {
      const p = projects.find((p) => p.id === +id),
        cluster = filteredProjects().filter((r) => r.area === p.area);
      if (cluster.length === 1) displayProject(cluster[0].id, true);
      else
        show(
          p.area,
          "Area / " + cluster.length + " projects",
          `<p>${usd(allsum(cluster))} in estimated services. Choose a project for its supporting record.</p>${cluster.map(projectRow).join("")}`,
        );
      break;
    }
    case "proof":
      paper(doc, page, find);
      break;
    case "page":
      paper(activePaper.doc, +page, activePaper.needle, true);
      break;
    case "ask":
      ask(id || "34", q || "");
      break;
    case "question":
      if (!busy) {
        $("#question").value = q;
        previewAnswer();
        dia.scrollTop = 0;
        $("#question").focus();
      }
      break;
    case "draft":
      draft(id, b.dataset.project, b.dataset.follow, b.dataset.place, b.dataset.focus);
      break;
    case "regenerate":
      fillDraft();
      break;
    case "copy":
      try {
        await navigator.clipboard.writeText($("#letter").value);
        toast("Draft copied");
      } catch {
        $("#letter").select();
        toast("Press ⌘C or Ctrl+C to copy");
      }
      break;
    case "handoff":
      handoff(id);
      break;
    case "copyPacket":
      try {
        await navigator.clipboard.writeText($("#packet").value);
        toast("Packet copied. Paste it in a new Claude chat.");
      } catch {
        $("#packet").closest("details").open = true;
        $("#packet").select();
        toast("Press ⌘C or Ctrl+C to copy");
      }
      break;
    case "validate":
      validateImport(id);
      break;
    case "settings":
      settings();
      break;
    case "connect":
      keys = {
        tavily: $("#tavilyKey").value.trim() || keys.tavily,
        anthropic: $("#anthropicKey").value.trim() || keys.anthropic,
        cli: $("#cli")?.checked ?? false,
      };
      back();
      if ($("#statusText")) $("#statusText").textContent = "Settings updated";
      toast("Settings applied for this tab");
      break;
    case "forget":
      keys = {};
      back();
      if ($("#statusText")) $("#statusText").textContent = "Using server settings";
      toast("Tab keys cleared");
      break;
    case "about":
      about();
      break;
    case "export":
      brief();
      break;
    case "download":
    case "csv":
    case "print":
      exportReport(act);
      break;
  }
});
const openSettings = location.hash === "#settings";
renderHero();
route(location.hash.slice(1), false);
if (openSettings) settings();
