import type { Model, Light } from "./sky-model";
import type { SkyLight } from "./daylight";
import { blocked, type Landscape } from "./terrain";
import { transmission } from "./visibility";
import { dot, radians } from "./camera";
import { compassDirection } from "../target-position";

export const routes = [
  {
    id:"summer", title:"夏季大三角与河鼓",
    core:[91262,102098,97649], extra:[97278,98036],
    cue:"先找织女一和天津四，再找与它们构成大三角的河鼓二（牛郎星）。",
    pattern:[[91262,102098],[102098,97649],[97649,91262],[97278,97649],[97649,98036]],
  },
  {
    id:"orion", title:"冬夜参宿",
    core:[27989,24436,26727,25930,26311], extra:[25336,27366],
    cue:"从偏红的参宿四望向蓝白的参宿七。两星之间斜排的三颗星是腰带，中间是参宿二。",
    pattern:[[27989,25336],[25336,25930],[25930,26311],[26311,26727],[26727,27989],[25930,24436],[24436,27366],[27366,26727]],
  },
  {
    id:"north", title:"北斗与辨北",
    core:[53910,54061,11767], extra:[58001,59774,62956,65378,67301],
    cue:"沿斗口从北斗二指向北斗一，再延伸约五倍两星间距，寻找勾陈一（北极星）。",
    pattern:[[54061,53910],[53910,58001],[58001,59774],[59774,54061],[59774,62956],[62956,65378],[65378,67301],[54061,11767]],
  },
  {
    id:"cross", title:"南天十字架",
    core:[61084,62434,60718], extra:[59747],
    cue:"先辨认十字架一和十字架三，再沿长轴找到另一端的十字架二。注意长轴随时刻转动。",
    pattern:[[61084,60718],[62434,59747]],
  },
];
export type Route = typeof routes[number];

export function separation(a:Light,b:Light) {
  return Math.acos(Math.min(1, Math.max(-1, dot(a.vector,b.vector)))) / radians;
}
export function bearing(light: Light) {
  return `${compassDirection(light.azimuth)} ${Math.round(light.azimuth)%360}° · 仰角 ${Math.round(light.altitude)}°`;
}
function obstacle(light: Light, model: Model, sky: SkyLight, scene: Landscape) {
  if (light.altitude < 0) return "地平线以下";
  if (blocked(scene,light)) return "地景遮挡";
  if (model.sun.altitude > -6) return "天色尚亮";
  if (!sky.known) return "缺少夜空条件";
  if (!sky.atmosphere || !sky.twilight || !sky.moonlight) return "演示画面";
  if (transmission(sky,light) < .72) return "较难辨认";
  if (light.altitude < 5) return "过于接近地平线";
  return "";
}

export function recommend(model: Model, sky: SkyLight, scene: Landscape) {
  const catalog = new Map<number, Light>();
  for (const light of model.lights) if (light.target.kind === "star") catalog.set(light.target.hip,light);
  return routes.map(route => {
    const members = [...route.core,...route.extra].map(hip=>{
      const light = catalog.get(hip)!;
      return {hip,light,reason:obstacle(light,model,sky,scene)};
    });
    const available = members.filter(m=>!m.reason);
    const main = members.slice(0,route.core.length);
    const complete = main.every(m=>!m.reason);
    const usable = available.length >= 2;
    const primary = main.at(-1)!;
    const target = complete ? primary : available[0];
    const references = available.filter(m=>m!==target);
    const cue = !usable ? "换一组亮星或调整时刻。" : complete ? route.cue :
      `先找${references[0].light.target.name}，再向${compassDirection(target.light.azimuth)}找${target.light.target.name}，两星相距约 ${Math.round(separation(references[0].light,target.light))}°。`;
    const rank = (complete ? 200 : usable ? 100 : 0) + available.reduce((n,m)=>n+m.light.altitude,0)/members.length;
    return {route, members, available, usable, complete, target, references, cue, rank};
  }).sort((a,b)=>b.rank-a.rank);
}
export type Lesson = ReturnType<typeof recommend>[number];
