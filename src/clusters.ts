import messier from "./data/messier.json";
import data from "./data/traditional.json";
import clusters from "./data/clusters.json";
import { horizontalPosition, projectStar } from "./sky";
import type { Point, SkyFrame } from "./sky";

export const categories = ["星系", "星云", "球状星团", "疏散星团", "其他"] as const;
export type Category = typeof categories[number];
export const legacyCodes = new Set([...clusters, data.cluster].map(item => item.designation));
export const deepSky = [
  ...messier,
  ...[...clusters, data.cluster].filter(item => !item.designation.startsWith("M")).map(item => ({
    ...item, category: item.designation === "NGC 5139" ? "球状星团" : "疏散星团", other: "",
  })),
].map(item => ({
  ...item, category: item.category as Category,
  kind: item.category.endsWith("星团") ? "cluster" as const : "deep" as const,
  id: (item.category.endsWith("星团") ? "cluster:" : "deep:") + item.designation,
}));
export const clusterCatalog = deepSky.filter(item => legacyCodes.has(item.designation));
export const clusterLabelZoom = 2;

interface ClusterViewport {
  center: Point;
  scale: number;
  width: number;
  height: number;
}

export function visibleClusters(frame: SkyFrame, { center, scale, width, height }: ClusterViewport) {
  const markers = [];
  for (const { name, designation, raHours, decDegrees, id, category } of deepSky) {
    const position = frame.fromJ2000({ raHours, decDegrees });
    if (horizontalPosition(position, frame).altitude < 0) continue;
    const point = projectStar(position, frame);
    const x = point.x * scale;
    const y = point.y * scale;
    const screenX = center.x + x;
    const screenY = center.y + y;
    if (screenX < 0 || screenX >= width || screenY < 0 || screenY >= height) continue;
    markers.push({ id, category, designation, label: name === designation ? name : `${name} · ${designation}`, x, y });
  }
  return markers;
}
