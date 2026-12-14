import { describe, expect, it } from "vitest";
import { fitHorizon, starRadius } from "./planisphere";
import { clockDateBounds, nightDateFor, shiftClock } from "./night-timeline";
import { boundSkyView, centeredView, zoomSkyView } from "./sky-viewport";
import { labelOverlap, placeStarLabel, starsToLabel } from "./star-labels";
import { visibleClusters } from "./clusters";
import { createSkyFrame } from "./sky";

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

describe("fullscreen viewport", () => {
  it("keeps the star under the pointer in place while zooming in", () => {
    const view = { zoom: 1.5, offset: { x: -80, y: 30 } };
    const anchor = { x: 265, y: -120 };
    const next = zoomSkyView(view, 2.3, anchor, 1280, 620);
    expect((anchor.x - next.offset.x) / next.zoom).toBeCloseTo((anchor.x - view.offset.x) / view.zoom);
    expect((anchor.y - next.offset.y) / next.zoom).toBeCloseTo((anchor.y - view.offset.y) / view.zoom);
  });

  it("clamps scale and pan and recenters exactly at the default scale", () => {
    const view = { zoom: 2, offset: { x: 800, y: -800 } };
    expect(boundSkyView(view, 1280, 620).offset).toEqual({ x: 640, y: -310 });
    expect(zoomSkyView(view, 20, { x: 0, y: 0 }, 1280, 620).zoom).toBe(4);
    expect(zoomSkyView(view, 0.9, { x: -90, y: 90 }, 1280, 620)).toEqual({
      zoom: 1, offset: { x: 0, y: 0 },
    });
  });
});

describe("fullscreen star labels", () => {
  it("gives the largest star disks room next to their labels", () => {
    const star = { x: 50, y: 50, radius: 9 };
    const disc = { x: 41, y: 50, width: 18, height: 18 };
    const bounds = { left: 0, right: 180, top: 0, bottom: 120 };
    const label = placeStarLabel(star, 30, bounds, [disc], () => true, false);
    expect(label).toBeDefined();
    expect(labelOverlap(label!, disc)).toBe(0);
  });

  it("labels only visible representatives until the exact 150% threshold", () => {
    const stars = [24436, 26311, 27989, 25336, 37279].map(hip => ({ hip }));
    for (const zoom of [1, 1.4999]) {
      expect(starsToLabel(stars, zoom).map(star => star.hip)).toEqual([24436, 27989, 37279]);
    }
    expect(starsToLabel(stars, 1.5)).toEqual(stars);
  });

  it("fits labels near a viewport edge and preserves all names when space is crowded", () => {
    const bounds = { left: 0, right: 95, top: 0, bottom: 50 };
    const star = { x: 94, y: 3 };
    const first = placeStarLabel(star, 35, bounds, [], () => true, true)!;
    const second = placeStarLabel(star, 35, bounds, [first], () => true, true)!;
    expect(labelOverlap(first, second)).toBe(0);
    for (const box of [first, second]) {
      expect(box.x).toBeGreaterThanOrEqual(bounds.left);
      expect(box.x + box.width).toBeLessThanOrEqual(bounds.right);
    }
    expect(placeStarLabel(star, 35, bounds, [first, second], () => false, false)).toBeUndefined();
    expect(placeStarLabel(star, 35, bounds, [first, second], () => false, true)).toBeDefined();
  });
});

it("makes Sirius and Betelgeuse several times wider than a third-magnitude star in fullscreen", () => {
  const ordinary = starRadius(3, true);
  expect(starRadius(-1.44, true) / ordinary).toBeGreaterThan(5);
  expect(starRadius(0.45, true) / ordinary).toBeGreaterThan(3);
  expect(starRadius(4, true)).toBe(starRadius(4, false));
  expect(starRadius(-1.44, false)).toBeCloseTo(2.7252);
});

it("projects the Pleiades only above the horizon and inside the fullscreen viewport", () => {
  const beijing = { latitude: 39.9042, longitude: 116.4074 };
  const winter = createSkyFrame(new Date("2026-01-15T13:00:00Z"), beijing);
  const summer = createSkyFrame(new Date("2026-07-15T13:00:00Z"), beijing);
  const viewport = { center: { x: 640, y: 350 }, scale: 2, width: 1280, height: 700 };
  const pleiades = "昴星团 · M45";
  expect(visibleClusters(winter, viewport).map(marker => marker.label)).toContain(pleiades);
  expect(visibleClusters(summer, viewport).map(marker => marker.label)).not.toContain(pleiades);
  expect(visibleClusters(winter, { ...viewport, center: { x: -1000, y: 350 } })).toEqual([]);
});

describe("target centering", () => {
  it.each([39.9, -33.8, 0])("centers even a horizon point at latitude %s", latitude => {
    const fit = fitHorizon(latitude, 1280, 620);
    const point = fit.outline[0];
    const view = boundSkyView(centeredView(point, latitude, 1280, 620, 1), 1280, 620);
    expect(view.zoom).toBe(2);
    expect((fit.center.x - 640 + point.x * fit.scale) * view.zoom + view.offset.x).toBeCloseTo(0);
    expect((fit.center.y - 310 + point.y * fit.scale) * view.zoom + view.offset.y).toBeCloseTo(0);
  });
});
