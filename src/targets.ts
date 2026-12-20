import faint from "./data/faint.json";
import { groups, memberNames, type Asterism } from "./traditional";
import traditional from "./data/traditional.json";
import sky from "./data/sky.json";
import { deepSky } from "./clusters";
import { solarBodies } from "./planets";
import type { Point } from "./sky";

const baseHips = new Set(sky.stars.map(star => star[0]));
const extraHips = new Set(traditional.extra.map(star => star[0]));
const colors: Record<number, number | undefined> = faint.colors;
const details = new Map(sky.details.map(star => [star.hip, star]));
export const stars = [...sky.stars, ...traditional.extra, ...faint.stars].map(([hip, raHours, decDegrees, magnitude]) => {
  const info = details.get(hip);
  return {
    supplementary: extraHips.has(hip), faint: !baseHips.has(hip) && !extraHips.has(hip),
    colorIndex: colors[hip], kind: "star" as const, id: starId(hip),
    name: info?.name ?? memberNames.get(hip)?.[0] ?? `HIP ${hip}`, hip, raHours, decDegrees, magnitude, info,
  };
});
export const targets = [
  ...stars,
  ...solarBodies.map(item => ({ ...item, id: planetId(item.name) })),
  ...deepSky,
];
export type Target = (typeof targets)[number];
export const targetById = new Map(targets.map(target => [target.id, target]));

export function starId(hip: number) { return `star:${hip}`; }
export function planetId(name: string) { return `planet:${name}`; }
export function clusterId(code: string) { return `cluster:${code}`; }

export const memberships = new Map<string, Asterism[]>();
for (const group of groups) {
  const ids = group.cluster ? [clusterId(group.cluster)] : group.members.map(starId);
  for (const id of ids) memberships.set(id, [...memberships.get(id) ?? [], group]);
}

export function starAliases(star: typeof stars[number]) {
  const traditionalAliases = memberNames.get(star.hip)?.slice(1) ?? [];
  const aliases = [star.info?.alias, star.info?.english, ...traditionalAliases];
  return [...new Set(aliases.filter(alias => alias && alias !== star.name && alias + "星" !== star.info?.alias))];
}

export function describeTarget(target: Target) {
  if (target.kind === "sun") return { aliases: "Sun", group: "太阳系恒星" };
  if (target.kind === "moon") return { aliases: "Moon", group: "地球的天然卫星" };
  if (target.kind === "planet") return { aliases: target.body, group: "太阳系行星" };
  const cluster = "category" in target;
  const aliases = cluster ? target.designation : starAliases(target).join(" · ");
  const entries = memberships.get(target.id) ?? [];
  const names = entries.map(entry => entry.name);
  const regions = new Set(entries.map(entry => entry.region));
  // Retain the two named additional stars outside the line catalogue.
  if (!cluster && !entries.length && target.info) {
    names.push(target.info.asterism);
    regions.add(target.info.region);
  }
  const parts = [...regions].map(region => {
    const kind = region.endsWith("宿") ? "二十八宿" : region.endsWith("垣") ? "三垣" : "星区";
    return region + "（" + kind + "）";
  });
  if (names.length) parts.unshift(names.join("、") + "（星官）");
  if (cluster) {
    parts.unshift([target.category, target.other].filter(Boolean).join(" · "));
    if (target.designation === "M102") parts.push("候选天体，归属有争议");
  }
  return { aliases, group: parts.join(" · ") || "恒星" };
}

export interface Marker extends Point {
  id: string;
  radius: number;
  faint?: boolean;
}

export function nearestTarget(markers: readonly Marker[], x: number, y: number) {
  let best: string | undefined;
  let distance = Infinity;
  for (const marker of markers) {
    const d = Math.hypot(marker.x - x, marker.y - y);
    if (d > (marker.faint ? 4 : 10)) continue;
    // Prefer the actual disk to an overlapping hit area of another object.
    const score = Math.max(0, d - marker.radius) + d / 100 + (marker.faint ? 0.1 : 0);
    if (score >= distance) continue;
    best = marker.id;
    distance = score;
  }
  return best;
}
