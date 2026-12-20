import { expect, it } from "vitest";
import { createLayers } from "../sky-layers";
import { settingsOf } from "../snapshot";
import { beijing, fromLink, observe } from "./observer";

it.each([
  [beijing, "2026-01-15T13:00:00.000Z"],
  [{ name: "悉尼", latitude: -33.86, longitude: 151.21, timeZone: "Australia/Sydney" }, "2026-01-15T10:00:00.000Z"],
  [{ name: "赤道", latitude: 0, longitude: 0, timeZone: "UTC" }, "2026-01-15T21:00:00.000Z"],
] as const)("captures a read-only observation for %o", (site, utc) => {
  const obs = observe(site, "2026-01-15", "21:00")!;
  expect(obs.utc).toBe(utc);
  expect(obs.site).toEqual(site);
  expect(obs.site).not.toBe(site);
  expect(Object.isFrozen(obs) && Object.isFrozen(obs.site)).toBe(true);
});
it("accepts a v1 observation without changing its second repeated hour", () => {
  const site = { name: "纽约", latitude: 40.7, longitude: -74, timeZone: "America/New_York" };
  const shot = { site, date: "2026-11-01", time: "01:30", instant: "2026-11-01T06:30:00.000Z",
    target: "star:97649", settings: settingsOf(createLayers()), version: 1, night: false, trail: false };
  const link = fromLink("#sky=" + encodeURIComponent(JSON.stringify(shot)))!;
  expect(link.observation.utc).toBe(shot.instant);
  expect(link.target).toBe(shot.target);
  expect(fromLink("#sky=%ZZ")).toBeUndefined();
  expect(observe(site, "2026-03-08", "02:30")).toBeUndefined();
  expect(observe(beijing, "2026-01-01", "00:01")?.utc).toBe("2025-12-31T16:01:00.000Z");
});
