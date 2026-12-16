import { Body, Equator, Observer } from "astronomy-engine";
import type { Equatorial, Location } from "./sky";

export const planets = [
  { body: Body.Mercury, name: "水星" },
  { body: Body.Venus, name: "金星" },
  { body: Body.Mars, name: "火星" },
  { body: Body.Jupiter, name: "木星" },
  { body: Body.Saturn, name: "土星" },
  { body: Body.Uranus, name: "天王星" },
  { body: Body.Neptune, name: "海王星" },
];

export const solarBodies = [
  { body: Body.Sun, name: "太阳", kind: "sun" },
  { body: Body.Moon, name: "月亮", kind: "moon" },
  ...planets.map(item => ({ ...item, kind: "planet" as const })),
] as const;

export interface SolarPosition extends Equatorial {
  body: Body;
  name: string;
}

export function solarPositions(instant: Date, location: Location): SolarPosition[] {
  const observer = new Observer(location.latitude, location.longitude, 0);
  return solarBodies.map(({ body, name }) => {
    const { ra, dec } = Equator(body, instant, observer, true, true);
    return { body, name, raHours: ra, decDegrees: dec };
  });
}
