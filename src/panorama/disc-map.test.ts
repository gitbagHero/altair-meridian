import { expect,it } from "vitest";
import { camera,direction,perspective } from "./camera";
import { discPoint,footprint } from "./disc-map";

it.each([[359.98,0,105],[.02,24,76],[160,89.9,3],[180,90,90]])(
  "maps the actual screen boundary for %d %d %d", (az,alt,fov)=>{
    const p = perspective(camera(az,alt,fov),1536,864);
    const edge = footprint(p);
    for (const aim of edge) {
      const {x,y} = p.project(direction(aim))!;
      expect(Math.min(Math.abs(x),Math.abs(y),Math.abs(x-p.width),Math.abs(y-p.height),Math.abs(aim.altitude))).toBeLessThan(.00001);
      expect(aim.altitude).toBeGreaterThan(-.00001);
      const q = discPoint(aim);
      expect(Math.hypot(q.x-125,q.y-125)).toBeLessThan(103.00001);
    }
  });
it("keeps east on the left and joins both sides of north",()=>{
  const project=(azimuth:number)=>discPoint({azimuth,altitude:0});
  expect(project(90).x).toBeLessThan(125);
  expect(project(359.999).x).toBeCloseTo(project(.001).x,2);
});

import { discAim,mapStars } from "./disc-map";
import { beijing,observe } from "./observer";
import { skyModel } from "./sky-model";
import { daylight } from "./daylight";
import { simulate } from "./visibility";
it("inverts all bearings and retains the previous azimuth at the zenith",()=>{
  for (const azimuth of [0,89,180,271,359.999]) for (const altitude of [0,22,89,90]) {
    const {x,y} = discPoint({azimuth,altitude});
    const aim = discAim(x,y,azimuth);
    expect(aim.altitude).toBeCloseTo(altitude,7);
    expect(aim.azimuth).toBeCloseTo(azimuth,7);
  }
});
it("filters obscured and hard-to-see landmarks using the current conditions",()=>{
  const model = skyModel(observe(beijing,"2026-01-15","18:50")!);
  const sky = daylight(model,{atmosphere:true,twilight:true,moonlight:true});
  const sirius = model.points.find(s=>s.target.name==="天狼")!;
  expect(mapStars(model,sky,"hills")).toContain(sirius);
  expect(mapStars(model,sky,"city")).not.toContain(sirius);
  expect(mapStars(model,simulate(sky,beijing,80),"none").length).toBeLessThan(mapStars(model,sky,"none").length);
});
