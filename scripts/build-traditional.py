"""Build the traditional asterism overlay from pinned Stellarium, HYG and OpenNGC extracts."""
import argparse
import csv
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "src/data"
# Non-HIP endpoints in this sky culture. Keep these as clusters, not artificial stars.
DSO = {"DSO:NGC2632": "M44", "DSO:NGC6475": "M7", "DSO:NGC6231": "NGC 6231"}


def region_table(description):
    table = description.split("### The list of Xingguans", 1)[1].split("### Deep Space Objects", 1)[0]
    regions, candidates = [], {}
    for row in table.splitlines():
        if not row.startswith("|<notr>"):
            continue
        fields = row.replace("<notr>", "").replace("</notr>", "").split("|")
        name = fields[1].strip()
        if not (fields[4] + fields[5]).strip():
            regions.append(name)
        elif not name.endswith("*"):
            candidates.setdefault(name, []).append(regions[-1])
    return regions, candidates


def region_for(name, candidates):
    if name in candidates and len(candidates[name]) == 1:
        return candidates[name][0]
    base, _, hint = name.partition("(")
    region = hint.rstrip(")")
    if region not in candidates.get(base, []):
        raise ValueError(f"Unresolved region: {name}")
    return region


def angle(raw):
    a, b, c = map(float, raw.split(":"))
    return (-1 if raw.startswith("-") else 1) * (abs(a) + b / 60 + c / 3600)


def build(args):
    source = json.loads(args.chinese.read_text(encoding="utf-8"))
    regions, candidates = region_table(args.description.read_text(encoding="utf-8"))
    base = {row[0] for row in json.loads((DATA / "sky.json").read_text())["stars"]}
    wanted = {hip for item in source["constellations"] for path in item["lines"] for hip in path if isinstance(hip, int)}
    names, extra = {}, []
    with args.hyg.open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream):
            if not row["hip"] or (hip := int(row["hip"])) not in wanted:
                continue
            names[hip] = list(dict.fromkeys(n["native"].split("[")[0] for n in source["common_names"][f"HIP {hip}"]))
            if hip not in base:
                extra.append([hip, float(row["ra"]), float(row["dec"]), float(row["mag"])])
    groups = []
    for item in source["constellations"]:
        name = item["common_name"]["native"]
        group = {"name": name, "region": region_for(name, candidates)}
        points = list(dict.fromkeys(hip for path in item["lines"] for hip in path))
        group["members"] = [hip for hip in points if hip in names]
        group["segments"] = [[a, b] for path in item["lines"] for a, b in zip(path, path[1:])
                             if a != b and a in names and b in names]
        if points[0] in DSO:
            group["cluster"] = DSO[points[0]]
        missing = [x for x in points if x not in names and x not in DSO]
        if missing:
            group["missing"] = missing
        groups.append(group)
    with args.ngc.open(encoding="utf-8", newline="") as stream:
        row = next(row for row in csv.DictReader(stream, delimiter=";") if row["Name"] == "NGC6231")
    cluster = {"designation": "NGC 6231", "name": "神宫", "raHours": round(angle(row["RA"]), 6),
               "decDegrees": round(angle(row["Dec"]), 6), "magnitude": float(row["V-Mag"])}
    return {"regions": regions, "groups": groups, "extra": extra, "names": names, "cluster": cluster}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ["hyg", "chinese", "description", "ngc"]:
        parser.add_argument(key, type=Path)
    parser.add_argument("--out", type=Path, default=DATA / "traditional.json")
    args = parser.parse_args()
    data = build(args)
    def compact(value):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    entries = []
    for key, value in data.items():
        block = compact(value)
        if key == "groups":
            block = "[\n    " + ",\n    ".join(map(compact, value)) + "\n  ]"
        entries.append(f'  "{key}": {block}')
    args.out.write_text("{\n" + ",\n".join(entries) + "\n}\n", encoding="utf-8")
    print({key: len(value) for key, value in data.items() if key != "cluster"})
