import { Horizon, Observer } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import stars from "./sample-stars.json";
import {
  createSkyFrame,
  horizonDirection,
  horizonPoint,
  horizontalPosition,
  projectStar,
} from "./sky";

const date = new Date("2026-01-15T13:00:00Z");
const sites = [
  { latitude: 39.9042, longitude: 116.4074 },
  { latitude: 0, longitude: 103.8198 },
  { latitude: -33.8688, longitude: 151.2093 },
];

describe("planisphere", () => {
  it.each(sites)("matches the reference horizon at latitude $latitude", (location) => {
    const frame = createSkyFrame(date, location);
    const observer = new Observer(location.latitude, location.longitude, 0);
    for (const entry of stars) {
      const star = frame.fromJ2000(entry);
      const reference = Horizon(date, observer, star.raHours, star.decDegrees);
      const result = horizontalPosition(star, frame);
      expect(result.altitude).toBeCloseTo(reference.altitude, 7);
      expect(result.azimuth).toBeCloseTo(reference.azimuth, 7);
    }
  });

  it.each(sites)("places east and west on the window boundary at latitude $latitude", ({ latitude }) => {
    const east = horizonDirection(latitude, 90);
    const west = horizonDirection(latitude, 270);
    expect(east.x).toBeCloseTo(-90);
    expect(west.x).toBeCloseTo(90);
    expect(east.y).toBeCloseTo(0);
    expect(west.y).toBeCloseTo(0);
  });

  it.each([39.9042, -33.8688])("places every sampled point on the horizon at latitude %f", (latitude) => {
    const frame = createSkyFrame(date, { latitude, longitude: 0 });
    for (let hour = 0; hour < 24; hour++) {
      const point = horizonPoint(latitude, hour * Math.PI / 12);
      const radius = Math.hypot(point.x, point.y);
      const star = {
        raHours: frame.siderealHours - hour,
        decDegrees: Math.sign(latitude) * (90 - radius),
      };
      expect(horizontalPosition(star, frame).altitude).toBeCloseTo(0, 8);
      expect(projectStar(star, frame).x).toBeCloseTo(point.x, 8);
      expect(projectStar(star, frame).y).toBeCloseTo(point.y, 8);
    }
  });

  it.each(sites)("places the local celestial pole at disc center at latitude $latitude", (location) => {
    const frame = createSkyFrame(date, location);
    const star = { raHours: 0, decDegrees: location.latitude < 0 ? -90 : 90 };
    const position = projectStar(star, frame);
    expect(Math.hypot(position.x, position.y)).toBe(0);
    expect(horizontalPosition(star, frame).altitude).toBeCloseTo(Math.abs(location.latitude));
  });
});
