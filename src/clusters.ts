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

export const deepModes = ["自动", "全部", ...categories, "关闭"] as const;
export type DeepMode = typeof deepModes[number];
export const symbols: Record<Category, string> = {
  星系: "⬭", 星云: "□", 球状星团: "⊕", 疏散星团: "◌", 其他: "◇",
};

export function displayDeep(mode: DeepMode, item: { category: Category; designation: string }, zoom: number) {
  if (mode === "自动") return zoom >= clusterLabelZoom && (legacyCodes.has(item.designation) || zoom >= 3);
  return mode === "全部" || mode === item.category;
}

export function drawDeepSymbol(ctx: CanvasRenderingContext2D, category: Category, x: number, y: number, radius: number) {
  const r = radius;
  ctx.beginPath();
  ctx.setLineDash(category === "疏散星团" ? [2, 2] : []);
  switch (category) {
    case "星系": ctx.ellipse(x, y, r, r / 2, -0.55, 0, Math.PI * 2); break;
    case "星云": ctx.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); break;
    case "其他":
      ctx.moveTo(x, y - r); ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); break;
    default:
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (category === "球状星团") {
        ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
        ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
      }
  }
  ctx.stroke();
}
