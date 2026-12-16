import { expect, it } from "vitest";
import { atlasMembers, divisions } from "./atlas";
import { byGroupName, groups, regions } from "./traditional";
import { createSkyFrame } from "./sky";
import { createLayers, showRegion } from "./sky-layers";

it("partitions the atlas into the enclosures, four sets of mansions and far south", () => {
  expect(divisions.flatMap(d => d.regions)).toEqual(regions);
  expect(divisions.map(d => d.regions.length)).toEqual([3, 7, 7, 7, 7, 1]);
  const layers = createLayers();
  for (const region of regions) {
    showRegion(layers, region);
    expect(layers.groups.every(g => g.region === region)).toBe(true);
    expect(layers.members).toEqual(new Set(groups.filter(g => g.region === region).flatMap(g => g.members)));
  }
  showRegion(layers);
  expect(layers.groups).toEqual(groups);
  expect(layers.focus).toBeUndefined();
});

it("resolves every group to stars or a cluster and reports members above the horizon", () => {
  const frame = createSkyFrame(new Date("2026-01-15T13:00Z"), { latitude: 39.9, longitude: 116.4 });
  for (const group of groups) {
    const entries = atlasMembers(group, frame);
    expect(entries.length).toBe(group.cluster ? 1 : group.members.length);
    expect(entries.every(e => Number.isFinite(e.altitude) && e.names.length)).toBe(true);
  }
  const entries = (name: string) => atlasMembers(byGroupName.get(name)!, frame);
  expect(entries("天狼")).toHaveLength(1);
  expect(entries("神宫(附尾宿)")[0].id).toBe("cluster:NGC 6231");
  expect(entries("十字架").every(e => e.altitude < 0)).toBe(true);
  expect(entries("太微右垣").some(e => e.altitude < 0)).toBe(true);
  expect(entries("太微右垣").some(e => e.altitude > 0)).toBe(true);
});
