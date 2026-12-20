import { expect, it } from "vitest";
import { searchTargets } from "../target-search";
import { camera, perspective } from "./camera";
import { beijing, observe } from "./observer";
import { hit, locate } from "./selection";
import { inView, skyModel } from "./sky-model";

const winter = skyModel(observe(beijing, "2026-01-15", "21:00")!);

it("picks Sirius near its visible centre and clears on empty sky", () => {
  const target = searchTargets("天狼星")[0];
  const light = locate(winter, target);
  const p = perspective(camera(light.azimuth, light.altitude, 76), 1024, 720);
  expect(hit(inView(winter, p), p, 512, 362)).toBe(target);
  expect(hit([], p, 512, 360)).toBeUndefined();
});

it("does not select through the ground or include Altair below the horizon", () => {
  const p = perspective(camera(0, 0, 76), 1024, 720);
  const light = locate(winter, searchTargets("Altair")[0]);
  expect(light.altitude).toBeLessThan(0);
  expect(inView(winter, p).some(mark => mark.light === light)).toBe(false);
  expect(hit([{ x: 512, y: 359, light }], p, 512, 362)).toBeUndefined();
});

it("preserves deep-sky catalogue coordinates without adding a star", () => {
  const target = searchTargets("M42")[0];
  const light = locate(winter, target);
  expect(light.altitude).toBeGreaterThan(0);
  expect(winter.lights.some(obj => obj.target.id === target.id)).toBe(false);
});

it("picks the full solar disc at narrow fields of view", () => {
  const noon = skyModel(observe(beijing, "2026-01-15", "12:00")!);
  const p = perspective(camera(noon.sun.azimuth, noon.sun.altitude, 3), 1024, 720);
  expect(hit(inView(noon, p), p, 562, 360)).toBe(noon.sun.target);
});
