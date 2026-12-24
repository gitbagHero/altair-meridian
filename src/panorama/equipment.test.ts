import { expect,it } from "vitest";
import { direction, dot, home, radians } from "./camera";
import { starHop } from "./equipment";
import { decodeLog, encodeLog, type Entry } from "./log";
import { beijing, observe } from "./observer";
import { skyModel } from "./sky-model";
import { daylight } from "./daylight";
import { simulate } from "./visibility";

const visit = {...observe(beijing,"2026-08-15","21:00")!,target:"star:97649"};
const model = skyModel(visit);
const sky = simulate(daylight(model,{atmosphere:true,twilight:true,moonlight:true}),beijing,60);
const goal = model.points.find(p=>p.target.id === visit.target)!;
const entry: Entry = {visit,view:home,diameter:6,enabled:true,conditions:"低丘",notes:"薄云",outcome:"已看到"};

it("crosses north in overlapping equal steps and arrives at the target",()=>{
  const ref = {...goal,azimuth:358,altitude:50};
  const end = {...model.moon,azimuth:3,altitude:50};
  ref.vector = direction(ref);
  end.vector = direction(end);
  const path = starHop({...model,points:[ref]},sky,"hills",end,1)!;
  expect(path.steps[0]).toBe(ref);
  expect(path.steps.at(-1)).toBe(end);
  expect(path.angle).toBeLessThan(4);
  expect(path.steps.length).toBeGreaterThan(4);
  for (let i=1; i<path.steps.length; i++) {
    const size = Math.acos(dot(direction(path.steps[i-1]),direction(path.steps[i])))/radians;
    expect(size).toBeCloseTo(path.angle/(path.steps.length-1),7);
    expect(size).toBeLessThanOrEqual(.65);
  }
});
it("requires a dark enough sky, a clear destination and a distinct visible reference",()=>{
  expect(starHop(model,sky,"hills",goal,6)?.star.target.name).toBe("河鼓三");
  expect(starHop(model,sky,"hills",model.sun,6)).toBeUndefined();
  expect(starHop(model,sky,"hills",{...goal,altitude:0},6)).toBeUndefined();
  expect(starHop({...model,sun:{...model.sun,altitude:1}},sky,"none",goal,6)).toBeUndefined();
  expect(starHop(model,{...sky,known:false},"none",goal,6)).toBeUndefined();
  expect(starHop({...model,points:[goal]},sky,"none",goal,6)).toBeUndefined();
  expect(starHop(model,sky,"hills",goal,0)).toBeUndefined();
});
it("retains the exact repeated hour and strips unrelated fields",()=>{
  const site = {...beijing,name:"纽约",timeZone:"America/New_York",latitude:40.7,longitude:-74};
  const late = {...entry,visit:{site,date:"2026-11-01",time:"01:30",utc:"2026-11-01T06:30:00.000Z"}};
  const extra = {...late,photo:"private"};
  expect(decodeLog(encodeLog([extra]))).toEqual([late]);
});
it("rejects entire malformed or oversize imports",()=>{
  for (const change of [{visit:{...visit,target:"missing"}},{visit:{...visit,time:"10:00"}},
    {diameter:31},{notes:"x".repeat(241)},{view:{...home,altitude:-1}},{outcome:"other"},{enabled:"yes"}]) {
    expect(()=>decodeLog(JSON.stringify({format:"altair-panorama/1",entries:[entry,{...entry,...change}]}))).toThrow();
  }
  expect(()=>decodeLog(encodeLog(Array(51).fill(entry)))).toThrow();
  expect(()=>decodeLog('{"format":"altair-panorama/2","entries":[]}')).toThrow();
});
