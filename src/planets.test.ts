import { expect, it } from "vitest";
import { solarPositions } from "./planets";
import { createSkyFrame, horizontalPosition } from "./sky";

const beijing = { latitude: 39.9042, longitude: 116.4074 };
const winter = new Date("2026-01-15T13:00:00Z");

it("calculates all seven planets beyond Earth in the equator of date", () => {
  const positions = solarPositions(winter, beijing).slice(2);
  expect(positions.map(planet => planet.name)).toEqual(["水星", "金星", "火星", "木星", "土星", "天王星", "海王星"]);
  for (const planet of positions) {
    expect(planet.raHours).toBeGreaterThanOrEqual(0);
    expect(planet.raHours).toBeLessThan(24);
    expect(Math.abs(planet.decDegrees)).toBeLessThan(35);
  }
});

it("changes a planet's position with date and distinguishes the two sides of the horizon", () => {
  const [mercury, , , jupiter] = solarPositions(winter, beijing).slice(2);
  const february = solarPositions(new Date("2026-02-15T13:00:00Z"), beijing)[5];
  const frame = createSkyFrame(winter, beijing);
  expect(Math.abs(february.raHours - jupiter.raHours)).toBeGreaterThan(0.01);
  expect(horizontalPosition(jupiter, frame).altitude).toBeGreaterThan(0);
  expect(horizontalPosition(mercury, frame).altitude).toBeLessThan(0);
});
