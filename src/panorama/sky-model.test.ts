import { Horizon, Observer } from "astronomy-engine";
import { it, expect } from "vitest";
import { skyModel, intensity, fixedLight } from "./sky-model";
import { beijing, observe } from "./observer";
import { direction, dot, radians } from "./camera";
import { discSample } from "./discs";
import { targetPosition } from "../target-position";
import { solarPositions } from "../planets";
import { lunarPhase } from "../moon";

it.each([beijing, { ...beijing, latitude: -33.86, longitude: 151.2, timeZone: "Australia/Sydney" },
  { ...beijing, latitude: 0, longitude: 0, timeZone: "UTC" }])("agrees with the chart for stars and moving bodies at %o", site => {
  const model = skyModel(observe(site, "2026-01-15", "21:00")!);
  const bodies = solarPositions(model.instant, site);
  const observer = new Observer(site.latitude, site.longitude, 0);
  const sample = model.lights.filter(o => o.target.kind !== "star" || [27989, 24436, 97649, 11767].includes(o.target.hip));
  expect(sample).toHaveLength(13);
  for (const obj of sample) {
    const reference = targetPosition(obj.target, model.frame, bodies);
    const expected = direction(reference);
    expect(Math.acos(Math.min(1, dot(obj.vector, expected))) / radians).toBeLessThan(.1);
    if (obj.target.kind === "star") {
      const {raHours, decDegrees} = model.frame.fromJ2000(obj.target);
      expect(obj.altitude).toBeCloseTo(Horizon(model.instant, observer, raHours, decDegrees).altitude, 6);
    }
  }
  expect(model.points.every(o => o.altitude >= 0)).toBe(true);
  expect(sample[0].color).not.toBe(sample[1].color);
  expect(intensity(0)).toBeGreaterThan(intensity(2));
  expect(intensity(2)).toBeGreaterThan(intensity(6));
});
it.each(["2026-01-03","2026-01-11","2026-01-26"])("checks angular radii and illuminated fraction on %s", date => {
  const { sun, moon, lighting, instant } = skyModel(observe(beijing, date, "21:00")!);
  for (const body of [sun, moon]) {
    expect(2 * body.radius! / radians).toBeGreaterThan(.48);
    expect(2 * body.radius! / radians).toBeLessThan(.58);
  }
  expect((1 - dot(moon.vector, lighting)) / 2).toBeCloseTo(lunarPhase(instant).fraction, 1);
});
it("lights the sunward limb and clips the far side of the disc", () => {
  const sample = (azimuth: number) => discSample(direction({ azimuth, altitude: 0 }), [0, 1, 0], Math.sin(.25*radians), [1,0,0]);
  expect(sample(.2)).toBeGreaterThan(.7);
  expect(sample(-.2)).toBe(0);
  expect(sample(.26)).toBeUndefined();
});

it.each(["1900-01-01","2026-08-15","2100-12-31"])("matches individual transformations for the full catalogue on %s",date=>{
  const model = skyModel(observe(beijing,date,"21:00")!);
  let worst = 0;
  for (const star of model.lights) {
    if (star.target.kind !== "star") continue;
    const expected = fixedLight(model.frame,star.target,star.color);
    worst = Math.max(worst,...star.vector.map((v,i)=>Math.abs(v-expected.vector[i])));
  }
  expect(worst).toBeLessThan(1e-11);
});
