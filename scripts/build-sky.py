"""Build the compact sky catalog from HYG v4.1 and two Stellarium sky cultures."""

import argparse
import csv
import json
import re
from pathlib import Path

CONSTELLATIONS = {
    "And": "仙女", "Ant": "唧筒", "Aps": "天燕", "Aql": "天鹰", "Aqr": "宝瓶",
    "Ara": "天坛", "Ari": "白羊", "Aur": "御夫", "Boo": "牧夫", "Cae": "雕具",
    "Cam": "鹿豹", "Cap": "摩羯", "Car": "船底", "Cas": "仙后", "Cen": "半人马",
    "Cep": "仙王", "Cet": "鲸鱼", "Cha": "蝘蜓", "Cir": "圆规", "CMa": "大犬",
    "CMi": "小犬", "Cnc": "巨蟹", "Col": "天鸽", "Com": "后发", "CrA": "南冕",
    "CrB": "北冕", "Crt": "巨爵", "Cru": "南十字", "Crv": "乌鸦", "CVn": "猎犬",
    "Cyg": "天鹅", "Del": "海豚", "Dor": "剑鱼", "Dra": "天龙", "Equ": "小马",
    "Eri": "波江", "For": "天炉", "Gem": "双子", "Gru": "天鹤", "Her": "武仙",
    "Hor": "时钟", "Hya": "长蛇", "Hyi": "水蛇", "Ind": "印第安", "Lac": "蝎虎",
    "Leo": "狮子", "Lep": "天兔", "Lib": "天秤", "LMi": "小狮", "Lup": "豺狼",
    "Lyn": "天猫", "Lyr": "天琴", "Men": "山案", "Mic": "显微镜", "Mon": "麒麟",
    "Mus": "苍蝇", "Nor": "矩尺", "Oct": "南极", "Oph": "蛇夫", "Ori": "猎户",
    "Pav": "孔雀", "Peg": "飞马", "Per": "英仙", "Phe": "凤凰", "Pic": "绘架",
    "PsA": "南鱼", "Psc": "双鱼", "Pup": "船尾", "Pyx": "罗盘", "Ret": "网罟",
    "Scl": "玉夫", "Sco": "天蝎", "Sct": "盾牌", "Ser": "巨蛇", "Sex": "六分仪",
    "Sge": "天箭", "Sgr": "人马", "Tau": "金牛", "Tel": "望远镜", "Tri": "三角",
    "TrA": "南三角", "Tuc": "杜鹃", "UMa": "大熊", "UMi": "小熊", "Vel": "船帆",
    "Vir": "室女", "Vol": "飞鱼", "Vul": "狐狸",
}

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
