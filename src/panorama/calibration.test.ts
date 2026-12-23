import {it, expect} from "vitest";
import { groups,estimate,type Trial } from "./calibration";
import { skyModel } from "./sky-model";
import { beijing,observe } from "./observer";
import { dot,radians } from "./camera";

const samples: Trial[] = [
  {magnitude:2,answer:"yes"}, {magnitude:3.5,answer:"yes"}, {magnitude:4.3,answer:"no"},
  {magnitude:5.5,answer:"no"}, {magnitude:6,answer:"unknown"}, {magnitude:2.5,answer:"blocked"},
];
it("estimates a bracket without incorporating holdout or obstructed stars",()=>{
  expect(estimate(samples,[{magnitude:4.1,answer:"yes"}]).value).toBeCloseTo(3.9);
  expect(estimate(samples,[{magnitude:4.9,answer:"yes"}]).value).toBeUndefined();
  expect(estimate(samples.slice(1),[]).value).toBeUndefined();
  expect(estimate([...samples,{magnitude:5.1,answer:"yes"}],[]).message).toContain("较亮");
});
it.each(["2026-08-15","2026-01-03"])("has separate high, moon-safe calibration and validation stars %s",date=>{
  const model = skyModel(observe(beijing,date,"21:00")!);
  const {first,second} = groups(model,"city")!;
  const stars = [...first.tests,...second.tests,...first.refs,...second.refs];
  expect(new Set(stars).size).toBe(12);
  expect(stars.every(s=>s.altitude>=35)).toBe(true);
  if (model.moon.altitude>0) expect(stars.every(s=>dot(s.vector,model.moon.vector)<Math.cos(35*radians))).toBe(true);
});
it("does not offer a calibration in daylight",()=>{
  expect(groups(skyModel(observe(beijing,"2026-01-15","12:00")!),"none")).toBeUndefined();
});
