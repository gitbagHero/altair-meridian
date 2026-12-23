import { expect,it } from "vitest";
import { lessonResults } from "./lesson-results";
import { discrepancies,groups,estimate,type Trial } from "./calibration";
import { skyModel } from "./sky-model";
import { beijing,observe } from "./observer";
import { indexed,regional } from "./regional";
import { reading } from "./reading";
import { daylight } from "./daylight";
import { simulate,threshold,transmission } from "./visibility";
import { recommend } from "./lessons";
import { blocked } from "./terrain";

it("excludes mixed runs and separates find time, all hints, mistakes and field reports",()=>{
  const results = lessonResults();
  const trial = {map:true,elapsed:2000,hints:1,correct:true,switched:false};
  results.record(trial);
  results.record({...trial,elapsed:4000});
  results.record({...trial,correct:false,elapsed:30000});
  results.field("seen");
  results.field("blocked");
  results.record({...trial,map:false,hints:0});
  results.record({...trial,map:false,switched:true,correct:false});
  expect(results.summary(true)).toEqual({count:3,time:"3.0 秒",hints:3,errors:1});
  expect(results.summary(false)).toEqual({count:1,time:"2.0 秒",hints:0,errors:0});
  expect(results.reports("blocked")).toBe(1);
  expect(results.reports("seen")).toBe(0);
  expect(lessonResults().summary(true).count).toBe(0);
});

it("distinguishes both errors on independent stars and excludes uncertain or obstructed answers",()=>{
  const trials:Trial[] = ["no","yes","unknown","blocked"].map(answer=>({answer:answer as Trial["answer"],magnitude:4}));
  expect(discrepancies(trials,[5,3,5,3])).toEqual({missed:1,unexpected:1,skipped:2});
});

const model = skyModel(observe(beijing,"2026-08-15","21:00")!);
const base = daylight(model,{atmosphere:true,twilight:true,moonlight:true});
const ratio = regional(beijing,2026,indexed(beijing)).ratio;
const auto = simulate(base,beijing,ratio);
const item = reading(beijing,"sqm","20.5","2026-08-15T21:00",{azimuth:0,altitude:90},"",model.instant);
const manual = simulate(base,beijing,ratio,item);

for (const scene of ["hills","city"] as const) {
  const {first,second} = groups(model,scene)!;
  // Synthetic observer, independent of the actual regional model.
  const answer = (limit:number)=>({magnitude}:{magnitude:number}):Trial=>({answer:magnitude<limit?"yes":"no",magnitude});
  const trials = first.tests.map(answer(4.2));
  const checks = second.tests.map(answer(4.2));
  const fit = estimate(trials,checks);
  const calibrated = {...auto,bias:fit.value!-threshold(auto,first.ray)};
  it.each([["auto",auto],["manual",manual],["calibrated",calibrated]] as const)(
    scene+" / %s selects only visible teaching stars and checks independent predictions",(mode,sky)=>{
      expect(sky.known).toBe(true);
      expect(second.tests.every(s=>!first.tests.includes(s))).toBe(true);
      expect(fit.value).toBe(estimate(trials,[]).value);
      const result = discrepancies(checks,second.tests.map(s=>threshold(sky,s.vector)));
      expect(result.skipped).toBe(0);
      // Both 3.57 (regional) and the personal fit fall between 3.25 and 5.11.
      expect(result.unexpected).toBe(0);
      expect(result.missed).toBe(mode==="manual" ? 1 : 0);
      const courses = recommend(model,sky,scene);
      expect(courses[0].route.id).toBe("summer");
      expect(courses[0].usable).toBe(true);
      for (const member of courses.flatMap(c=>c.available)) {
        expect(blocked(scene,member.light)).toBe(false);
        expect(transmission(sky,member.light)).toBeGreaterThanOrEqual(.72);
      }
    });
  it(scene+" detects an improvement for a lower simulated limit",()=>{
    const answers = second.tests.map(answer(2.95));
    const limit = estimate(first.tests.map(answer(2.95)),answers).value!;
    expect(limit).toBeLessThan(3.25);
    const limits = second.tests.map(s=>threshold(auto,s.vector));
    expect(discrepancies(answers,limits).missed).toBe(1);
    const change = limit-threshold(auto,first.ray);
    expect(discrepancies(answers,limits.map(value=>value+change)).missed).toBe(0);
  });
}
