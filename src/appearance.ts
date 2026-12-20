import { EquatorFromVector, RotateVector, Rotation_GAL_EQJ, Spherical, VectorFromSphere } from "astronomy-engine";
import { projectStar, type SkyFrame } from "./sky";

export const faintZoom = 4;
export function starColor(index?: number) {
  if (index === undefined) return "#f6f0df";
  if (index < -0.1) return "#adcbff";
  if (index < 0.2) return "#d1e4ff";
  if (index < 0.5) return "#f7f8ff";
  if (index < 0.85) return "#fff1cf";
  if (index < 1.3) return "#ffce9c";
  return "#ffa47e";
}

const rotation = Rotation_GAL_EQJ();
const epoch = new Date("2000-01-01T12:00:00Z");
export function galacticPoint(longitude: number, latitude: number) {
  const vector = VectorFromSphere(new Spherical(latitude, longitude, 1), epoch);
  const { ra, dec } = EquatorFromVector(RotateVector(rotation, vector));
  return { raHours: ra, decDegrees: dec };
}

// Nested constant-latitude bands are an orientation aid, not a brightness map.
const bands = Array.from({ length: 12 }, (_, i) => 12 - i).map(radius => [radius, -radius].map(lat =>
  Array.from({ length: 180 }, (_, i) => galacticPoint(i * 2, lat))));
const bandPaths = new WeakMap<SkyFrame, Path2D[]>();
export function drawGalaxy(ctx: CanvasRenderingContext2D, frame: SkyFrame, scale: number) {
  let paths = bandPaths.get(frame);
  if (!paths) {
    paths = bands.map(band => {
      const path = new Path2D();
      for (const edge of band) {
        for (const [i, sample] of edge.entries()) {
          const { x, y } = projectStar(frame.fromJ2000(sample), frame);
          if (i === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        }
        path.closePath();
      }
      return path;
    });
    bandPaths.set(frame, paths);
  }
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(115, 157, 218, 0.015)";
  for (const path of paths) ctx.fill(path, "evenodd");
  ctx.restore();
}
