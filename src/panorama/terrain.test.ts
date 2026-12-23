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
