import { expect, it } from "vitest";
import { galacticPoint, starColor } from "./appearance";
import { stars } from "./targets";

it("places the galactic centre and north pole in J2000 coordinates", () => {
  expect(galacticPoint(0, 0).raHours).toBeCloseTo(17.76, 2);
  expect(galacticPoint(0, 0).decDegrees).toBeCloseTo(Math.asin(-0.4838350155) * 180 / Math.PI, 2);
  expect(galacticPoint(0, 90).decDegrees).toBeCloseTo(27.13, 2);
});
it("adds faint HIP stars once and maps missing colour to neutral", () => {
  expect(new Set(stars.map(s => s.hip)).size).toBe(stars.length);
  const extra = stars.filter(s => s.faint);
  expect(extra.length).toBeGreaterThan(5000);
  expect(extra.every(s => s.magnitude > 5.5 && s.magnitude <= 6.5)).toBe(true);
  const color = (hip: number) => starColor(stars.find(s => s.hip === hip)!.colorIndex);
  expect(color(27989)).not.toBe(color(24436));
  expect(starColor()).toBe("#f6f0df");
});
