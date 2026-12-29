import {expect,it} from "vitest";
import { readStart } from "./return";
import { readVisit } from "../chart-visit";
import {decodeLog} from "./log";
import {fromLink} from "./observer";

// Fixed fixtures exported by P26c. Avoid creating them through today's encoders.
it("accepts the P26c shared chart and panorama log for the same observation",()=>{
  const site={name:"北京",latitude:39.9,longitude:116.41,timeZone:"Asia/Shanghai"};
  const visit={site,date:"2026-08-15",time:"21:00",utc:"2026-08-15T13:00:00.000Z",target:"star:97649"};
  const settings={galaxy:false,color:false,faint:true,mode:"modern",deep:"自动",constellationLines:true,
    constellationNames:true,asterismLines:true,asterismNames:true,backgroundStars:true,starNames:true};
  const link=fromLink("#sky="+encodeURIComponent(JSON.stringify({version:1,site,date:visit.date,
    time:visit.time,instant:visit.utc,target:visit.target,settings,trail:false,night:false})));
  const view={azimuth:140.7433119069501,altitude:53.03622383890634,fov:76};
  const [entry]=decodeLog(JSON.stringify({format:"altair-panorama/1",entries:[{
    visit,view,diameter:6,enabled:false,conditions:"低丘旷野 · 无可用区间 · 可手动输入 · 条件未知 · 以假设暗夜演示",
    notes:"P26c 兼容性检查",outcome:"未记录",
  }]}));
  expect(link?.target).toBe(entry.visit.target);
  expect({...link?.observation,target:link?.target}).toEqual(visit);
  expect(entry.visit).toEqual(visit);
  expect(entry.view).toEqual(view);
});

it("only resolves a known figure on entry, without relaxing the visit or log schema", () => {
  const site = {name:"北京", latitude:39.9, longitude:116.41, timeZone:"Asia/Shanghai"};
  const visit = {site, date:"2026-08-15", time:"21:00", utc:"2026-08-15T13:00:00.000Z"};
  for (const name of ["白羊座","夏季大三角","北斗","孔雀","孔雀座"]) {
    const start = {...visit, target:"figure:" + name};
    expect(readStart(start)?.figure?.name).toBe(name);
    expect(readStart(start)?.visit.target).toBeUndefined();
    expect(readVisit(start)).toBeUndefined();
    expect(readStart({...start, time:"00:30"})).toBeUndefined();
  }
  expect(readStart({...visit, target:"figure:北斗七星"})).toBeUndefined();
  expect(readStart({...visit, target:"figure:不存在"})).toBeUndefined();
  expect(readStart({...visit, target:"star:97649"})?.visit.target).toBe("star:97649");
  expect(readStart(visit)?.visit).toEqual(visit);
});
