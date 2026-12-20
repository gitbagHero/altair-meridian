"""Extract Messier entries from the pinned OpenNGC tables. See README for M102."""
import argparse
import csv
import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "src/data"
TYPES = {"G": "星系", "GCl": "球状星团", "OCl": "疏散星团", "PN": "星云",
         "Neb": "星云", "Cl+N": "星云", "HII": "星云", "RfN": "星云", "SNR": "星云",
         "*Ass": "其他", "**": "其他", "Other": "其他"}
NAMES = {1: "蟹状星云", 6: "蝴蝶星团", 8: "礁湖星云", 11: "野鸭星团", 16: "鹰状星云",
         17: "欧米伽星云", 20: "三叶星云", 24: "人马座恒星云", 27: "哑铃星云",
         31: "仙女座星系", 33: "三角座星系", 40: "温尼克双星", 42: "猎户座大星云",
         43: "德梅朗星云", 51: "涡状星系", 57: "环状星云", 63: "向日葵星系",
         64: "黑眼星系", 73: "宝瓶座星群", 76: "小哑铃星云", 81: "波德星系",
         82: "雪茄星系", 83: "南风车星系", 97: "猫头鹰星云", 101: "风车星系",
         102: "纺锤星系", 104: "草帽星系"}


def angle(value):
    h, m, s = map(float, value.split(":"))
    return round((-1 if value.startswith("-") else 1) * (abs(h) + m / 60 + s / 3600), 6)


def build(files):
    legacy = {item["designation"]: item["name"] for item in json.loads((DATA / "clusters.json").read_text())}
    entries = {}
    for path in files:
        with path.open(encoding="utf-8", newline="") as stream:
            for row in csv.DictReader(stream, delimiter=";"):
                if row["Type"] == "Dup" or (not row["M"] and row["Name"] != "NGC5866"):
                    continue
                number = 102 if row["Name"] == "NGC5866" else int(row["M"])
                if number in entries:
                    raise ValueError(f"Duplicate M{number}")
                code = f"M{number}"
                category = TYPES[row["Type"]]
                alt = re.sub(r"^([A-Za-z]+)0*", r"\1 ", row["Name"])
                entry = dict(designation=code, name=legacy.get(code, NAMES.get(number, code)),
                             category=category, other="" if alt == f"M {number}" else alt,
                             raHours=angle(row["RA"]), decDegrees=angle(row["Dec"]))
                if row["V-Mag"]:
                    entry["magnitude"] = float(row["V-Mag"])
                entries[number] = entry
    if set(entries) != set(range(1, 111)):
        raise ValueError("Expected M1 through M110")
    return [entries[n] for n in sorted(entries)]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("files", nargs=2, type=Path)
    parser.add_argument("--out", type=Path, default=DATA / "messier.json")
    args = parser.parse_args()
    args.out.write_text(json.dumps(build(args.files), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
