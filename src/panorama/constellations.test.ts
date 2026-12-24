import { expect,it } from "vitest";
import sky from "../data/sky.json";
import { camera, direction, home, perspective } from "./camera";
import { constellationCenters, segment, starGap } from "./constellations";
import { beijing,observe } from "./observer";
import { skyModel } from "./sky-model";
import { searchCities } from "../cities";

const ray = (azimuth:number,altitude:number) => direction({azimuth,altitude});
const model = skyModel(observe(beijing,"2026-01-15","21:00")!);
it("resolves every endpoint and all 88 distinct Chinese constellation names",()=>{
  const ids = new Set(model.lights.flatMap(l=>l.target.kind==="star" ? [l.target.hip] : []));
  expect(new Set(sky.constellations.map(c=>c.name)).size).toBe(88);
  expect(sky.constellations.every(c=>c.name.endsWith("座") && c.paths.every(pair=>
    pair.length===2 && pair.every(id=>ids.has(id))))).toBe(true);
});
it("aligns constellation lines with projected stars across north",()=>{
  const p=perspective(camera(0,35,65),960,640);
  const a=ray(351,30), b=ray(6,40);
  const line=segment(p,a,b)!;
  expect(line.from.x).toBeCloseTo(p.project(a)!.x,8);
  expect(line.to.y).toBeCloseTo(p.project(b)!.y,8);
  expect(line.from.x).toBeLessThan(line.to.x);
});
it("clips arcs crossing a zoomed field and rejects the back of the camera",()=>{
  const p=perspective(camera(0,25,3),800,600);
  const crossing=segment(p,ray(355,25),ray(5,25))!;
  expect(crossing.from.x).toBeCloseTo(0);
  expect(crossing.to.x).toBeCloseTo(800);
  expect(segment(p,ray(175,25),ray(185,25))).toBeUndefined();
});
it("clips at the horizon and remains finite at the zenith",()=>{
  const p=perspective(camera(90,0,60),800,600);
  expect(segment(p,ray(90,-10),ray(90,10))!.from.y).toBeCloseTo(300);
  expect(segment(p,ray(90,-15),ray(90,-10))).toBeUndefined();
  const top=perspective(camera(0,90,60),800,600);
  expect(segment(top,ray(0,80),ray(180,80))!.to.y).toBeCloseTo(600-top.project(ray(0,80))!.y);
});
it("anchors labels to unobstructed members in both hemispheres",()=>{
  const p=perspective(home,1280,800);
  expect(constellationCenters(p,model,"city").map(c=>c.name)).toContain("猎户座");
  const south=skyModel(observe(searchCities("Sydney")[0],"2026-04-15","21:00")!);
  const cross=south.lights.find(l=>l.target.id==="star:60718")!;
  const view=perspective(camera(cross.azimuth,cross.altitude,45),1024,720);
  expect(constellationCenters(view,south,"hills").map(c=>c.name)).toContain("南十字座");
});

it("uses option B with an 8 px base, feathered faint stars and a bounded bright halo",()=>{
  expect(starGap(.2/.9)).toEqual({radius:8,opacity:1});
  expect(starGap(.04).opacity).toBe(0);
  expect(starGap(.115).opacity).toBeCloseTo(.5);
  expect(starGap(1.2)).toEqual({radius:12.4,opacity:1});
});
