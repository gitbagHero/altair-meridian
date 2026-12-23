import type { Site } from "../favorites";
import { instantAt, wallTime } from "../observation";
import type { Aim } from "./camera";

export type Method = "sqm" | "nelm" | "bortle" | "preset";
export type Reading = {
  site: string; method: Method; raw: string; value: number; count: number; spread: number;
  timestamp: number; aim: Aim; notes: string;
};
export const keyOf = (site: Site) => [site.latitude,site.longitude,site.timeZone].join("/");
export function reading(site: Site, method: Method, raw: string, local: string, aim: Aim, notes: string, now: Date): Reading {
  const limits = { sqm: [10,24], nelm: [-2,8], bortle: [1,9], preset: [1,3] };
  if (!Object.hasOwn(limits, method)) throw Error("未知读数类型");
  const [min,max] = limits[method];
  const values = raw.trim().split(/\s*[,，]\s*|\s+/);
  if (values.length > 15 || (method !== "sqm" && values.length > 1) ||
      values.some(s => !/^-?\d+(\.\d+)?$/.test(s) || +s < min || +s > max ||
        (["preset","bortle"].includes(method) && !Number.isInteger(+s)))) {
    throw Error(`请输入 ${min} 至 ${max} 范围内的有效读数`);
  }
  const numbers = values.map(Number).sort((a,b) => a-b);
  const n = numbers.length;
  const value = (numbers[Math.floor(n/2)] + numbers[Math.floor((n-1)/2)]) / 2;
  const date = local.slice(0,10);
  const stamp = wallTime(now, site.timeZone).slice(0,16) === local ? now : instantAt(date,local.slice(11,16),site.timeZone);
  if (!stamp || date < "1900-01-01" || date > "2100-12-31" || wallTime(stamp,site.timeZone).slice(0,16) !== local)
    throw Error("请检查测量日期、当地时间和时区");
  if (!(aim.altitude >= 0 && aim.altitude <= 90 && aim.azimuth >= 0 && aim.azimuth < 360))
    throw Error("测量方向无效");
  return {site:keyOf(site),method,raw,value,count:n,spread:numbers[n-1]-numbers[0],timestamp:+stamp,
    aim:{azimuth:aim.azimuth,altitude:aim.altitude},notes:notes.slice(0,80)};
}
export function validAt(r: Reading, site: Site, now: Date) {
  return r.site === keyOf(site) && (r.method === "preset" || r.method === "bortle" ||
    Math.abs(+now - r.timestamp) <= 3600000);
}
export function describe(r: Reading) {
  if (r.method === "preset") return ["","城区","郊区","暗夜"][r.value] + " · 教学预设";
  if (r.method === "bortle") return "波特尔 " + r.value + " 级 · 粗略预设";
  if (r.method === "nelm") return "个人极限 " + r.value + " 等";
  return r.value.toFixed(2) + " mag/arcsec² · 总亮度" +
    (r.count > 1 ? `（${r.count} 次中位数，极差 ${r.spread.toFixed(2)}）` : "");
}
