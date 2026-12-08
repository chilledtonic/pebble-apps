#!/usr/bin/env python3
"""Regenerates the STATIONS table in src/plugin/index.js from the MTA's station list, entrances and timetable."""

import collections
import csv
import io
import json
import os
import re
import urllib.request
import zipfile

URL = "https://data.ny.gov/resource/39hk-dx4f.csv?$limit=5000"
ENTRANCES_URL = "https://data.ny.gov/resource/i9wp-a4ja.csv?$limit=10000"
GTFS_URL = "https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip"
SCRIPT = os.path.join(os.path.dirname(__file__), "..", "src", "plugin", "index.js")

def download_csv(url):
    return list(csv.DictReader(io.StringIO(urllib.request.urlopen(url).read().decode("utf-8-sig"))))


rows = sorted(download_csv(URL), key=lambda r: r["gtfs_stop_id"])
# Per stop; an entrance some stops share ("A32; D20") is listed under each.
entrances = collections.defaultdict(list)
for e in download_csv(ENTRANCES_URL):
    if e["entry_allowed"] == "YES":
        point = [round(float(e["entrance_latitude"]), 5), round(float(e["entrance_longitude"]), 5)]
        for stop_id in e["gtfs_stop_id"].split(";"):
            if point not in entrances[stop_id.strip()]:
                entrances[stop_id.strip()].append(point)
# Every line the timetable stops at each platform, at any time of day or week.
gtfs = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(GTFS_URL).read()))
trip_routes = {t["trip_id"]: t["route_id"] for t in csv.DictReader(io.TextIOWrapper(gtfs.open("trips.txt"), "utf-8-sig"))}
stop_routes = collections.defaultdict(set)
for st in csv.DictReader(io.TextIOWrapper(gtfs.open("stop_times.txt"), "utf-8-sig")):
    stop_routes[st["stop_id"][:3]].add(trip_routes[st["trip_id"]])

complexes = collections.defaultdict(list)
for r in rows:
    complexes[r["complex_id"]].append(r)

lines = []
for cid in sorted(complexes, key=int):
    stops = complexes[cid]
    # The commonest of its stops' names; on a tie the longest, as the most specific ("168 St-Washington Hts").
    counts = collections.Counter(r["stop_name"] for r in stops)
    name = max(counts, key=lambda n: (counts[n], len(n), n))
    # [name, [[stop id, lat, lon, north label, south label, routes, its own name, [entrance lat, lon, ...]]...]]
    entry = [name, [[r["gtfs_stop_id"], round(float(r["gtfs_latitude"]), 5), round(float(r["gtfs_longitude"]), 5),
                     r["north_direction_label"], r["south_direction_label"],
                     " ".join(sorted(stop_routes[r["gtfs_stop_id"]])), r["stop_name"],
                     [x for point in entrances[r["gtfs_stop_id"]] for x in point]] for r in stops]]
    lines.append("  " + json.dumps(entry, ensure_ascii=False, separators=(",", ":")) + ",")

with open(SCRIPT) as f:
    script = f.read()
table = "// stations:begin\nvar STATIONS = [\n" + "\n".join(lines) + "\n];\n// stations:end"
script = re.sub(r"// stations:begin.*?// stations:end", lambda _: table, script, flags=re.S)
with open(SCRIPT, "w") as f:
    f.write(script)
print(f"{len(lines)} stations, {len(rows)} stops, {sum(len(e) for e in entrances.values())} entrances")
