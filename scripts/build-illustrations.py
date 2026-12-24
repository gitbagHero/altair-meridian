"""Extract three-star anchors from Stellarium modern and extra positions from HYG."""
import csv
import json
import sys
from pathlib import Path

base = Path(__file__).resolve().parents[1] / "src"
modern = json.loads(Path(sys.argv[1]).read_text())
art = []
for item in modern["constellations"]:
    if not (image := item.get("image")):
        continue
    file = image["file"]
    assert (base / "panorama" / file).is_file() and len(image["anchors"]) == 3
    art.append({"file": file, "size": image["size"], "anchors": image["anchors"]})
assert len(art) == 85
missing = {anchor["hip"] for image in art for anchor in image["anchors"]}
for name, key in [("sky", "stars"), ("traditional", "extra"), ("faint", "stars")]:
    missing.difference_update(row[0] for row in json.loads((base / "data" / (name+".json")).read_text())[key])
with Path(sys.argv[2]).open(newline="",encoding="utf8") as stream:
    extra = [{"hip": int(row["hip"]), "raHours": float(row["ra"]), "decDegrees": float(row["dec"])}
             for row in csv.DictReader(stream) if row["hip"] and int(row["hip"]) in missing]
assert {star["hip"] for star in extra} == missing
(base / "panorama" / "artwork.json").write_text(json.dumps({"art":art,"extra":extra},separators=(",",":"))+"\n")
