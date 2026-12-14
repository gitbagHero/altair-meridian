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

export interface Planet extends Equatorial {
  name: string;
}

export function planetPositions(instant: Date, location: Location): Planet[] {
  const observer = new Observer(location.latitude, location.longitude, 0);
  return planets.map(({ body, name }) => {
    const { ra, dec } = Equator(body, instant, observer, true, true);
    return { name, raHours: ra, decDegrees: dec };
  });
}
