const {
  readFileSync: read,
  writeFileSync: write,
  copyFileSync: copy,
  existsSync: exists,
} = require("node:fs");
const src = "node_modules/",
  dest = "public/";
const fonts = [
  "@fontsource-variable/inter",
  "@fontsource-variable/newsreader",
  "@fontsource/ibm-plex-mono",
];
[
  "inter-latin-wght-normal",
  "newsreader-latin-standard-normal",
  "newsreader-latin-standard-italic",
  "ibm-plex-mono-latin-500-normal",
].forEach((name, i) =>
  copy(
    src + fonts[[0, 1, 1, 2][i]] + "/files/" + name + ".woff2",
    dest + ["sans", "serif", "italic", "mono"][i] + ".woff2",
  ),
);
const icons =
  "arrow-right arrow-up-right arrow-left arrow-down arrow-down-right arrow-up clock-3 book-open bookmark bookmark-check search x check chevron-down chevron-left chevron-right chevron-up external-link file-text files folder-open download map map-pin circle-help landmark menu list filter sliders-horizontal history message-square-text pen-line pencil send sparkles scan-search copy calendar-days calendar-plus users globe folder-search building-2 scale receipt-text printer link-2 badge-check info circle-check calculator triangle-alert settings refresh-cw bolt chart-no-axes-column notebook-text panel-right-open corner-down-left plus minus zoom-in zoom-out target layers-3 mail lightbulb circle-dot list-filter".split(
    " ",
  );
let svg = '<svg xmlns="http://www.w3.org/2000/svg">';
for (const n of icons) {
  let file = src + "lucide-static/icons/" + n + ".svg";
  if (!exists(file)) {
    console.log(n);
    continue;
  }
  svg +=
    '<symbol id="' +
    n +
    '" viewBox="0 0 24 24">' +
    read(file, "utf8")
      .split(/<svg[^>]*>/)[1]
      .split("</svg>")[0] +
    "</symbol>";
}
write(dest + "icons.svg", svg + "</svg>");
const topo = require("topojson-client"),
  us = require("us-atlas/counties-10m.json");
const polys = us.objects.counties.geometries
  .filter((g) => ["06059", "06037", "06065", "06073", "06071"].includes(g.id))
  .map((g) => [g.id, topo.feature(us, g).geometry]);
write(dest + "geography.json", JSON.stringify(Object.fromEntries(polys)));
write(
  dest + "licenses.txt",
  [...fonts, "lucide-static", "us-atlas"]
    .map((n) => n + "\n" + read(src + n + "/LICENSE", "utf8"))
    .join("\n\n"),
);
