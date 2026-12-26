import { expect,it,vi } from "vitest";
import { drawFocus } from "./split-labels";
import { starId } from "../targets";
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

it("leaves the visible stellar discs clear and skips links below the horizon",()=>{
  const ctx = {save:vi.fn(),restore:vi.fn(),beginPath:vi.fn(),stroke:vi.fn(),moveTo:vi.fn(),lineTo:vi.fn()};
  const canvas = ctx as unknown as CanvasRenderingContext2D;
  const group = {name:"星座",members:[1,2,3,4],paths:[[1,2],[2,3],[3,4]]};
  const markers = new Map([0,30,34].map((x,i)=>{
    const id=starId(i+1);
    return [id,{id,x,y:0,radius:4}];
  }));
  const figure = drawFocus(canvas,markers,group);
  expect(figure?.name).toBe(group.name);
  expect(figure?.x).toBeCloseTo(64/3);
  expect(ctx.moveTo).toHaveBeenCalledTimes(1);
  expect(ctx.moveTo).toHaveBeenCalledWith(5,0);
  expect(ctx.lineTo).toHaveBeenCalledWith(25,0);
  markers.delete(starId(2));
  expect(drawFocus(canvas,markers,group)).toBeUndefined();
  expect(ctx.lineTo).toHaveBeenCalledTimes(1);
});
