"""Build the OC meeting snapshot from county-hosted PDFs. Requires Poppler."""

import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
work = Path(sys.argv[1] if len(sys.argv) > 1 else "..").resolve()
out = root / "public" / "papers"
out.mkdir(exist_ok=True)
items = json.loads((work / "index.json").read_text())
docs = {}
board = "https://ocagendaext.oc.gov/ExtDocViewer/4888c1aa-c7de-4379-94f4-1f8e280fdc6a"


def include(d):
    code = d["code"]
    pdf = work / (code + ".pdf")
    if not pdf.exists():
        return
    shutil.copyfile(pdf, out / pdf.name)
    raw = subprocess.check_output(["pdftotext", "-layout", str(pdf), "-"]).decode()
    d = dict(d, sha=hashlib.sha256(pdf.read_bytes()).hexdigest(), pages=[])
    for i, pg in enumerate(raw.split("\f")):
        if not pg.strip():
            continue
        pg = re.sub("[\x00-\x08\x0b\x0e-\x1f]", " ", pg)
        d["pages"].append(pg.strip("\n"))
    docs[code] = d


include(dict(name="Board meeting agenda", code="board", url=board))
for a in items:
    for f in a["files"]:
        include(f)
    a["page"] = next(
        (
            i + 1
            for i, pg in enumerate(docs["board"]["pages"])
            if re.search(r"^\s*" + a["id"] + r"\s*\.\s", pg, re.M)
        ),
        None,
    )
projects = []
# Approximate areas only. Preserve Attachment H spelling, including "Las Patrones Safety".
locations = [
    ("Dana Point Harbor", "Dana Point", -117.695, 33.458),
    ("Capistrano Beach", "Dana Point", -117.668, 33.453),
    ("Las Flores", "Las Flores", -117.63, 33.588),
    ("Modjeska Canyon", "Modjeska Grade", -117.638, 33.696),
    ("Silverado Canyon", "Bridge 0177", -117.626, 33.75),
    ("South County", "Patrones corridor", -117.615, 33.55),
    ("North Tustin", "Santa Clara & Yorba", -117.827, 33.767),
    ("Silverado Canyon", "Bridge 0174", -117.652, 33.746),
    ("Buena Park area", "Coyote Creek", -118.028, 33.873),
    ("Trabuco Canyon", "Trabuco Canyon", -117.59, 33.665),
    ("Upper Newport Bay", "Santa Ana–Delhi", -117.882, 33.654),
    ("Silverado Canyon", "Bridge 0175", -117.638, 33.748),
]
for line in docs["34-8"]["pages"][0].splitlines():
    m = re.match(r"\s*(\d+)\s+(.+?)\s+\$([0-9,]+)\s*$", line)
    if m:
        n = int(m[1])
        area, label, lng, lat = locations[n - 1]
        projects.append(
            dict(
                id=n,
                name=m[2],
                amount=int(m[3].replace(",", "")),
                area=area,
                label=label,
                lng=lng,
                lat=lat,
            )
        )
assert (
    len(projects) == 12
    and sum(x["amount"] for x in projects) == 17914000
    and "$17,914,000" in docs["34-8"]["pages"][0]
)
subs = [
    ["Arellano Associates", "Morgner Construction Management", "Ninyo & Moore"],
    ["Enterris Associates"],
    ["Aragon Geotech & Materials Testing"],
    ["SPECS Engineering Group"],
    ["Chandrani Havaldar Scheduling Services", "Synergy Project Delivery Partners"],
    ["Capo Projects Group", "Casamar Group", "Studio Re:Form"],
]
contractors = []
for n in range(1, 7):
    d = docs[f"34-{n}"]
    pg = d["pages"][0]
    amounts = [int(x.replace(",", "")) for x in re.findall(r"\$([0-9,]*[0-9])", pg)]
    assert amounts[:3] == [200000, 2400000, 3000000]
    cid = re.search(r"MA-080-\d+", pg)[0]
    assert cid in docs["34-0"]["pages"][2]
    name = d["name"].split(" with ")[1]
    contractors.append(
        dict(
            id=cid,
            code=d["code"],
            name=name,
            letter=chr(64 + n),
            before=amounts[2] - amounts[1],
            change=amounts[1],
            after=amounts[2],
            subs=subs[n - 1],
            area=["Orange", "Irvine", "Anaheim", "Fontana", "Irvine", "Santa Ana"][
                n - 1
            ],
        )
    )
data = dict(
    meeting="https://ocagendaext.oc.gov/MeetingItem/19dd7b1f-363d-4652-ac81-c902490aea63",
    date="2026-12-15",
    checked="2026-12-12",
    items=items,
    docs=docs,
    projects=projects,
    contractors=contractors,
)
(root / "public/records.json").write_text(json.dumps(data, ensure_ascii=False))
print(
    len(items),
    "items;",
    len(docs),
    "records;",
    sum(len(x["pages"]) for x in docs.values()),
    "pages;",
    [a["id"] for a in items if not a["page"]],
)
