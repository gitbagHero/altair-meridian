import {it,expect} from "vitest";
import {nightRange,nightSample} from "./night";
import {beijing} from "./observer";
import {targetById} from "../targets";
it("runs through the short and long nights in UTC with distinct repeated minutes",()=>{
  const site={...beijing,timeZone:"America/New_York"};
  expect(nightRange(site,new Date("2026-03-08T06:30Z"))?.minutes).toBe(900);
  expect(nightRange(site,new Date("2026-11-01T06:30Z"))?.minutes).toBe(1020);
});
it("distinguishes a window between roofs from a hill for the same star",()=>{
  const time=new Date("2026-01-15T10:50Z");
  const sirius=targetById.get("star:32349")!;
  const city=nightSample(beijing,time,sirius,"city"), field=nightSample(beijing,time,sirius,"hills");
  expect(city.altitude).toBe(field.altitude);
  expect(city.altitude).toBeLessThan(city.edge);
  expect(field.altitude).toBeGreaterThan(field.edge);
});
