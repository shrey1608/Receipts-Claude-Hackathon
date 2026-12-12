// US Atlas county polygons rendered locally. Circles mark approximate areas, not project parcels.
export function projectMap(geo, projects, selected, matches) {
  const xy = ([lng, lat]) => [(lng + 118.166) * 796, (33.994 - lat) * 874];
  const path = (id) => {
    const p = geo[id],
      polys = p.type === "Polygon" ? [p.coordinates] : p.coordinates;
    return polys
      .map((poly) =>
        poly
          .map(
            (ring) => "M" + ring.map((pair) => xy(pair).map(Math.round).join(",")).join("L") + "Z",
          )
          .join(""),
      )
      .join("");
  };
  const groups = projects.reduce((g, p) => {
    (g[p.area] ??= []).push(p);
    return g;
  }, {});
  const pins = Object.entries(groups)
    .map(([area, group]) => {
      const p = group[0],
        [cx, cy] = xy([p.lng, p.lat]);
      const filtered = group.filter((p) => matches.some((m) => m.id === p.id));
      const hit = group.some((p) => p.id === selected);
      const r = Math.max(10, Math.sqrt(group.reduce((n, p) => n + p.amount, 0) / 6000000) * 28);
      return `<button class="mapDot ${hit ? "hot" : ""}" style="--s:${(r * 2) / 6.6}%;left:${cx / 6.6}%;top:${cy / 5.6}%" data-do="cluster" data-id="${p.id}" aria-label="${area}, ${group.length} project${group.length === 1 ? "" : "s"}" title="${area}" ${filtered.length ? "" : "disabled"}>${group.length === 1 ? "" : group.length}</button>`;
    })
    .join("");
  const lines = [
    [-117.976, 33.922, "FULLERTON", 1],
    [-117.91, 33.827, "ANAHEIM", 1],
    [-117.918, 33.742, "SANTA ANA", 1],
    [-117.779, 33.682, "IRVINE", 1],
    [-117.981, 33.596, "Huntington Beach", 0],
    [-117.926, 33.553, "Newport Beach", 0],
    [-117.801, 33.431, "Dana Point", 0],
    [-117.537, 33.814, "RIVERSIDE CO.", 0],
    [-118.077, 33.96, "LOS ANGELES CO.", 0],
    [-117.624, 33.793, "Silverado", 0],
    [-117.689, 33.507, "San Juan Capistrano", 0],
  ];
  return `<svg viewBox="0 0 660 560" aria-hidden="true" class="geomap"><defs>
 <pattern id="grid" height="25" width="25" patternUnits="userSpaceOnUse"><path d="M0 0h25v25" stroke="#999e95" fill="none" opacity=".24" stroke-width=".9"/></pattern>
 <pattern id="city" width="45" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(27)"><path d="M0 0H45V36H0ZM0 15H45M11 0V36M30 15V36" stroke="#fffdf6" opacity=".95" stroke-width="1.5" fill="none"/></pattern>
 <path id="outline" d="${path("06059")}"/><clipPath id="county"><use href="#outline"/></clipPath>
 </defs><rect width="660" height="560" fill="#d5e3e2"/>
 ${["06037", "06065", "06073", "06071"].map((id) => `<path d="${path(id)}" fill="#e1e2da" stroke="#c6c8be"/>`).join("")}
 <rect width="660" height="560" fill="url(#grid)"/>
 <use href="#outline" fill="#f0ebdb"/><use href="#outline" fill="url(#city)"/>
 <g clip-path="url(#county)"><path d="M205 23l80 71 86 43-48 86 108 53 12 44 123 160 60-380z" fill="#cdd8be"/>
 ${Array.from({ length: 16 }, (_, i) => `<path d="M245 ${28 - i * 8}q80 92 155 124t78 105T600 ${380 - i * 16}" fill="none" stroke="#bac9ad" stroke-width="1"/>`).join("")}
 <path d="M65 65L171 133 218 189 259 228 338 275 366 317 399 411 455 566M90 27L117 96 127 184 206 263 270 276 345 302 391 310M45 196L211 185 305 165 369 70M78 87L205 94 335 96M165 22L164 184 185 244 240 264 268 315M278 17L277 150 339 209 438 257 427 375 393 416" stroke="#fffdf8" fill="none" stroke-width="5"/>
 <path d="M65 65L171 133 218 189 259 228 338 275 366 317 399 411 455 566M90 27L117 96 127 184 206 263 270 276 345 302 391 310" stroke="#c1b8a6" fill="none" stroke-width="1.4"/>
 <path d="M355 74L232 140 208 198 159 248 139 307" stroke="#accdcb" fill="none" stroke-width="3"/></g>
 <use href="#outline" stroke="#656958" stroke-width="1.6" fill="none"/>
 ${lines
   .map(([lng, lat, label, strong]) => {
     const [x, y] = xy([lng, lat]);
     return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${strong ? 11 : 12}" fill="#555a4e" font-weight="${strong ? 720 : 550}" letter-spacing="${strong ? 1.4 : 0}">${label}</text>`;
   })
   .join("")}
 <text x="66" y="416" font-family="Georgia" font-size="18" font-style="italic" letter-spacing="2" fill="#547573">Pacific Ocean</text>
 <g transform="translate(615 50)" text-anchor="middle"><text font-size="14" font-weight="700" y="-7">N</text><path d="M0 0l8 29-8-6-8 6Z" fill="#293731"/></g>
 </svg>${pins}`;
}
