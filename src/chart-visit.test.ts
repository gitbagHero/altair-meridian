import { it, expect } from "vitest";
import { readVisit } from "./chart-visit";

const visit = {
  site:{ name:"纽约",latitude:40.7128,longitude:-74.006,timeZone:"America/New_York" },
  date:"2026-11-01", time:"01:30",utc:"2026-11-01T06:30:00.000Z",target:"star:97649",
};
it("transfers just the observation and keeps precision and the second repeated hour",()=>{
  expect(readVisit({...visit,settings:{},view:{zoom:8},night:true})).toEqual(visit);
  expect(readVisit({...visit,utc:"2026-11-01T05:30:00.000Z"})?.time).toBe("01:30");
  expect(readVisit({...visit,target:undefined})).toBeDefined();
});
it.each([{utc:"invalid"},{date:"2026-10-30"},{time:"00:30"},{target:"unknown"},{site:{latitude:91}}])(
  "rejects bad observation %o",bad=>expect(readVisit({...visit,...bad})).toBeUndefined());
