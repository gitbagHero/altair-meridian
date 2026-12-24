import { expect,it } from "vitest";
import { chartAim, chartPoint } from "./split";
import { createSkyFrame, horizontalPosition, projectStar } from "../sky";
import { direction } from "./camera";

it.each([39.9042,0,-33.87,89,-90])("maps the two views in both directions at %s°",latitude=>{
  const frame=createSkyFrame(new Date("2026-08-15T13:00Z"),{latitude,longitude:116.4});
  for (const azimuth of [0,90,179,270,359.9]) for (const altitude of [1,35,89,90]) {
    const aim = {azimuth,altitude};
    const back = chartAim(frame,chartPoint(frame,aim))!;
    direction(aim).forEach((v,i)=>expect(direction(back)[i]).toBeCloseTo(v,6));
  }
  const star = {raHours:18,decDegrees:19};
  const pt=chartPoint(frame,horizontalPosition(star,frame));
  expect(pt.x).toBeCloseTo(projectStar(star,frame).x);
  expect(pt.y).toBeCloseTo(projectStar(star,frame).y);
  expect(chartAim(frame,{x:181,y:0})).toBeUndefined();
});
