import type { Point } from "./sky";

// Curated by recognition and usefulness for finding the constellation.
export const representativeStars = {
  And: [677, 5447],
  Aql: [97649],
  Ari: [9884],
  Aur: [24608],
  Boo: [69673, 72105],
  CMa: [32349],
  CMi: [37279],
  Car: [30438],
  Cas: [3179, 746],
  Cen: [71683, 68702],
  Cep: [105199],
  Cet: [3419, 14135],
  Col: [26634],
  CrB: [76267],
  Cru: [60718, 61084],
  Crv: [59803],
  Cyg: [102098, 100453],
  Dra: [87833, 85670],
  Eri: [7588],
  Gem: [37826, 36850],
  Gru: [109268],
  Her: [84345],
  Hya: [46390],
  Leo: [49669, 57632],
  Lep: [25985],
  Lib: [74785, 72622],
  Lup: [71860],
  Lyr: [91262],
  Mus: [61585],
  Oph: [86032],
  Ori: [27989, 24436],
  Pav: [100751],
  Peg: [113963, 113881],
  Per: [14576, 15863],
  Phe: [2081],
  PsA: [113368],
  Pup: [39429],
  Sco: [80763, 85927],
  Ser: [77070],
  Sgr: [90185, 92855],
  Tau: [21421, 25428],
  TrA: [82273],
  UMa: [54061, 53910],
  UMi: [11767],
  Vel: [39953, 44816],
  Vir: [65474],
} as const;

const representativeHips = new Set<number>(Object.values(representativeStars).flat());
const labelHeight = 13;
export const allStarLabelsZoom = 1.5;

export function starsToLabel<T extends { hip: number }>(visible: readonly T[], zoom: number): readonly T[] {
  return zoom >= allStarLabelsZoom ? visible : visible.filter(star => representativeHips.has(star.hip));
}

export interface LabelBox extends Point {
  width: number;
  height?: number;
}

interface LabelBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function labelOverlap(a: LabelBox, b: LabelBox): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) + 3;
  const halfA = (a.height ?? labelHeight) / 2;
  const halfB = (b.height ?? labelHeight) / 2;
  const height = Math.min(a.y + halfA, b.y + halfB) - Math.max(a.y - halfA, b.y - halfB);
  return Math.max(0, width) * Math.max(0, height);
}

export function placeStarLabel(
  star: Point & { radius?: number },
  textWidth: number,
  bounds: LabelBounds,
  occupied: readonly LabelBox[],
  insideHorizon: (x: number, y: number) => boolean,
  showAll: boolean,
): LabelBox | undefined {
  const width = Math.min(textWidth, bounds.right - bounds.left);
  const { x, y, radius = 0 } = star;
  const sideGap = Math.max(5, radius + 4);
  const verticalGap = Math.max(13, radius + labelHeight / 2 + 2);
  const candidates = [
    { x: x + sideGap, y: y + 7 },
    { x: x + sideGap, y: y - 8 },
    { x: x - width - sideGap, y: y + 7 },
    { x: x - width - sideGap, y: y - 8 },
    { x: x - width / 2, y: y + verticalGap },
    { x: x - width / 2, y: y - verticalGap },
    { x: x - width / 2, y: y + verticalGap + 9 },
    { x: x - width / 2, y: y - verticalGap - 9 },
  ];
  let fallback: LabelBox | undefined;
  let leastOverlap = Infinity;
  for (const position of candidates) {
    const box = {
      x: Math.max(bounds.left, Math.min(bounds.right - width, position.x)),
      y: Math.max(bounds.top + labelHeight / 2, Math.min(bounds.bottom - labelHeight / 2, position.y)),
      width,
    };
    const inside = insideHorizon(box.x, box.y) && insideHorizon(box.x + width, box.y);
    const overlap = occupied.reduce((area, other) => area + labelOverlap(box, other), 0);
    if (inside && overlap === 0) return box;
    if (showAll && overlap < leastOverlap) {
      fallback = box;
      leastOverlap = overlap;
    }
  }
  return fallback;
}
