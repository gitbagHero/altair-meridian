import data from "./data/traditional.json";
import clusters from "./data/clusters.json";
import { horizontalPosition, projectStar } from "./sky";
import type { Point, SkyFrame } from "./sky";

export const clusterCatalog = [...clusters, data.cluster];
export const clusterLabelZoom = 2;

interface ClusterViewport {
  center: Point;
  scale: number;
  width: number;
  height: number;
}

export function visibleClusters(frame: SkyFrame, { center, scale, width, height }: ClusterViewport) {
  const markers = [];
  for (const { name, designation, raHours, decDegrees } of clusterCatalog) {
    const position = frame.fromJ2000({ raHours, decDegrees });
    if (horizontalPosition(position, frame).altitude < 0) continue;
    const point = projectStar(position, frame);
    const x = point.x * scale;
    const y = point.y * scale;
    const screenX = center.x + x;
    const screenY = center.y + y;
    if (screenX < 0 || screenX >= width || screenY < 0 || screenY >= height) continue;
    markers.push({ designation, label: `${name} · ${designation}`, x, y });
  }
  return markers;
}
