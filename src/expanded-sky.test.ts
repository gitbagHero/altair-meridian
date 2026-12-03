import { describe, expect, it } from "vitest";
import { fitHorizon } from "./planisphere";
import { nightDateFor, nightMinutesFor, observationForNight } from "./night-timeline";

describe("fullscreen horizon", () => {
  it.each([39.9042, -33.8688, 0, 89.9])("fits the entire horizon at latitude %s", latitude => {
    const { center, outline, scale } = fitHorizon(latitude, 1280, 620);
    const points = outline.map(point => ({
      x: center.x + point.x * scale,
      y: center.y + point.y * scale,
    }));
    expect(Math.min(...points.map(point => point.x))).toBeGreaterThanOrEqual(31.99);
    expect(Math.min(...points.map(point => point.y))).toBeGreaterThanOrEqual(31.99);
    expect(Math.max(...points.map(point => point.x))).toBeLessThanOrEqual(1248.01);
    expect(Math.max(...points.map(point => point.y))).toBeLessThanOrEqual(588.01);
    expect(Math.min(
      Math.min(...points.map(point => point.x)),
      Math.min(...points.map(point => point.y)),
    )).toBeCloseTo(32, 3);
  });
});

describe("night timeline", () => {
  it("treats midnight and 06:00 as part of the next calendar day", () => {
    expect(nightMinutesFor("18:00")).toBe(0);
    expect(nightMinutesFor("06:00")).toBe(720);
    expect(nightMinutesFor("06:01")).toBeNull();
    expect(observationForNight("2026-12-31", 359)).toEqual({ date: "2026-12-31", time: "23:59" });
    expect(observationForNight("2026-12-31", 360)).toEqual({ date: "2027-01-01", time: "00:00" });
    expect(nightDateFor("2027-01-01", "00:00")).toBe("2026-12-31");
  });

  it("keeps clock time when moving the night date across a leap day", () => {
    const minutes = nightMinutesFor("02:15")!;
    expect(observationForNight("2028-02-28", minutes)).toEqual({ date: "2028-02-29", time: "02:15" });
    expect(observationForNight("2028-02-29", minutes)).toEqual({ date: "2028-03-01", time: "02:15" });
  });
});
