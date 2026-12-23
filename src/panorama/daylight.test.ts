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
