import { cell, category, edition, edges, parseAtlas } from "./atlas";
import index from "./atlas-index.json";
import type { Site } from "../favorites";

const bins: Record<number, number> = index.bins;
export function indexed(site: Site) {
  const id = cell(site);
  return id === undefined ? undefined : bins[id];
}
export function regional(site: Site, year: number, level?: number) {
  if (cell(site) === undefined) return { label: "超出覆盖范围（65°S 至 75°N）" };
  if (year < edition.year) return { label: "该年代无匹配资料" };
  if (level === undefined || !Number.isInteger(level) || level < 0 || level >= edges.length)
    return { label: "无可用区间" };
  const lo = edges[level], hi = edges[level + 1];
  const range = hi === undefined ? ">" + lo : lo === 0 ? "<" + hi : lo + "–" + hi;
  const ratio = hi === undefined ? 60 : lo === 0 ? .005 : Math.sqrt(lo * hi);
  return { label: `${edition.year} 区域模型${year > edition.year ? "假设" : ""} · LPI ${range}`, ratio };
}

// Only an explicit request for an unindexed site needs the original file.
// The request never includes a location, cell id, referring page, cookies or time.
export async function matchRemote(site: Site, signal: AbortSignal) {
  const id = cell(site);
  if (id === undefined) return;
  const response = await fetch(edition.url, {signal, referrerPolicy:"no-referrer",credentials:"omit"});
  if (!response.ok) throw Error("图集不可用");
  const bytes = await parseAtlas(await response.arrayBuffer());
  return category(bytes, id);
}
export const source = `天顶人工亮度与自然背景之比，非当晚实测。网格 0.025°。发布于 ${edition.published}。城市索引取样于 ${index.retrieved}。`;
