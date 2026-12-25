import { Body, Equator, Illumination, KM_PER_AU, Observer } from "astronomy-engine";
import { createSkyFrame, horizontalPosition, type SkyFrame } from "../sky";
import { stars, targetById, planetId, type Target } from "../targets";
import { solarBodies } from "../planets";
import { starColor } from "../appearance";
import { direction, radians, type Vector, type Aim, type Projection } from "./camera";
import type { Observation } from "./observer";

export interface Light extends Aim {
  target: Target;
  vector: Vector;
  color: string;
  magnitude: number;
  distance?: number;
  radius?: number; // true angular radius in radians
}

const palette: Partial<Record<Body, string>> = {
  Mars: "#ffac86", Jupiter: "#fff1ce", Saturn: "#f9d9a8", Venus: "#fffbe5", Uranus: "#92e7ea", Neptune: "#9dbaff",
};
// Catalogue positions are fixed in the J2000 frame. Rotate the three basis
// directions once per instant instead of converting each star through RA/Dec.
const catalog = stars.map(target => {
  const ra = target.raHours * 15 * radians, dec = target.decDegrees * radians;
  return {target, color:starColor(target.colorIndex), x:Math.cos(dec)*Math.cos(ra),
    y:Math.cos(dec)*Math.sin(ra), z:Math.sin(dec)};
});

function catalogueLights(frame: SkyFrame) {
  const axis = (raHours:number,decDegrees:number) =>
    direction(horizontalPosition(frame.fromJ2000({raHours,decDegrees}),frame));
  const a = axis(0,0), b = axis(6,0), c = axis(0,90);
  return catalog.map(({target,color,x,y,z}): Light => {
    const east = x*a[0]+y*b[0]+z*c[0];
    const north = x*a[1]+y*b[1]+z*c[1];
    const up = x*a[2]+y*b[2]+z*c[2];
    return {target,color,magnitude:target.magnitude,vector:[east,north,up],
      azimuth:(Math.atan2(east,north)/radians+360)%360,
      altitude:Math.asin(Math.max(-1,Math.min(1,up)))/radians};
  });
}

export function fixedLight(frame: SkyFrame, target: Exclude<Target, { body: Body }>, color: string): Light {
  const aim = horizontalPosition(frame.fromJ2000(target), frame);
  return { target, ...aim, vector: direction(aim), magnitude: target.magnitude ?? 10, color };
}

export function skyModel(observation: Observation) {
  const instant = new Date(observation.utc);
  const observer = new Observer(observation.site.latitude, observation.site.longitude, 0);
  const frame = createSkyFrame(instant, observation.site);
  const lights = catalogueLights(frame);
  const bodies = solarBodies.map(({ body, name }): Light => {
    const { ra, dec, dist } = Equator(body, instant, observer, true, true);
    const aim = horizontalPosition({ raHours: ra, decDegrees: dec }, frame);
    // Mean lunar and solar radii in km, as used by Astronomy Engine.
    const km = body === Body.Moon ? 1737.4 : body === Body.Sun ? 695700 : 0;
    return { target: targetById.get(planetId(name))!, ...aim, vector: direction(aim), distance: dist,
      radius: km ? Math.asin(km / (dist * KM_PER_AU)) : undefined,
      magnitude: Illumination(body, instant).mag, color: palette[body] ?? "#fff6dd" };
  });
  lights.push(...bodies);
  const [sun, moon] = bodies;
  const towardSun = sun.vector.map((v, i) => v * sun.distance! - moon.vector[i] * moon.distance!);
  const length = Math.hypot(...towardSun);
  const lighting = towardSun.map(v => v / length) as Vector;
  const points = lights.filter(obj => obj.altitude >= 0 && !obj.radius).sort((a, b) => a.magnitude - b.magnitude);
  return { site: observation.site, instant, frame, lights, sun, moon, lighting, points };
}
export type Model = ReturnType<typeof skyModel>;

export function intensity(magnitude: number) {
  return Math.max(0.045, Math.min(1.3, 10 ** (-.16 * (magnitude + 0.3))));
}

export function inView(model: Model, p: Projection) {
  const marks = [];
  for (const light of [model.sun, model.moon, ...model.points]) {
    if (light.altitude < 0) continue;
    const pos = p.project(light.vector);
    if (!pos || pos.x < 0 || pos.x >= p.width || pos.y < 0 || pos.y >= p.height) continue;
    marks.push({ ...pos, light });
  }
  return marks;
}
export type Mark = ReturnType<typeof inView>[number];
