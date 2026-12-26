import { transmission } from "./visibility";
import { expect, it } from "vitest";
import { type Vector } from "./camera";
import { step } from "./clock";
import { daylight, skyPixel, type SkyLight } from "./daylight";
import { observe, beijing } from "./observer";
import { skyModel } from "./sky-model";

const sky = (time: string) => skyModel(observe(beijing, "2026-01-15", time)!);
const normal = { atmosphere: true, twilight: true };
const noon = sky("12:00"), evening = sky("17:35"), night = sky("21:00");
function color(light: SkyLight, v: Vector) {
  const px = new Uint8ClampedArray(4);
  skyPixel(light, v, px, 0);
  return px;
}
it("directs the warm glow towards the Sun and darkens the ground at night", () => {
  const dusk = daylight(evening, normal);
  const [x,y] = dusk.sun;
  expect(color(dusk, [x,y,0])[0]).toBeGreaterThan(color(dusk, [-x,-y,0])[0]);
  expect(daylight(noon,normal).ground).toBeGreaterThan(dusk.ground);
  expect(dusk.ground).toBeGreaterThan(daylight(night,normal).ground);
});
it("keeps the two effects independent and geometric directions intact", () => {
  const off = daylight(noon, { ...normal, atmosphere: false });
  expect(transmission(daylight(noon, normal), noon.points[0])).toBe(0);
  expect(transmission(off, noon.points[0])).toBe(1);
  expect(off.sun).toEqual(noon.sun.vector);
  expect(daylight(evening, {...normal, twilight: false}).dusk).toBe(0);
  expect(daylight(evening, {...normal, atmosphere: false}).dusk).toBeGreaterThan(0);
});
it("retraces the same illumination for each UTC minute on reverse playback", () => {
  const zone = beijing.timeZone;
  for (const model of [noon, evening, night]) {
    const reversed = step(step(model.instant, 65, zone), -65, zone);
    expect(reversed).toEqual(model.instant);
    const back = skyModel(observe(beijing,"2026-01-15",new Date(+reversed+8*3600000).toISOString().slice(11,16),reversed)!);
    expect(daylight(back, normal)).toEqual(daylight(model, normal));
  }
});
it("traverses both occurrences of the repeated New York hour in either direction", () => {
  const first = new Date("2026-11-01T05:30Z");
  const second = new Date("2026-11-01T06:30Z");
  expect(step(first,60,"America/New_York")).toEqual(second);
  expect(step(second,-60,"America/New_York")).toEqual(first);
});
it("preserves increasing skyglow and a cooler zenith at night",()=>{
  const sky = daylight(night,normal);
  const high:Vector=[0,0,1], low:Vector=[1,0,0];
  const dark = color({...sky,artificial:0},high);
  const city = {...sky,artificial:46.77};
  const above=color(city,high), edge=color(city,low);
  for (let i=0;i<3;i++) {
    expect(above[i]).toBeGreaterThan(dark[i]);
    expect(edge[i]).toBeGreaterThan(above[i]);
  }
  expect(above[2]-above[0]).toBeGreaterThan(20);
  const day=daylight(noon,normal);
  expect(color({...day,artificial:100},high)).toEqual(color({...day,artificial:0},high));
});

function display(sky:SkyLight, v:Vector, vivid=true) {
  const px = new Uint8ClampedArray(4);
  skyPixel(sky,v,px,0,undefined,vivid);
  return px;
}
it("grades the night and twilight only when their effects are active",()=>{
  const high:Vector=[0,0,1];
  const day=daylight(noon,normal);
  expect(display(day,high)).toEqual(color(day,high));
  for (const model of [evening,night]) {
    const light=daylight(model,normal);
    expect(display(light,high,false)).toEqual(color(light,high));
    expect(display(light,high)[2]).toBeGreaterThan(color(light,high)[2]);
    const off=daylight(model,{atmosphere:false,twilight:false});
    expect(display(off,high)).toEqual(color(off,high));
  }
});
it("retains artificial skyglow and moonlight attenuation of the enhanced galaxy",()=>{
  const galaxy={width:8,height:4,data:new Uint8Array(32).fill(90)};
  const dark=daylight(night,{...normal,galaxy});
  const ray:Vector=[0,0,1];
  const sky={...dark,basis:{...dark.basis!,pole:[1,0,0] as Vector}};
  const contrast=(light:SkyLight)=>display(light,ray)[1]-display({...light,galaxy:undefined},ray)[1];
  expect(contrast(sky)).toBeGreaterThan(color(sky,ray)[1]-color({...sky,galaxy:undefined},ray)[1]);
  expect(contrast({...sky,artificial:85})).toBeLessThan(contrast(sky)/10);
  expect(contrast({...sky,moonPower:1,moon:ray})).toBeLessThan(contrast(sky)/5);
  expect(contrast({...sky,milkyWay:0})).toBe(0);
  expect(contrast({...sky,basis:undefined})).toBe(0);
});
