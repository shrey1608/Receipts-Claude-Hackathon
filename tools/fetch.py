import concurrent.futures
import html
import json
import os
import re
import subprocess
from pathlib import Path

base = "https://ocagendaext.oc.gov"


def get(url, path):
    if not os.path.exists(path):
        assert url.startswith(base + "/")
        subprocess.run(
            ["curl", "-fLsS", "--max-time", "28", "--retry", "1", url, "-o", path],
            check=True,
        )


def clean(t):
    return " ".join(html.unescape(html.unescape(re.sub(r"<[^>]+>", " ", t))).split())


def rows(p):
    return [
        [clean(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", t, re.S)]
        + re.findall(r'href="(/(?:MeetingItemFiles|ExtDocViewer)/[0-9a-f-]+)"', t)
        for t in re.findall(r"<tr>(.*?)</tr>", Path(p).read_text(), re.S)
        if "<td" in t
    ]


get(base + "/MeetingItem/19dd7b1f-363d-4652-ac81-c902490aea63", "meeting.html")
agenda = [
    dict(id=n, title=t, url=base + link, files=[])
    for n, t, _, link in rows("meeting.html")
]


def item(a):
    id = a["id"]
    if id not in (
        "34",
        "29",
        "32",
        "37",
        "38",
        "S38H",
        "S38G",
        "S38E",
        "19",
        "S38N",
        "33",
        "35",
        "36",
    ):
        return
    get(a["url"], id + ".html")
    for i, row in enumerate(rows(id + ".html")):
        if len(row) != 6:
            continue
        typ, name, changed, title, _, url = row
        a["files"].append(dict(name=name, url=base + url, code=id + "-" + str(i)))


with concurrent.futures.ThreadPoolExecutor(4) as pool:
    list(pool.map(item, agenda))
Path("index.json").write_text(json.dumps(agenda))
files = [d for a in agenda for d in (a["files"] if a["id"] == "34" else a["files"][:1])]
files.append(
    dict(code="board", url=base + "/ExtDocViewer/4888c1aa-c7de-4379-94f4-1f8e280fdc6a")
)


def download(d):
    k = d["code"]
    get(d["url"], k + ".pdf")
    subprocess.run(["pdftotext", "-layout", k + ".pdf", k + ".txt"], check=True)
    print(k, os.stat(k + ".pdf").st_size, os.stat(k + ".txt").st_size, flush=True)


with concurrent.futures.ThreadPoolExecutor(4) as pool:
    list(pool.map(download, files))
