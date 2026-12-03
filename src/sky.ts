import {
  EquatorFromVector,
  MakeTime,
  RotateVector,
  Rotation_EQJ_EQD,
  SiderealTime,
  Spherical,
  VectorFromSphere,
} from "astronomy-engine";

const radiansPerDegree = Math.PI / 180;

export interface Location {
  latitude: number;
  longitude: number;
}

export interface Equatorial {
  raHours: number;
  decDegrees: number;
}

export interface Point {
  x: number;
  y: number;
}

export function createSkyFrame(date: Date, location: Location) {
  const time = MakeTime(date);
  const rotation = Rotation_EQJ_EQD(time);
  const siderealHours = ((SiderealTime(time) + location.longitude / 15) % 24 + 24) % 24;
  return {
    latitude: location.latitude,
    siderealHours,
    fromJ2000(star: Equatorial): Equatorial {
      const sphere = new Spherical(star.decDegrees, star.raHours * 15, 1);
      const vector = VectorFromSphere(sphere, time);
      const { ra, dec } = EquatorFromVector(RotateVector(rotation, vector));
      return { raHours: ra, decDegrees: dec };
    },
  };
}

export type SkyFrame = ReturnType<typeof createSkyFrame>;

export function horizontalPosition(star: Equatorial, frame: SkyFrame) {
  const hourAngle = (frame.siderealHours - star.raHours) * 15 * radiansPerDegree;
  const dec = star.decDegrees * radiansPerDegree;
  const latitude = frame.latitude * radiansPerDegree;
  const sinAltitude = Math.sin(latitude) * Math.sin(dec)
    + Math.cos(latitude) * Math.cos(dec) * Math.cos(hourAngle);
  const east = -Math.sin(hourAngle) * Math.cos(dec);
  const north = Math.sin(dec) * Math.cos(latitude)
    - Math.cos(dec) * Math.cos(hourAngle) * Math.sin(latitude);
  return {
    altitude: Math.asin(Math.max(-1, Math.min(1, sinAltitude))) / radiansPerDegree,
    azimuth: (Math.atan2(east, north) / radiansPerDegree + 360) % 360,
  };
}

export function projectStar(star: Equatorial, frame: SkyFrame): Point {
  const hourAngle = (frame.siderealHours - star.raHours) * 15 * radiansPerDegree;
  const hemisphere = frame.latitude < 0 ? -1 : 1;
  const radius = 90 - hemisphere * star.decDegrees;
  return polarPoint(radius, hourAngle, hemisphere);
}

export function horizonPoint(latitude: number, hourAngleRadians: number): Point {
  const hemisphere = latitude < 0 ? -1 : 1;
  const angle = Math.abs(latitude) * radiansPerDegree;
  // Solve sin(latitude) cos(radius) + cos(latitude) sin(radius) cos(hour angle) = 0.
  const radius = Math.atan2(Math.sin(angle), -Math.cos(angle) * Math.cos(hourAngleRadians))
    / radiansPerDegree;
  return polarPoint(radius, hourAngleRadians, hemisphere);
}

export function horizonDirection(latitude: number, azimuthDegrees: number): Point {
  const lat = latitude * radiansPerDegree;
  const azimuth = azimuthDegrees * radiansPerDegree;
  const dec = Math.asin(Math.cos(lat) * Math.cos(azimuth));
  const east = -Math.sin(azimuth);
  const meridian = -Math.sin(lat) * Math.cos(azimuth);
  const hourAngle = Math.hypot(east, meridian) < 1e-12 ? 0 : Math.atan2(east, meridian);
  const hemisphere = latitude < 0 ? -1 : 1;
  return polarPoint(90 - hemisphere * dec / radiansPerDegree, hourAngle, hemisphere);
}

function polarPoint(radius: number, hourAngle: number, hemisphere: number): Point {
  return {
    x: radius * Math.sin(hourAngle),
    y: hemisphere * radius * Math.cos(hourAngle),
  };
}
