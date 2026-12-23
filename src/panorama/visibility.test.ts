import { it,expect } from "vitest";
import { daylight } from "./daylight";
import { nakedLimit, simulate, sqmOf, threshold, total, transmission } from "./visibility";
import { beijing, observe } from "./observer";
import { skyModel } from "./sky-model";
import { reading } from "./reading";
import { direction } from "./camera";

const at = (date: string) => skyModel(observe(beijing,date,"21:00")!);
const moonlit = at("2026-01-03"), summer = at("2026-08-15");
const options = {atmosphere:true,twilight:true,moonlight:true};
const full = daylight(moonlit, options);
const sky = daylight(summer, options);

it("matches reference conversions at both ends of the brightness range",()=>{
  expect(nakedLimit(18)).toBeCloseTo(3.97,2);
  expect(nakedLimit(22)).toBeCloseTo(6.62,2);
});
it("attenuates every point monotonically and keeps positions unchanged",()=>{
  const [clear,middle,bright] = [.01,6,60].map(r=>simulate(sky,beijing,r));
  expect(summer.points.every(star=>transmission(clear,star) >= transmission(middle,star) &&
    transmission(middle,star) >= transmission(bright,star))).toBe(true);
  const star = summer.points.find(s=>s.target.name==="河鼓一")!;
  expect(transmission(clear,star)).toBe(1);
  expect(transmission(bright,star)).toBeLessThan(.5);
  expect(transmission(bright,summer.points.find(s=>s.target.name==="河鼓二")!)).toBe(1);
});
it("anchors total SQM without counting the Moon twice",()=>{
  const item = reading(beijing,"sqm","18.9","2026-01-03T21:00",moonlit.moon,"",moonlit.instant);
  const result = simulate(full,beijing,60,item);
  expect(sqmOf(total(result,moonlit.moon.vector))).toBeCloseTo(18.9);
});
it("applies a personal threshold at the measured position only once",()=>{
  const aim = {azimuth:110,altitude:12};
  const item = reading(beijing,"nelm","4.4","2026-01-03T21:00",aim,"",moonlit.instant);
  const result = simulate(full,beijing,60,item);
  expect(threshold(result,direction(aim))).toBeCloseTo(4.4);
  expect(threshold(result,direction({...aim,altitude:65}))).not.toBeCloseTo(4.4);
});
