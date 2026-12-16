import traditional from "./data/traditional.json";
import sky from "./data/sky.json";
import { clusterCatalog } from "./clusters";
import { solarBodies } from "./planets";
import type { Point } from "./sky";

const baseHips = new Set(sky.stars.map(star => star[0]));
const details = new Map(sky.details.map(star => [star.hip, star]));
export const stars = [...sky.stars, ...traditional.extra].map(([hip, raHours, decDegrees, magnitude]) => {
  const info = details.get(hip);
  return { supplementary: !baseHips.has(hip), kind: "star" as const, id: starId(hip), name: info?.name ?? `HIP ${hip}`, hip, raHours, decDegrees, magnitude, info };
});
export const targets = [
  ...stars,
  ...solarBodies.map(item => ({ ...item, id: planetId(item.name) })),
  ...clusterCatalog.map(cluster => ({ ...cluster, kind: "cluster" as const, id: clusterId(cluster.designation) })),
];
export type Target = (typeof targets)[number];
export const targetById = new Map(targets.map(target => [target.id, target]));

export function starId(hip: number) { return `star:${hip}`; }
export function planetId(name: string) { return `planet:${name}`; }
export function clusterId(code: string) { return `cluster:${code}`; }

export function describeTarget(target: Target) {
  if (target.kind === "sun") return { aliases: "Sun", group: "太阳系恒星" };
  if (target.kind === "moon") return { aliases: "Moon", group: "地球的天然卫星" };
  if (target.kind === "planet") return { aliases: target.body, group: "太阳系行星" };
  if (target.kind === "cluster") return { aliases: target.designation, group: "星团" };
  const star = target.info;
  if (!star) return { aliases: "", group: "恒星" };
  const kind = star.region.endsWith("宿") ? "二十八宿" : star.region.endsWith("垣") ? "三垣" : "星区";
  return {
    aliases: [star.alias, star.english].filter(Boolean).join(" · "),
    group: [
      star.asterism && `${star.asterism}（星官）`,
      star.region && `${star.region}（${kind}）`,
    ].filter(Boolean).join(" · "),
  };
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
