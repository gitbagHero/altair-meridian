import {it,expect} from "vitest";
import {measureGlow} from "./glow";
import {artificialAt,daylight} from "./daylight";
import {direction} from "./camera";
import {skyModel} from "./sky-model";
import {beijing,observe} from "./observer";
import {sqmOf,total,threshold} from "./visibility";

const sky={...daylight(skyModel(observe(beijing,"2026-08-15","21:00")!),{atmosphere:true,twilight:true,moonlight:true}),artificial:60};
const at=(azimuth:number,altitude=20)=>direction({azimuth,altitude});
it("reproduces directional totals, interpolates through north and preserves zenith",()=>{
  const field={...sky,glow:measureGlow(sky,20,[18,undefined,21,undefined])};
  expect(sqmOf(total(field,at(0)))).toBeCloseTo(18);
  expect(sqmOf(total(field,at(180)))).toBeCloseTo(21);
  expect(threshold(field,at(0))).toBeLessThan(threshold(field,at(180)));
  expect(total(field,at(359.99))).toBeCloseTo(total(field,at(.01)),6);
  expect(artificialAt(field,at(60,90))).toBe(60);
  expect(total(field,at(90))).toBeCloseTo((total(field,at(0))+total(field,at(180)))/2);
});
it("rejects absent, impossible or incomplete readings",()=>{
  for (const a of [[18],[18,undefined,undefined,undefined],[18,19,25,19],[18,NaN,19,20]])
    expect(()=>measureGlow(sky,20,a)).toThrow();
  expect(()=>measureGlow(sky,0,[18,19,20,21])).toThrow();
  expect(()=>measureGlow({...sky,solar:200},20,[18,19,20,21])).toThrow();
});
