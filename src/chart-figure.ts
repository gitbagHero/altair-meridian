import type { Figure } from "./constellation-search";
import { horizontalPosition, projectStar, type SkyFrame } from "./sky";
import { starId, targetById } from "./targets";

// Use the visible line stars, not the IAU boundary or a single representative star.
export function chartFigure(figure: Figure, frame: SkyFrame) {
  const points = figure.members.flatMap(hip => {
    const target = targetById.get(starId(hip));
    if (target?.kind !== "star") return [];
    const position = frame.fromJ2000(target);
    return horizontalPosition(position, frame).altitude < 0 ? [] : [projectStar(position, frame)];
  });
  const count = points.length;
  const total = figure.members.length;
  const label = figure.type === "星座" ? "连线星" : "成员星";
  const status = count === 0 ? label + "均在地平线以下" :
    count === total ? label + "均在地平线上方" : "部分" + label + "在地平线以下";
  return { points, status, total };
}
