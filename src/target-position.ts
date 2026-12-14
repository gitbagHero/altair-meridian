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
