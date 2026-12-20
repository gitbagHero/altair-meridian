"""Collect HYG B-V values and extend the chart to magnitude 6.5."""
import argparse
import csv
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "src/data"
parser = argparse.ArgumentParser()
parser.add_argument("hyg", type=Path)
parser.add_argument("--out", type=Path, default=DATA / "faint.json")
args = parser.parse_args()
known = {row[0] for row in json.loads((DATA / "sky.json").read_text())["stars"]}
known.update(row[0] for row in json.loads((DATA / "traditional.json").read_text())["extra"])
extra, colors = [], {}
with args.hyg.open(encoding="utf-8", newline="") as stream:
    for row in csv.DictReader(stream):
        if not row["hip"]:
            continue
        hip = int(row["hip"])
        if hip not in known:
            if float(row["mag"]) > 6.5:
                continue
            extra.append([hip, float(row["ra"]), float(row["dec"]), float(row["mag"])])
        if row["ci"]:
            colors[hip] = float(row["ci"])
args.out.write_text(json.dumps(dict(stars=extra, colors=colors), separators=(",", ":")) + "\n")
print(len(extra), "added stars,", len(colors), "colors")
