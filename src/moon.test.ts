import { expect, it } from "vitest";
import { lunarPhase } from "./moon";
import { searchTargets } from "./target-search";
import { solarPositions } from "./planets";
import { createSkyFrame } from "./sky";
import { targetPosition } from "./target-position";

// USNO, https://aa.usno.navy.mil/calculated/moon/phases?year=2026
it.each([
  ["2026-01-03T10:03Z", "满月", 1], ["2026-01-10T15:48Z", "下弦月", 0.5],
  ["2026-01-18T19:52Z", "新月", 0], ["2026-01-26T04:47Z", "上弦月", 0.5],
] as const)("matches the lunar quarter at %s", (date, name, fraction) => {
  const phase = lunarPhase(new Date(date));
  expect(phase.name).toBe(name);
  expect(phase.fraction).toBeCloseTo(fraction, 2);
});

it("resolves both luminaries at the observer's location", () => {
  const site = { latitude: 39.9, longitude: 116.4 };
  const date = new Date("2026-01-03T13:00Z");
  const frame = createSkyFrame(date, site);
  const positions = solarPositions(date, site);
  expect(searchTargets("Moon")[0]).toEqual(searchTargets("月球")[0]);
  expect(targetPosition(searchTargets("月亮")[0], frame, positions).altitude).toBeGreaterThan(0);
  expect(targetPosition(searchTargets("Sun")[0], frame, positions).altitude).toBeLessThan(0);
});
