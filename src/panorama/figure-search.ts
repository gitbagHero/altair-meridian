import { resultTitle, searchTargets } from "../target-search";
import type { Target } from "../targets";
import { camera, dot, perspective, radians, type Vector } from "./camera";
import { groups, members } from "./constellations";
import type { Model } from "./sky-model";
import { blocked, type Landscape } from "./terrain";

export type Figure = typeof groups[number];
type Match = Target | Figure;

export function searchSky(text: string): Match[] {
  const query = text.normalize("NFKC").replace(/\s+/g,"");
  if (!query) return [];
  const targets = searchTargets(text);
  const exact = groups.find(group=>group.name === query);
  if (exact) return [exact, ...targets.slice(0,7)];
  // Preserve short star queries such as 牛. Allow omission of a final 座.
  const figures = groups.filter(group=>group.name.startsWith(query));
  const whole = figures.find(group=>group.name === query+"座");
  return whole ? [whole, ...targets, ...figures.filter(group=>group!==whole)].slice(0,8)
    : [...targets,...figures].slice(0,8);
}

export function skyTitle(match: Match) {
  return "paths" in match ? match.name+" · 星座" : resultTitle(match);
}

export function figureFrame(group: Figure, model: Model, scene: Landscape, width: number, height: number) {
  const map = members(model);
  const above = group.members.map(hip=>map.get(hip)!).filter(star=>star.altitude>=0);
  const free = above.filter(star=>!blocked(scene,star));
  if (!free.length) return {message:above.length ? "连线星均被地景遮挡" : "连线星均在地平线以下"};

  // Average unit vectors rather than bearings so a figure can straddle north.
  const sum: Vector = [0,0,0];
  for (const star of free) for (let k=0;k<3;k++) sum[k]+=star.vector[k];
  const az = Math.atan2(sum[0],sum[1])/radians;
  const alt = Math.atan2(sum[2],Math.hypot(sum[0],sum[1]))/radians;
  const p = perspective(camera(az,alt,60),width,height);
  // The phone card uses a single action row on short portrait displays.
  const inset = width<=560 ? (height<=720 ? 214 : 256) : 0;
  // The timeline below is shorter than the card and toolbar above it.
  const room = (pixels:number)=>Math.max(.22,Math.min(.62,1-2*pixels/height));
  const top = room(inset), bottom = room(width<=560 ? 150 : 0);
  let extent = 0, padded = 0;
  for (const {vector} of free) {
    const depth = dot(vector,p.forward);
    const up = dot(vector,p.up);
    const x = Math.abs(dot(vector,p.right))*height/width, y = Math.abs(up);
    extent = Math.max(extent,depth>0 ? Math.max(x,y)/depth : Infinity);
    padded = Math.max(padded,depth>0 ? Math.max(x/.62,y/(up>0 ? top : bottom))/depth : Infinity);
  }
  // Keep the endpoints in the central area where the controls leave the sky clear.
  const fov = 2*Math.atan(padded)/radians;
  const view = camera(az,alt,Math.max(18,fov));
  const notes = [];
  if (above.length<group.members.length) notes.push("部分在地平线下");
  if (free.length<above.length) notes.push("部分受地景遮挡");
  if (fov>view.fov && extent>Math.tan(view.fov*radians/2)) notes.push("超出视场");
  return {view, message:notes.join(" · ") || "连线星均在地平线上方"};
}
