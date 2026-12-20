import { expect, it } from "vitest";
import { camera, direction, dot, home, perspective } from "./camera";

it("wraps north and clamps altitude and vertical field", () => {
  expect(camera(-1, -30, 200)).toEqual({ azimuth: 359, altitude: 0, fov: 105 });
  expect(camera(721, 91, .5)).toEqual({ azimuth: 1, altitude: 90, fov: 3 });
});
it.each([0, 40, 89.999, 90])("keeps the camera basis stable at %d degrees", altitude => {
  const p = perspective(camera(359, altitude, 60), 1024, 768);
  expect(dot(p.right, p.forward)).toBeCloseTo(0, 10);
  expect(dot(p.up, p.forward)).toBeCloseTo(0, 10);
  expect(dot(p.right, p.up)).toBeCloseTo(0, 10);
  expect(p.project(p.forward)!.x).toBeCloseTo(512);
  expect(p.project(p.forward)!.y).toBeCloseTo(384);
  expect(p.project(direction({ azimuth: 359, altitude: altitude - 30 }))!.y).toBeCloseTo(768);
});
it("rejects the back hemisphere and keeps angular scale on resize", () => {
  const p = perspective(home, 1300, 700);
  const q = perspective(home, 800, 700);
  const star = direction({ azimuth: home.azimuth + 2, altitude: home.altitude });
  expect(p.project(star)!.x - q.project(star)!.x).toBeCloseTo(250);
  expect(p.project(direction({ azimuth: 330, altitude: -25 }))).toBeUndefined();
});
