import { normalize, search, usd } from "./model.js";

// Areas summarize the selected estimate rows from Attachment H. No address or GPS required.
export const places = [
  [
    "Silverado Canyon",
    [5, 8, 12],
    "The county is considering three bridge replacements along Silverado Canyon Road.",
  ],
  [
    "Dana Point",
    [1, 2],
    "The county is considering dock replacement at the harbor and work at Capistrano Beach.",
  ],
  ["Coyote Creek", [9], "The OC Loop project follows Coyote Creek Channel in the Buena Park area."],
  [
    "Las Flores",
    [3],
    "The proposal lists improvements to the Las Flores gateway and repairs to the pavement.",
  ],
  ["Modjeska Canyon", [4], "The county is considering road and drainage work on Modjeska Grade."],
  ["North Tustin", [7], "The proposal lists improvements at Santa Clara Avenue and Yorba Street."],
  [
    "Trabuco Canyon",
    [10],
    "The project list includes a possible replacement of the Trabuco Canyon bridge.",
  ],
  [
    "Upper Newport Bay",
    [11],
    "The county is considering improvements to the Santa Delhi Channel near the bay.",
  ],
  [
    "South County",
    [6],
    "The county lists a possible safety project along the Las Patrones corridor.",
  ],
].map(([name, ids, summary]) => ({
  name,
  ids,
  summary,
  slug: normalize(name).replaceAll(" ", "-"),
}));
export const friendly = {
  1: "Dana Point dock replacement",
  2: "Capistrano Beach adaptation",
  3: "Las Flores gateway and paving",
  4: "Modjeska Grade road and drainage",
  5: "Silverado Canyon Bridge 0177",
  6: "Las Patrones safety improvements",
  7: "Santa Clara Avenue and Yorba Street",
  8: "Silverado Canyon Bridge 0174",
  9: "OC Loop at Coyote Creek",
  10: "Trabuco Canyon bridge replacement",
  11: "Santa Delhi Channel improvements",
  12: "Silverado Canyon Bridge 0175",
};
export function localMatches(data, input) {
  const q = normalize(input);
  if (!q && input.trim()) return [];
  const found = places.filter((p) => !q || normalize(p.name).includes(q));
  const areaRows = found.map((p) => ({
    action: "place",
    id: p.slug,
    label: p.name,
    info: p.ids.length + " project" + (p.ids.length === 1 ? "" : "s"),
    icon: "map-pin",
  }));
  if (!q) return areaRows;
  const covered = new Set(found.flatMap((p) => p.ids));
  const other = search(data, input).filter((r) => r.type !== "Project" || !covered.has(r.id));
  const projects = other
    .filter((r) => r.type === "Project")
    .map((r) => {
      const p = data.projects.find((p) => p.id === r.id);
      return {
        action: "localproject",
        id: p.id,
        label: friendly[p.id],
        info: usd(p.amount) + " estimate",
        icon: "map-pin",
      };
    });
  const records = other
    .filter((r) => r.type !== "Project")
    .map((r) =>
      r.type === "Item"
        ? {
            action: r.id === "34" ? "proposal" : "item",
            id: r.id,
            label: r.name,
            info: (r.desc.includes("Deleted") ? "Deleted · " : "") + "Item " + r.id,
            icon: "file-text",
          }
        : { action: "vendor", id: r.id, label: r.name, info: "Contractor", icon: "building-2" },
    );
  return [...areaRows, ...projects, ...records];
}
