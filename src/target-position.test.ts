import { expect, it } from "vitest";
import { createSkyFrame } from "./sky";
import { planetPositions } from "./planets";
import { searchTargets } from "./target-search";
import { compassDirection, targetFacts, targetPosition } from "./target-position";
import names from "./data/constellation-names.json";
import sky from "./data/sky.json";

const beijing = { latitude: 39.9042, longitude: 116.4074 };
const winter = new Date("2026-01-15T13:00:00Z");
const summer = new Date("2026-08-15T13:00:00Z");

function observe(query: string, instant: Date) {
  const target = searchTargets(query)[0];
  const frame = createSkyFrame(instant, beijing);
  return {
    ...targetPosition(target, frame, planetPositions(instant, beijing)),
    ...targetFacts(target, instant, beijing),
  };
}

it("uses the same Chinese names as the line catalog", () => {
  expect(new Set(Object.values(names).map(name => name + "座"))).toEqual(new Set(sky.constellations.map(item => item.name)));
});

it("shows seasonal positions and compass bearings for Beijing", () => {
  const altair = observe("牛郎星", summer);
  expect(altair.altitude).toBeCloseTo(53.0, 1);
  expect(altair.azimuth).toBeCloseTo(140.7, 1);
  expect(compassDirection(altair.azimuth)).toBe("东南");
  expect(compassDirection(359.9)).toBe("北");
  expect(altair.constellation).toBe("天鹰座");
  expect(observe("牛郎星", winter).altitude).toBeCloseTo(-21.8, 1);
  expect(observe("参宿四", winter).altitude).toBeCloseTo(51.7, 1);
  expect(observe("参宿四", summer).altitude).toBeLessThan(0);
});

it("distinguishes missing cluster data from observed magnitude", () => {
  expect(observe("M45", winter)).toMatchObject({ magnitude: 1.2, constellation: "金牛座" });
  expect(observe("M45", summer).altitude).toBeLessThan(0);
  expect(observe("C41", winter).magnitude).toBeUndefined();
  expect(observe("C14", winter).magnitude).toBeUndefined();
});

it("updates the magnitude and direction of a planet", () => {
  const jupiter = observe("木星", winter);
  expect(jupiter.magnitude).toBeLessThan(0);
  expect(jupiter.constellation).not.toContain("undefined");
  expect(observe("木星", summer).magnitude).not.toBe(jupiter.magnitude);
  expect(observe("木星", summer).azimuth).not.toBe(jupiter.azimuth);
});
