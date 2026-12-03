"""Build the city index from the GeoNames CN.zip and cities15000.zip extracts."""

import argparse
from io import TextIOWrapper
import json
from pathlib import Path
import re
from zipfile import ZipFile
from opencc import OpenCC

CHINESE_NAME = re.compile(r"[\u3400-\u9fff]{2,}")
ADMIN_SEAT = {"PPLC", "PPLA", "PPLA2"}
WORLD_CITY = ADMIN_SEAT | {"PPLA3", "PPLA4", "PPLG", "PPL"}
PREFERRED = {"1816670": "北京", "2147714": "悉尼"}
SIMPLIFY = OpenCC("t2s")


def rows(path):
    with ZipFile(path) as archive:
        with TextIOWrapper(archive.open(path.stem + ".txt"), encoding="utf-8") as stream:
            for line in stream:
                yield line.rstrip("\n").split("\t")


def chinese_names(row):
    return list(dict.fromkeys(
        name for name in row[3].split(",") if CHINESE_NAME.fullmatch(name)
    ))


def city(row, provinces):
    # The column layout and feature categories are documented by GeoNames.
    names = chinese_names(row)
    if CHINESE_NAME.fullmatch(row[1]) and row[1] not in names:
        names.insert(0, row[1])
    simplified = [SIMPLIFY.convert(candidate) for candidate in names]
    name = PREFERRED.get(row[0]) or (simplified[0] if simplified else row[1])
    return {
        "id": int(row[0]), "name": name, "english": row[2] or row[1],
        "aliases": [candidate for candidate in dict.fromkeys(names + simplified) if candidate != name],
        "latitude": float(row[4]), "longitude": float(row[5]), "country": row[8],
        "admin": provinces.get(row[10], "") if row[8] == "CN" else "",
        "timeZone": row[17], "population": int(row[14]),
    }


def build(china, world):
    provinces, seats, prefectures = {}, {}, {}
    for row in rows(china):
        if not row[17]:
            continue
        if row[7] == "ADM1":
            names = chinese_names(row)
            provinces[row[10]] = SIMPLIFY.convert(names[0]) if names else row[1]
        if row[7] in ADMIN_SEAT and row[6] == "P":
            seats[row[0]] = row
        if row[7] == "ADM2" and any(name.endswith("市") for name in chinese_names(row)):
            prefectures[(row[10], row[11])] = row

    covered = {(row[10], row[11]) for row in seats.values()}
    for key, row in prefectures.items():
        if key not in covered:
            seats[row[0]] = row
    for row in rows(world):
        if row[17] and (row[7] == "PPLC" or (row[7] in WORLD_CITY and int(row[14]) >= 1_000_000)):
            seats.setdefault(row[0], row)
    return [city(row, provinces) for _, row in sorted(seats.items(), key=lambda entry: int(entry[0]))]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("china", type=Path)
    parser.add_argument("world", type=Path)
    parser.add_argument("--out", type=Path, default=Path("src/data/cities.json"))
    args = parser.parse_args()
    cities = build(args.china, args.world)
    with args.out.open("w", encoding="utf-8") as output:
        output.write("[\n")
        output.write(",\n".join("  " + json.dumps(item, ensure_ascii=False, separators=(",", ":")) for item in cities))
        output.write("\n]\n")
    print(f"Indexed {len(cities)} places")


if __name__ == "__main__":
    main()
