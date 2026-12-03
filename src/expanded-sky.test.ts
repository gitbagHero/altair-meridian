import { describe, expect, it } from "vitest";
import { fitHorizon } from "./planisphere";
import { clockDateBounds, nightDateFor, shiftClock } from "./night-timeline";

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
  const bounds = clockDateBounds("2026-12-31", "1900-01-01", "2100-12-31");

  it("cycles continuously through a full day and advances the actual date at midnight", () => {
    expect(shiftClock({ date: "2026-12-31", time: "23:59" }, 1, bounds)).toEqual({ date: "2027-01-01", time: "00:00" });
    expect(shiftClock({ date: "2027-01-01", time: "06:00" }, 1, bounds)).toEqual({ date: "2027-01-01", time: "06:01" });
    expect(shiftClock({ date: "2026-12-31", time: "13:25" }, 1440, bounds)).toEqual({ date: "2027-01-01", time: "13:25" });
    expect(nightDateFor("2027-01-01", "00:00")).toBe("2026-12-31");
  });

  it("keeps the same limit across repeated scrolls in either direction", () => {
    const first = { date: "2026-12-30", time: "00:00" };
    const last = { date: "2027-01-01", time: "23:59" };
    expect(shiftClock({ date: "2026-12-31", time: "00:30" }, -3 * 1440, bounds)).toEqual(first);
    expect(shiftClock(first, -1440, bounds)).toEqual(first);
    expect(shiftClock({ date: "2026-12-31", time: "23:30" }, 3 * 1440, bounds)).toEqual(last);
    expect(shiftClock(last, 1440, bounds)).toEqual(last);
    expect(shiftClock(first, 1, bounds).time).toBe("00:01");
    expect(shiftClock(last, -1, bounds).time).toBe("23:58");
  });

  it("uses the new date anchor after a leap day and respects the app's date limits", () => {
    const leap = clockDateBounds("2028-02-29", "1900-01-01", "2100-12-31");
    expect(leap).toEqual({ first: "2028-02-28", last: "2028-03-01" });
    expect(shiftClock({ date: "2028-02-29", time: "00:00" }, -1, leap)).toEqual({ date: "2028-02-28", time: "23:59" });
    expect(clockDateBounds("1900-01-01", "1900-01-01", "2100-12-31").first).toBe("1900-01-01");
  });
});
