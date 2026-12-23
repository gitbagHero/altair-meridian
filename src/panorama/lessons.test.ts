import { expect,it } from "vitest";
import { recommend } from "./lessons";
import { beijing,observe } from "./observer";
import { skyModel } from "./sky-model";
import { daylight } from "./daylight";
import { simulate } from "./visibility";
import { searchCities } from "../cities";

const natural = {atmosphere:true,twilight:true,moonlight:true};
it.each([
  [beijing,"2026-01-15","orion"],[beijing,"2026-04-15","north"],
  [beijing,"2026-08-15","summer"],[searchCities("Sydney")[0],"2026-04-15","cross"],
] as const)("recommends a viable route at %o on %s",(site,date,id)=>{
  const model = skyModel(observe(site,date,"21:00")!);
  const sky = simulate(daylight(model,natural),site,60);
  const lessons = recommend(model,sky,"hills");
  expect(lessons[0].route.id).toBe(id);
  expect(lessons[0].complete).toBe(true);
  expect(lessons[0].target.reason).toBe("");
  expect(lessons[0].references.every(m=>!m.reason)).toBe(true);
});
it("downgrades to a visible pair and does not prescribe practice in daylight",()=>{
  const model = skyModel(observe(beijing,"2026-01-15","21:00")!);
  const sky = {...daylight(model,natural),known:true,bias:-4.9};
  const route = recommend(model,sky,"city").find(c=>c.route.id==="orion")!;
  expect(route.complete).toBe(false);
  expect(route.usable).toBe(true);
  expect(route.cue).toContain("相距");
  expect(route.available.every(m=>!m.reason)).toBe(true);
  const day = skyModel(observe(beijing,"2026-08-15","12:00")!);
  expect(recommend(day,sky,"hills").every(l=>!l.usable)).toBe(true);
});
