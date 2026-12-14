"""Build the compact sky catalog from HYG v4.1 and two Stellarium sky cultures."""

import argparse
import csv
import json
import re
from pathlib import Path

NAME_FILE = Path(__file__).resolve().parents[1] / "src/data/constellation-names.json"
CONSTELLATIONS = json.loads(NAME_FILE.read_text(encoding="utf-8"))

ALIASES = {11767: "北极星", 91262: "织女星", 97649: "牛郎星"}


def read_regions(description):
    table = description.split("### The list of Xingguans", 1)[1].split("### Deep Space Objects", 1)[0]
    region = ""
    groups = {}
    for row in table.splitlines():
        fields = row.split("|")
        if len(fields) != 7 or not fields[1].startswith("<notr>"):
            continue
        name = fields[1].removeprefix("<notr>").removesuffix("</notr>").strip()
        if not (fields[4] + fields[5]).strip():
            region = name
        else:
            groups.setdefault(name, set()).add(region)
    return groups


def build_catalog(hyg, modern, chinese, description):
    modern_lines = [
        {"name": CONSTELLATIONS[item["id"].split()[-1]] + "座", "paths": item["lines"]}
        for item in modern["constellations"]
    ]
    endpoints = {hip for item in modern_lines for path in item["paths"] for hip in path}
    groups = read_regions(description)
    members = {}
    for item in chinese["constellations"]:
        name = item["common_name"]["native"]
        for path in item["lines"]:
            for hip in path:
                members.setdefault(hip, set()).add(name)

    stars, details = [], []
    for row in csv.DictReader(hyg):
        if not row["hip"]:
            continue
        hip = int(row["hip"])
        magnitude = float(row["mag"])
        if magnitude > 5.5 and hip not in endpoints:
            continue
        stars.append([hip, float(row["ra"]), float(row["dec"]), magnitude])
        key = f"HIP {hip}"
        names = chinese["common_names"].get(key, [])
        if not names or magnitude > 2.8:
            continue
        traditional, _, region_hint = names[0]["native"].partition("[")
        prefix = re.sub(r"增?[一二三四五六七八九十廿卅百]+$", "", traditional)
        names_from_lines = [name for name in members.get(hip, []) if name.split("(")[0] == prefix]
        group = names_from_lines[0] if len(names_from_lines) == 1 else prefix
        regions = groups.get(group, groups.get(prefix, set()))
        hint = region_hint.rstrip("]")
        region = hint if hint in regions else next(iter(regions)) if len(regions) == 1 else ""
        english = row["proper"] or next(
            (item["english"] for item in modern["common_names"].get(key, []) if item.get("english")),
            row["bf"].strip(),
        )
        details.append({
            "hip": hip, "name": traditional, "alias": ALIASES.get(hip, ""), "english": english,
            "asterism": group.split("(")[0] if regions else "",
            "region": region,
            "constellation": row["con"],
        })

    kept = {star[0] for star in stars}
    for constellation in modern_lines:
        # Keep adjacent segments only when both component stars exist in HYG.
        constellation["paths"] = [
            [left, right]
            for path in constellation["paths"]
            for left, right in zip(path, path[1:])
            if left in kept and right in kept
        ]
    return {"stars": stars, "constellations": modern_lines, "details": details}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hyg", type=Path)
    parser.add_argument("modern", type=Path)
    parser.add_argument("chinese", type=Path)
    parser.add_argument("description", type=Path)
    parser.add_argument("--out", type=Path, default=Path("src/data/sky.json"))
    args = parser.parse_args()
    with args.hyg.open(newline="", encoding="utf-8") as hyg:
        catalog = build_catalog(
            hyg, json.loads(args.modern.read_text()), json.loads(args.chinese.read_text()),
            args.description.read_text(),
        )
    args.out.parent.mkdir(parents=True, exist_ok=True)
    blocks = []
    for section, rows in catalog.items():
        items = ",\n".join("    " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in rows)
        blocks.append(f'  "{section}": [\n{items}\n  ]')
    args.out.write_text("{\n" + ",\n".join(blocks) + "\n}\n", encoding="utf-8")
    print(", ".join(f"{len(rows)} {section}" for section, rows in catalog.items()))


if __name__ == "__main__":
    main()
