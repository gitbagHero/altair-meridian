import { groups } from "../constellation-search";
import { dot, type Projection, type Vector } from "./camera";
import type { Clearance, Label } from "./labels";
import { intensity, type Light, type Mark, type Model } from "./sky-model";
import type { SkyLight } from "./daylight";
import { transmission } from "./visibility";
import { blocked, sightLine, type Landscape } from "./terrain";

export { groups };

// Resolve catalogue HIP identifiers once per observing instant, independently of
// the magnitude cut used for rendering stars. Turning on a guide never adds stars.
const cache = new WeakMap<Model, Map<number,Light>>();
export function members(model: Model) {
  let map = cache.get(model);
  if (!map) {
    map = new Map();
    for (const star of model.lights) if (star.target.kind === "star") map.set(star.target.hip,star);
    cache.set(model,map);
  }
  return map;
}

// Under perspective the shorter great-circle arc projects to a straight line.
// Clip in 3D before dividing by depth, including when both stars are off screen.
export function segment(p: Projection, a: Vector, b: Vector) {
  const az = dot(a,p.forward), bz = dot(b,p.forward);
  if (az <= 0 && bz <= 0 || a[2] < 0 && b[2] < 0) return;
  const ax = dot(a,p.right)*p.focal, bx = dot(b,p.right)*p.focal;
  const ay = dot(a,p.up)*p.focal, by = dot(b,p.up)*p.focal;
  const w = p.width/2, h = p.height/2;
  let start = 0, end = 1;
  function clip(u: number, v: number) {
    if (u < 0 && v < 0) return false;
    if (u < 0) start = Math.max(start,u/(u-v));
    if (v < 0) end = Math.min(end,u/(u-v));
    return start < end;
  }
  if (!clip(a[2],b[2]) || !clip(az*w+ax,bz*w+bx) || !clip(az*w-ax,bz*w-bx) ||
      !clip(az*h+ay,bz*h+by) || !clip(az*h-ay,bz*h-by)) return;
  function point(t: number) {
    const depth = az+(bz-az)*t;
    return {x:w+(ax+(bx-ax)*t)/depth, y:h-(ay+(by-ay)*t)/depth};
  }
  return {from:point(start),to:point(end)};
}

// The same brightness curve as the option B preview. Radii are in CSS pixels.
export function starGap(power: number) {
  return {
    radius: 8 * Math.min(1.55,.8 + power*.9),
    opacity: Math.max(0,Math.min(1,(power-.075)/.08)),
  };
}

function feather() {
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 96;
  const ctx = stamp.getContext("2d")!;
  const gradient = ctx.createRadialGradient(48,48,48*.65/1.35,48,48,48);
  gradient.addColorStop(0,"#000");
  gradient.addColorStop(1,"transparent");
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,96,96);
  return stamp;
}

let stamp: HTMLCanvasElement | undefined;
export function drawConstellationLines(canvas: HTMLCanvasElement, p: Projection, model: Model,
    marks: Mark[], sky: SkyLight, ratio: number, focus?: typeof groups[number], all = true) {
  const stars = members(model);
  // Erase only the guides, never the sky, illustration, or the actual stars.
  const mask = stamp ??= feather();
  const {width,height} = canvas;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.clearRect(0,0,width,height);
  ctx.scale(ratio,ratio);
  function trace(group: typeof groups[number]) {
    for (const [a,b] of group.paths) {
      const line = segment(p,stars.get(a)!.vector,stars.get(b)!.vector);
      if (!line) continue;
      ctx.moveTo(line.from.x,line.from.y);
      ctx.lineTo(line.to.x,line.to.y);
    }
  }
  if (all) {
    ctx.strokeStyle = focus ? "rgba(136,198,245,.18)" : "rgba(136,198,245,.49)";
    ctx.lineWidth = .9;
    ctx.beginPath();
    for (const group of groups) if (group!==focus) trace(group);
    ctx.stroke();
  }
  if (focus) {
    ctx.strokeStyle = "rgba(255,216,146,.82)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    trace(focus);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "destination-out";
  for (const {x,y,light} of marks) {
    if (light.target.kind !== "star") continue;
    const {radius,opacity} = starGap(intensity(light.magnitude)*transmission(sky,light));
    if (!opacity) continue;
    const size = radius*1.35;
    ctx.globalAlpha = opacity;
    ctx.drawImage(mask,x-size,y-size,2*size,2*size);
  }
  ctx.restore();
  // Outline catalogue positions separately from stars, including single-star asterisms.
  // The terrain is painted on top of this guide layer.
  if (focus && focus.type !== "星座") {
    ctx.save();
    ctx.scale(ratio, ratio);
    ctx.strokeStyle = "rgba(255,216,146,.88)";
    ctx.lineWidth = 1.3;
    for (const hip of focus.members) {
      const light = stars.get(hip)!;
      const point = light.altitude >= 0 && p.project(light.vector);
      if (!point) continue;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function constellationCenters(p: Projection, model: Model, scene: Landscape) {
  const stars = members(model);
  const centers = [];
  for (const group of groups) {
    const sum: Vector = [0,0,0];
    let count = 0;
    for (const hip of group.members) {
      const light = stars.get(hip)!;
      if (light.altitude < 0 || blocked(scene,light)) continue;
      const pos = p.project(light.vector);
      if (!pos || pos.x < 0 || pos.x > p.width || pos.y < 0 || pos.y > p.height) continue;
      for (let i=0;i<3;i++) sum[i] += light.vector[i];
      count++;
    }
    const center = count >= 2 && p.project(sum);
    if (center) centers.push({...center,name:group.name,count});
  }
  return centers.sort((a,b)=>b.count-a.count);
}

export function drawConstellationNames(ctx: CanvasRenderingContext2D, p: Projection, model: Model,
    scene: Landscape, marks: Mark[], occupied: Label[], clear: Clearance, focus?: string) {
  ctx.save();
  ctx.font = "500 14px system-ui";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#a6cce9";
  ctx.shadowColor = "#020916";
  ctx.shadowBlur = 2;
  const bright = marks.filter(m=>m.light.radius || m.light.magnitude < 3.5);
  const centers = constellationCenters(p,model,scene);
  if (focus) centers.sort((a,b)=>Number(b.name===focus)-Number(a.name===focus));
  for (const center of centers) {
    if (focus) ctx.fillStyle = center.name===focus ? "#ffda9d" : "#a6cce999";
    const w = ctx.measureText(center.name).width;
    place: for (const dx of [0,-32,32,-58,58]) for (const dy of [-17,18,-39,40,0]) {
      const x = center.x-w/2+dx, y = center.y+dy;
      if (x < 10 || x+w > p.width-16 || y < 14 || y > p.height-14 || !clear(x,y,w)) continue;
      if (occupied.some(a=>Math.abs(y-a.y)<22 && x<a.x+a.w+12 && a.x<x+w+12)) continue;
      if (bright.some(m=>Math.abs(m.y-y)<13 && m.x>x-8 && m.x<x+w+8)) continue;
      if ([x,x+w/2,x+w].some(px=>blocked(scene,sightLine(p,px,y+10)))) continue;
      occupied.push({x,y,w});
      ctx.fillText(center.name,x,y);
      break place;
    }
  }
  ctx.restore();
}
