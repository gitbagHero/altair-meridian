import type { Site } from "../favorites";
import { direction, type Vector } from "./camera";
import { artificialAt, daylight, moonHaze, smooth, type SkyLight } from "./daylight";
import type { Reading } from "./reading";
import { skyModel, type Light } from "./sky-model";
import { observe } from "./observer";
import { wallTime } from "../observation";

// Relative to a reference natural background of 22 mag/arcsec².
export const relative = (sqm: number) => 10 ** ((22 - sqm) / 2.5);
export const sqmOf = (radiance: number) => 22 - 2.5 * Math.log10(Math.max(.01, radiance));
// Unihedron conversion calculator. A starting estimate, not an individual acuity measurement.
export const nakedLimit = (sqm: number) => 7.93 - 5 * Math.log10(1 + 10 ** (4.316 - sqm / 5));

export function total(sky: SkyLight, ray: Vector) {
  return Math.max(.01, 1 + artificialAt(sky,ray) + sky.solar + 26 * moonHaze(sky, ray));
}
export function threshold(sky: SkyLight, ray: Vector) {
  const loss = sky.atmosphere ? .85 * (1 - smooth(0, .55, ray[2])) : 0;
  return nakedLimit(sqmOf(total(sky,ray))) - loss + sky.bias;
}
export function transmission(sky: SkyLight, light: Light) {
  if (light.radius) return 1;
  return smooth(-.65, .65, threshold(sky,light.vector) - light.magnitude);
}
export function recognition(sky: SkyLight, light: Light) {
  if ("category" in light.target) return "深空目标 · 裸眼可见性未知";
  if (light.radius) return "";
  if (!sky.known) return "条件未知";
  if (!sky.atmosphere || !sky.twilight || !sky.moonlight) return "演示画面";
  const margin = threshold(sky,light.vector) - light.magnitude;
  const reason = light.altitude < 16 ? "低空消光" : sky.dusk > .1 ? "曙暮光" :
    moonHaze(sky,light.vector) > .4 ? "月光影响" : "接近辨认极限";
  return margin > .7 ? "预计较易辨认" : (margin > -.45 ? "需仔细看" : "很难辨认") + " · " + reason;
}

const anchors = new WeakMap<Reading,SkyLight>();
function anchor(item: Reading, site: Site) {
  const cached = anchors.get(item);
  if (cached) return cached;
  const instant = new Date(item.timestamp);
  const stamp = wallTime(instant,site.timeZone);
  const snapshot = observe(site, stamp.slice(0,10), stamp.slice(11,16), instant)!;
  const light = daylight(skyModel(snapshot), {atmosphere:true,twilight:true,moonlight:true});
  anchors.set(item,light);
  return light;
}

// A measured total or a personal limit already includes the natural conditions
// at its own instant and pointing. Apply only the change from that reference.
export function simulate(source: SkyLight, site: Site, ratio?: number, item?: Reading, assumed = false): SkyLight {
  const sky = { ...source, known: ratio !== undefined || !!item };
  if (!sky.atmosphere) return sky;
  sky.artificial = ratio ?? 0;
  if (item?.method === "preset") sky.artificial = [0,85,6,.08][item.value];
  if (item?.method === "bortle") sky.artificial = [.05, 2, 14, 90][Math.floor(item.value / 2.5)];
  if (item?.method === "sqm" || item?.method === "nelm") {
    const reference = assumed ? source : anchor(item, site);
    const ray = direction(item.aim);
    if (item.method === "sqm") {
      sky.artificial = relative(item.value) - total(reference, ray);
    } else {
      sky.bias = item.value - threshold({...reference, artificial:sky.artificial},ray);
    }
  }
  return sky;
}
