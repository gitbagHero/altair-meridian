import { expect, it } from "vitest";
import sky from "./data/sky.json";
import clusters from "./data/clusters.json";
import data from "./data/traditional.json";
import { byGroupName, exampleGroups, groups, memberNames, regions } from "./traditional";
import { createSkyFrame, horizontalPosition } from "./sky";

it("resolves every traditional segment and all regions without joining across absent coordinates", () => {
  const stars = new Set([...sky.stars, ...data.extra].map(row => row[0]));
  expect(stars.size).toBe(sky.stars.length + data.extra.length);
  expect(new Set(groups.map(g => g.region))).toEqual(new Set(regions));
  expect(regions.filter(r => r.endsWith("垣"))).toHaveLength(3);
  expect(regions.filter(r => r.endsWith("宿"))).toHaveLength(28);
  expect(byGroupName.size).toBe(312);
  expect(memberNames.size).toBe(1399);
  const ids = [...clusters, data.cluster].map(c => c.designation);
  for (const g of groups) {
    if (g.cluster) expect(ids).toContain(g.cluster);
    else expect(g.members.length).toBeGreaterThan(0);
    expect(g.members.every(id => stars.has(id) && memberNames.has(id))).toBe(true);
    expect(g.segments.every(([a,b]) => a !== b && g.members.includes(a) && g.members.includes(b))).toBe(true);
  }
  expect(groups.filter(g => g.missing)).toHaveLength(4);
  expect(byGroupName.get("海山")!.segments).not.toContainEqual([51232, 56606]);
  expect(byGroupName.get("三公(紫微垣)")!.region).toBe("紫微垣");
  expect(byGroupName.get("三公(太微垣)")!.region).toBe("太微垣");
});

it("validates the five pilot fields and their modern counterparts", () => {
  expect(exampleGroups.every(Boolean)).toBe(true);
  expect(byGroupName.get("北斗")).toMatchObject({ region: "紫微垣", members: [54061,53910,58001,59774,62956,65378,67301] });
  for (const [name, hip, region, modern] of [
    ["河鼓", 97649, "牛宿", "天鹰座"], ["织女", 91262, "牛宿", "天琴座"],
    ["天津", 102098, "女宿", "天鹅座"], ["参宿", 27989, "参宿", "猎户座"],
    ["心宿", 80763, "心宿", "天蝎座"],
  ] as const) {
    expect(byGroupName.get(name)!.members).toContain(hip);
    expect(byGroupName.get(name)!.region).toBe(region);
    expect(sky.constellations.find(c => c.name === modern)!.paths.flat()).toContain(hip);
  }
  const pleiades = clusters.find(c => c.designation === "M45")!;
  const members = byGroupName.get("昴宿")!.members;
  expect(members).toHaveLength(7);
  for (const id of members) {
    const [,ra,dec] = [...sky.stars, ...data.extra].find(s => s[0] === id)!;
    expect(Math.hypot((ra - pleiades.raHours) * 15, dec - pleiades.decDegrees)).toBeLessThan(2);
  }
});

it("uses actual horizon visibility for Beijing's winter and summer examples", () => {
  for (const [month, name] of [["01", "参宿"], ["01", "昴宿"], ["08", "心宿"], ["08", "河鼓"], ["08", "北斗"]]) {
    const frame = createSkyFrame(new Date(`2026-${month}-15T13:00:00Z`), { latitude: 39.9, longitude: 116.4 });
    expect(byGroupName.get(name)!.members.every(hip => {
      const [, raHours, decDegrees] = [...sky.stars, ...data.extra].find(s => s[0] === hip)!;
      return horizontalPosition(frame.fromJ2000({ raHours, decDegrees }), frame).altitude > 0;
    })).toBe(true);
  }
});
