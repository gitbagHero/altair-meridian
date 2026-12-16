import { expect, it } from "vitest";
import { createTrajectory } from "./trajectory";
import { searchTargets } from "./target-search";
import { targetPosition } from "./target-position";
import { createSkyFrame } from "./sky";
import { solarPositions } from "./planets";

const site = { latitude: 39.9042, longitude: 116.4074 };
it.each(["天狼", "M45", "木星", "月亮", "太阳"])("joins both paths at %s's chart location", query => {
  const instant = new Date(query === "太阳" ? "2026-01-03T04:02Z" : "2026-01-03T13:02Z");
  const target = searchTargets(query)[0];
  const position = targetPosition(target, createSkyFrame(instant, site), solarPositions(instant, site));
  const trail = createTrajectory()(target, instant, site);
  expect(position.altitude).toBeGreaterThan(0);
  expect(trail.past.at(-1)).toEqual(position.point);
  expect(trail.future[0]).toEqual(position.point);
});

it("breaks the path below the horizon and updates the cache after switching sites and targets", () => {
  const get = createTrajectory();
  const instant = new Date("2026-01-03T13:00Z");
  const sun = searchTargets("太阳")[0];
  const trail = get(sun, instant, site);
  expect(trail.past[0]).not.toBeNull();
  expect(trail.past.at(-1)).toBeNull();
  expect(trail.future.every(p => p === null)).toBe(true);
  const polaris = searchTargets("北极星")[0];
  expect(get(polaris, instant, site).past.every(Boolean)).toBe(true);
  expect(get(polaris, instant, { ...site, latitude: -34 }).past.every(p => !p)).toBe(true);
});
