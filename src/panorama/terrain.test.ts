import { it, expect } from "vitest";
import { blocked, obstruction, sightLine } from "./terrain";
import { camera, direction, perspective } from "./camera";

it("keeps a low continuous horizon across north and a clear eastern valley", () => {
  const profile = Array.from({length: 18000}, (_, i) => obstruction("hills", i / 50));
  expect(Math.min(...profile)).toBeLessThan(.5);
  expect(Math.max(...profile)).toBeLessThanOrEqual(6);
  expect(Math.max(...profile)).toBeGreaterThan(5);
  expect(obstruction("hills", -.02)).toBeCloseTo(profile.at(-1)!);
  expect(obstruction("hills", 360)).toBe(profile[0]);
});
it("uses the same line for projection, click and target obstruction", () => {
  const p = perspective(camera(350, 20, 76), 1235, 800);
  for (const azimuth of [0, 23, 339, 359.999]) {
    for (const offset of [-.02, .02]) {
      const aim = { azimuth, altitude: obstruction("hills", azimuth) + offset };
      const pos = p.project(direction(aim))!;
      expect(blocked("hills", sightLine(p, pos.x, pos.y))).toBe(offset < 0);
      expect(blocked("none", aim)).toBe(false);
    }
  }
  expect(blocked("none", {azimuth: 30, altitude: -.01})).toBe(true);
});

it("bounds the entire residential skyline and leaves streets and narrow gaps open", () => {
  const heights = Array.from({length: 36000}, (_, i) => obstruction("city", i / 100));
  expect(Math.max(...heights)).toBeLessThan(15);
  expect(Math.max(...heights)).toBeGreaterThan(13);
  expect(heights.filter(v => v >= 7).length).toBeGreaterThan(23000);
  for (const az of [60, 150, 240, 330]) {
    expect(obstruction("city", az)).toBeLessThan(1);
    expect(obstruction("city", az + 69.75)).toBeLessThan(3);
    expect(obstruction("city", az + 68.99)).toBeGreaterThan(7);
    expect(obstruction("city", az + 70.51)).toBeGreaterThan(7);
  }
  expect(obstruction("city", 360)).toBe(heights[0]);
  expect(obstruction("city", -1)).toBe(heights.at(-100));
});

it("keeps the Boulder southwest ridge in the visibility mask and the east open",()=>{
  expect(obstruction("boulder",217)).toBeCloseTo(10.1);
  expect(obstruction("boulder",90)).toBeCloseTo(0);
  expect(obstruction("boulder",-90)).toBeCloseTo(3.51);
  expect(blocked("boulder",{azimuth:217,altitude:9})).toBe(true);
  expect(blocked("boulder",{azimuth:217,altitude:11})).toBe(false);
});
