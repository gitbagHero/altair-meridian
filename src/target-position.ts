import { Constellation, Equator, Illumination, Observer } from "astronomy-engine";
import constellationNames from "./data/constellation-names.json";
import type { Location } from "./sky";
import { horizontalPosition, projectStar, type SkyFrame } from "./sky";
import type { Target } from "./targets";
import type { Planet } from "./planets";

export function targetPosition(target: Target, frame: SkyFrame, planets: readonly Planet[]) {
  const position = target.kind === "planet"
    ? planets.find(planet => planet.name === target.name)!
    : frame.fromJ2000(target);
  return {
    ...horizontalPosition(position, frame),
    point: projectStar(position, frame),
  };
}

const compass = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];

export function compassDirection(azimuth: number) {
  return compass[Math.round(azimuth / 45) % compass.length];
}

export function targetFacts(target: Target, instant: Date, site: Location) {
  // Astronomical constellation boundaries take J2000, not the equator of date used on the chart.
  let symbol: string;
  let magnitude: number | undefined;
  if (target.kind === "planet") {
    const observer = new Observer(site.latitude, site.longitude, 0);
    const { ra, dec } = Equator(target.body, instant, observer, false, true);
    symbol = Constellation(ra, dec).symbol;
    magnitude = Illumination(target.body, instant).mag;
  } else {
    symbol = Constellation(target.raHours, target.decDegrees).symbol;
    magnitude = target.magnitude;
  }
  const chinese: Record<string, string> = constellationNames;
  return { constellation: chinese[symbol] + "座", magnitude };
}
