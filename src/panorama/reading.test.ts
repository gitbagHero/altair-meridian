import {it,expect} from "vitest";
import { reading,validAt } from "./reading";
import { beijing } from "./observer";
const now = new Date("2026-08-15T13:00:00Z");
const local = "2026-08-15T21:00";
const zenith = {azimuth:0,altitude:90};
const sqm = (raw:string) => reading(beijing,"sqm",raw,local,zenith,"",now);
it("records median and range and isolates sites and expired readings", () => {
  const r = sqm("19.6，20.2,20.1 19.9");
  expect(r.value).toBe(20);
  expect(r.spread).toBeCloseTo(.6);
  expect(validAt(r,beijing,new Date(+now+3600000))).toBe(true);
  expect(validAt(r,beijing,new Date(+now+3660000))).toBe(false);
  expect(validAt(r,{...beijing,longitude:115},now)).toBe(false);
});
it.each(["", "Infinity","0", "25", "19mag", "20,,21.1"])("rejects malformed SQM %s", value=>{
  expect(()=>sqm(value)).toThrow();
});
it("does not treat coarse classes or invalid local times as readings",()=>{
  expect(()=>reading(beijing,"bortle","5.2",local,zenith,"",now)).toThrow();
  expect(()=>reading(beijing,"nelm","4.2","2026-02-30T21:00",zenith,"",now)).toThrow();
});
