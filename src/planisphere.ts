import { drawGalaxy, faintZoom, starColor } from "./appearance";
import { memberNames, exampleGroups, type Asterism } from "./traditional";
import type { Figure } from "./constellation-search";
import type { Layers } from "./sky-layers";
import { drawTrajectory, type Trail } from "./trajectory";
import { starId, planetId, type Marker } from "./targets";
import { horizonDirection, horizonPoint, horizontalPosition, projectStar } from "./sky";
import type { Equatorial, Point, SkyFrame } from "./sky";
import { clusterLabelZoom, visibleClusters, displayDeep, drawDeepSymbol } from "./clusters";
import { dayOfYear, shiftDate } from "./observation";
import { Body } from "astronomy-engine";
import { drawMoon, type lunarPhase } from "./moon";
import type { SolarPosition } from "./planets";
import type { SkyView } from "./sky-viewport";
import { allStarLabelsZoom, labelOverlap, placeStarLabel, starsToLabel } from "./star-labels";
import type { LabelBox } from "./star-labels";

const overview = (g: Asterism) => g.region === g.name || g.name.endsWith("垣") || exampleGroups.includes(g);
const size = 800;
const outerRadius = 300;
const fullTurn = 2 * Math.PI;
const backgroundMagnitudeLimit = 4.5;
const stellarMagnitudeRange = { brightest: -1.5, faintest: 5.5 };
const brightStarMagnitudeLimit = 3.5;
const clusterColor = "#cfb7f6";
const clusterRadius = 7;
const memberLabelZoom = 3;
export const dateRing = { inner: 319, outer: 356 };
const directions = [
  { label: "北", azimuth: 0, dx: 0, dy: -17 },
  { label: "东", azimuth: 90, dx: -16, dy: 0 },
  { label: "南", azimuth: 180, dx: 0, dy: 17 },
  { label: "西", azimuth: 270, dx: 16, dy: 0 },
];

export interface Star extends Equatorial {
  hip: number;
  supplementary: boolean;
  colorIndex?: number;
  faint: boolean;
  magnitude: number;
}

interface Catalog {
  stars: readonly Star[];
  constellations: readonly { name: string; paths: readonly number[][] }[];
  lineStars: ReadonlySet<number>;
  names: ReadonlyMap<number, string>;
  bodies: readonly SolarPosition[];
  phase: ReturnType<typeof lunarPhase>;
}

interface ChartOptions {
  figure?: Figure;
  figureLabel?: boolean;
  selection?: string;
  horizonOnly: boolean;
  layers: Layers;
  view?: SkyView;
  trail?: Trail;
}

function starOpacity(magnitude: number) {
  const { brightest, faintest } = stellarMagnitudeRange;
  const brightness = Math.max(0, Math.min(1, (faintest - magnitude) / (faintest - brightest)));
  // Compress the visual range so the faintest catalog stars remain visible.
  return 0.38 + 0.62 * brightness;
}

export function starRadius(magnitude: number, horizonOnly: boolean) {
  const radius = Math.max(0.45, 2.25 - 0.33 * magnitude);
  if (!horizonOnly) return radius;
  // Accentuate the brightest stars while keeping the ordinary and faint points small.
  const range = brightStarMagnitudeLimit - stellarMagnitudeRange.brightest;
  const prominence = Math.max(0, Math.min(1, (brightStarMagnitudeLimit - magnitude) / range));
  return radius + 6.5 * prominence ** 1.6;
}

export function fitHorizon(latitude: number, width: number, height: number) {
  const outline = horizonOutline(latitude);
  const bounds = latitude === 0
    ? { left: -180, right: 180, top: 0, bottom: 180 }
    : {
      left: Math.min(...outline.map(point => point.x)),
      right: Math.max(...outline.map(point => point.x)),
      top: Math.min(...outline.map(point => point.y)),
      bottom: Math.max(...outline.map(point => point.y)),
    };
  const padding = Math.min(32, width / 8, height / 8);
  const scale = Math.min(
    (width - 2 * padding) / (bounds.right - bounds.left),
    (height - 2 * padding) / (bounds.bottom - bounds.top),
  );
  return {
    outline,
    scale,
    center: {
      x: (width - (bounds.left + bounds.right) * scale) / 2,
      y: (height - (bounds.top + bounds.bottom) * scale) / 2,
    },
  };
}

function horizonOutline(latitude: number) {
  return Array.from({ length: 720 }, (_, step) => horizonPoint(latitude, step * Math.PI / 360));
}

export function pointerOnDisc(canvas: HTMLCanvasElement, event: MouseEvent) {
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * size / bounds.width - size / 2;
  const y = (event.clientY - bounds.top) * size / bounds.height - size / 2;
  return { x, y, angle: Math.atan2(y, x), radius: Math.hypot(x, y) };
}

// A pan or zoom does not change the equatorial transform or the horizon.
const projections = new WeakMap<SkyFrame, Map<number, Point & { aboveHorizon: boolean }>>();

export function drawPlanisphere(
  canvas: HTMLCanvasElement,
  frame: SkyFrame,
  catalog: Catalog,
  date: string,
  time: string,
  { selection, figure, figureLabel = true, horizonOnly, layers, view, trail }: ChartOptions,
) {
  const bounds = horizonOnly ? canvas.getBoundingClientRect() : { width: size, height: size };
  const { width, height } = bounds;
  const center: Point = { x: width / 2, y: height / 2 };
  if (!width || !height) return { visible: [], center, keyboard: [] };
  const pixelWidth = Math.max(1, Math.round(width * window.devicePixelRatio));
  const pixelHeight = Math.max(1, Math.round(height * window.devicePixelRatio));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext("2d");
  if (!context) return { visible: [], center, keyboard: [] };

  const fitted = horizonOnly ? fitHorizon(frame.latitude, width, height) : undefined;
  const zoom = view?.zoom ?? 1;
  const scale = fitted ? fitted.scale * zoom : outerRadius / (180 - Math.abs(frame.latitude));
  if (fitted) {
    center.x += (fitted.center.x - center.x) * zoom + (view?.offset.x ?? 0);
    center.y += (fitted.center.y - center.y) * zoom + (view?.offset.y ?? 0);
  }
  const windowPath = new Path2D();
  if (frame.latitude === 0) {
    windowPath.arc(0, 0, 180 * scale, 0, Math.PI);
  } else {
    const outline = fitted?.outline ?? horizonOutline(frame.latitude);
    for (const [step, point] of outline.entries()) {
      if (step === 0) windowPath.moveTo(point.x * scale, point.y * scale);
      else windowPath.lineTo(point.x * scale, point.y * scale);
    }
  }
  windowPath.closePath();

  const pixelX = pixelWidth / width;
  const pixelY = pixelHeight / height;
  context.resetTransform();
  context.clearRect(0, 0, pixelWidth, pixelHeight);
  context.setTransform(pixelX, 0, 0, pixelY, center.x * pixelX, center.y * pixelY);
  if (!horizonOnly) {
    context.beginPath();
    context.arc(0, 0, outerRadius, 0, fullTurn);
    context.fillStyle = "#1e2939";
    context.fill();
    context.strokeStyle = "#40516a";
    context.stroke();
  }

  context.fillStyle = "#0a1323";
  context.fill(windowPath);
  context.save();
  context.clip(windowPath);
  const modern = layers.mode !== "traditional";
  const figureStars = new Set(figure?.members);
  const traditional = layers.mode !== "modern";
  if (layers.galaxy) drawGalaxy(context, frame, scale);
  const includeFaint = layers.faint && layers.backgroundStars && zoom >= faintZoom;
  const cached = projections.get(frame) ?? new Map<number, Point & { aboveHorizon: boolean }>();
  projections.set(frame, cached);
  const projected = new Map<number, Point & Pick<Star, "hip" | "magnitude" | "colorIndex"> & { aboveHorizon: boolean }>();
  for (const star of catalog.stars) {
    if ((star.faint && !includeFaint || star.supplementary && !(includeFaint && star.magnitude <= 6.5) && !(traditional && layers.members.has(star.hip)))
        && !figureStars.has(star.hip) && selection !== starId(star.hip)) continue;
    let point = cached.get(star.hip);
    if (!point) {
      const equatorial = frame.fromJ2000(star);
      point = { ...projectStar(equatorial, frame), aboveHorizon: horizontalPosition(equatorial, frame).altitude >= 0 };
      cached.set(star.hip, point);
    }
    const x = point.x * scale, y = point.y * scale;
    if (star.faint && (!point.aboveHorizon || x + center.x < 0 || x + center.x >= width ||
        y + center.y < 0 || y + center.y >= height)) continue;
    projected.set(star.hip, { hip: star.hip, x, y, aboveHorizon: point.aboveHorizon,
      magnitude: star.magnitude, colorIndex: star.colorIndex });
  }
  const labels: { text: string; x: number; y: number }[] = [];
  context.strokeStyle = "#496384";
  context.beginPath();
  for (const constellation of modern ? catalog.constellations : []) {
    if (constellation.name === figure?.name) continue;
    const labelStars = new Set<number>();
    for (const [left, right] of constellation.paths) {
      const from = projected.get(left);
      const to = projected.get(right);
      if (!from || !to || (!from.aboveHorizon && !to.aboveHorizon)) continue;
      if (layers.constellationLines) {
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
      }
      if (from.aboveHorizon) labelStars.add(left);
      if (to.aboveHorizon) labelStars.add(right);
    }
    if (labelStars.size < 2) continue;
    let x = 0;
    let y = 0;
    for (const hip of labelStars) {
      const star = projected.get(hip)!;
      x += star.x;
      y += star.y;
    }
    labels.push({ text: constellation.name, x: x / labelStars.size, y: y / labelStars.size - 7 });
  }
  if (modern && layers.constellationLines) context.stroke();

  const traditionalLabels: typeof labels = [];
  const focus = traditional ? layers.focus : undefined;
  const highlight = new Set(focus?.members);
  const clusterGroups = new Map<string, Asterism>();
  if (traditional) {
    context.save();
    context.strokeStyle = "#ce886e";
    context.lineWidth = 1.15;
    if (modern) context.setLineDash([5, 3]);
    context.beginPath();
    for (const group of layers.groups) {
      if (group.name === figure?.name) continue;
      if (group.cluster) {
        clusterGroups.set(group.cluster, group);
        continue;
      }
      if (layers.asterismLines) {
        for (const [a, b] of group.segments) {
          const from = projected.get(a), to = projected.get(b);
          if (!from || !to || (!from.aboveHorizon && !to.aboveHorizon)) continue;
          context.moveTo(from.x, from.y);
          context.lineTo(to.x, to.y);
        }
      }
      if (!layers.asterismNames || (!layers.region && zoom < 1.5 && !overview(group))) continue;
      const members = group.members.map(id => projected.get(id)!).filter(star => star.aboveHorizon);
      if (!members.length || (!layers.region && members.length < Math.min(2, group.members.length))) continue;
      traditionalLabels.push({
        text: group.name,
        x: members.reduce((sum, star) => sum + star.x, 0) / members.length,
        y: members.reduce((sum, star) => sum + star.y, 0) / members.length + 9,
      });
    }
    if (layers.asterismLines) context.stroke();
    context.restore();
  }

  const occupied: LabelBox[] = [];
  if (figure) {
    context.save();
    context.strokeStyle = "#ffce85";
    context.lineWidth = 1.8;
    context.beginPath();
    for (const [left, right] of figure.paths) {
      const from = projected.get(left), to = projected.get(right);
      if (!from?.aboveHorizon || !to?.aboveHorizon) continue;
      const dx = to.x - from.x, dy = to.y - from.y;
      const gap = starRadius(from.magnitude, horizonOnly) + 3;
      const end = starRadius(to.magnitude, horizonOnly) + 3;
      const length = Math.hypot(dx, dy);
      if (length <= gap + end) continue;
      context.moveTo(from.x + dx * gap / length, from.y + dy * gap / length);
      context.lineTo(to.x - dx * end / length, to.y - dy * end / length);
      // Reserve a narrow strip along the line for label placement.
      for (let d = gap; d < length - end; d += 10) {
        occupied.push({ x: from.x + dx * d / length - 5, y: from.y + dy * d / length, width: 10, height: 10 });
      }
    }
    context.stroke();
    context.restore();
  }
  if (trail) drawTrajectory(context, trail, scale);
  const namedStars = [];
  const traditionalStars = [];
  const visible: Marker[] = [];
  const showClusters = horizonOnly && zoom >= clusterLabelZoom;
  const clusters = visibleClusters(frame, { center, scale, width, height })
    .filter(c => displayDeep(layers.deep, c, zoom) || c.id === selection || clusterGroups.has(c.designation))
    .sort((a, b) => Number(b.id === selection) - Number(a.id === selection));
  if (clusters.length) {
    context.save();
    context.strokeStyle = clusterColor;
    context.lineWidth = 1.3;
    for (const { x, y, designation, id, category } of clusters) {
      const group = clusterGroups.get(designation);
      if (group && layers.asterismNames) traditionalLabels.push({ text: group.name, x, y: y + 17 });
      visible.push({ id, x, y, radius: clusterRadius });
      drawDeepSymbol(context, category, x, y, clusterRadius);
      occupied.push({ x: x - clusterRadius, y, width: 2 * clusterRadius, height: 2 * clusterRadius });
    }
    context.restore();
  }
  context.fillStyle = "#f6f0df";
  for (const star of projected.values()) {
    if (!star.aboveHorizon) continue;
    const screenX = center.x + star.x;
    const screenY = center.y + star.y;
    if (screenX < 0 || screenX >= width || screenY < 0 || screenY >= height) continue;
    const named = catalog.names.has(star.hip);
    if (!layers.backgroundStars && !figureStars.has(star.hip) && star.magnitude > backgroundMagnitudeLimit && !named && !(modern && catalog.lineStars.has(star.hip))
        && !(traditional && layers.members.has(star.hip)) && selection !== starId(star.hip)) {
      continue;
    }
    const radius = starRadius(star.magnitude, horizonOnly);
    if (layers.color) context.fillStyle = starColor(star.colorIndex);
    if (horizonOnly) context.globalAlpha = starOpacity(star.magnitude);
    context.beginPath();
    context.arc(star.x, star.y, radius, 0, fullTurn);
    context.fill();
    visible.push({ id: starId(star.hip), x: star.x, y: star.y, radius, faint: !named });
    if (named) namedStars.push({ ...star, radius });
    if (horizonOnly && traditional && layers.starNames && layers.members.has(star.hip) &&
        (highlight.has(star.hip) || zoom >= (layers.region ? 2 : memberLabelZoom) || selection === starId(star.hip))) {
      traditionalStars.push({ ...star, radius });
    }
    if (horizonOnly && radius > 3) {
      occupied.push({ x: star.x - radius, y: star.y, width: 2 * radius, height: 2 * radius });
    }
  }
  context.globalAlpha = 1;

  if (figure) {
    context.save();
    context.strokeStyle = "#ffce85";
    context.lineWidth = 1.4;
    for (const hip of figureStars) {
      const star = projected.get(hip);
      if (!star?.aboveHorizon) continue;
      const r = starRadius(star.magnitude, horizonOnly) + 3;
      context.beginPath();
      context.arc(star.x, star.y, r, 0, fullTurn);
      context.stroke();
      occupied.push({ x: star.x - r, y: star.y, width: 2 * r, height: 2 * r });
    }
    context.restore();
  }
  if (focus) {
    context.strokeStyle = "#ffab78";
    context.lineWidth = 1.7;
    for (const hip of highlight) {
      const point = projected.get(hip)!;
      if (!point.aboveHorizon) continue;
      context.beginPath();
      context.arc(point.x, point.y, Math.max(4, starRadius(point.magnitude, horizonOnly) + 2), 0, fullTurn);
      context.stroke();
    }
    context.lineWidth = 1;
    traditionalLabels.sort((a, b) => Number(b.text === focus.name) - Number(a.text === focus.name));
  }
  namedStars.sort((a, b) => a.magnitude - b.magnitude);
  const insideHorizon = (x: number, y: number) =>
    context.isPointInPath(windowPath, (center.x + x) * pixelX, (center.y + y) * pixelY);
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.font = horizonOnly ? "13px sans-serif" : "11px sans-serif";
  const writeLabel = (text: string, x: number, y: number) => {
    const width = context.measureText(text).width;
    const box = { x, y, width };
    if (occupied.some(other => labelOverlap(box, other)) || !insideHorizon(x + width / 2, y)) return false;
    occupied.push(box);
    context.fillText(text, x, y);
    return true;
  };
  for (const body of catalog.bodies) {
    if (horizontalPosition(body, frame).altitude < 0) continue;
    const position = projectStar(body, frame);
    const x = position.x * scale;
    const y = position.y * scale;
    if (x + center.x < 0 || x + center.x >= width || y + center.y < 0 || y + center.y >= height) continue;
    const moon = body.body === Body.Moon;
    const sun = body.body === Body.Sun;
    const radius = moon || sun ? (horizonOnly ? 10 : 6) : 3.25;
    visible.push({ id: planetId(body.name), x, y, radius });
    context.fillStyle = sun ? "#ffd78a" : moon ? "#fff1cb" : "#90dfd2";
    if (moon) drawMoon(context, x, y, radius, catalog.phase);
    else {
      context.beginPath();
      context.arc(x, y, radius, 0, fullTurn);
      context.strokeStyle = context.fillStyle;
      if (sun) context.fill();
      else context.stroke();
    }
    const gap = Math.ceil(radius) + 3;
    if (!writeLabel(body.name, x + gap, y - 5)) {
      writeLabel(body.name, x - context.measureText(body.name).width - gap, y + 5);
    }
    occupied.push({ x: x - radius, y, width: 2 * radius, height: 2 * radius });
  }
  const written = new Set<string>();
  const viewport = { left: 2 - center.x, right: width - center.x - 2, top: 2 - center.y, bottom: height - center.y - 2 };
  const drawName = (name: string, position: Point & { radius: number }, force: boolean) => {
    if (written.has(name)) return;
    const box = placeStarLabel(position, context.measureText(name).width, viewport, occupied, insideHorizon, force);
    if (!box) return;
    occupied.push(box);
    context.fillText(name, box.x, box.y, box.width);
    written.add(name);
  };
  if (figure && figureLabel) {
    const anchor = figure.members.flatMap(hip => projected.get(hip) ?? [])
      .filter(star=>star.aboveHorizon && star.x>viewport.left && star.x<viewport.right &&
        star.y>viewport.top && star.y<viewport.bottom)
      .sort((a,b)=>a.magnitude-b.magnitude)[0];
    if (anchor) {
      context.fillStyle = "#ffce85";
      drawName(figure.name, {...anchor, radius:starRadius(anchor.magnitude,horizonOnly)+10}, false);
    }
  }
  const selectedStar = traditionalStars.find(star => starId(star.hip) === selection);
  if (selectedStar) {
    context.fillStyle = "#f3dbad";
    drawName(memberNames.get(selectedStar.hip)![0], selectedStar, true);
  }
  context.fillStyle = "#ffb99d";
  for (const { text, x, y } of traditionalLabels) {
    if (written.has(text)) continue;
    const left = x - context.measureText(text).width / 2;
    if (writeLabel(text, left, y) || writeLabel(text, left, y - 20) || writeLabel(text, left, y + 14)) written.add(text);
  }
  context.fillStyle = "#a7bcda";
  if (layers.constellationNames) for (const { text, x, y } of labels) {
    const left = x - context.measureText(text).width / 2;
    if (!writeLabel(text, left, y) && traditional) writeLabel(text, left, y - 16);
  }
  context.fillStyle = "#f3dbad";
  for (const star of namedStars) {
    const text = catalog.names.get(star.hip)!;
    if (layers.starNames && !horizonOnly && !written.has(text)) writeLabel(text, star.x + 4, star.y + 6);
  }
  const selected = visible.find(marker => marker.id === selection);
  if (selected) {
    context.strokeStyle = "#e6b87e";
    context.beginPath();
    context.arc(selected.x, selected.y, Math.max(6, selected.radius + 3), 0, fullTurn);
    context.stroke();
  }
  context.restore();

  context.strokeStyle = "#8294ad";
  context.stroke(windowPath);
  context.fillStyle = "#e9e1cb";
  context.font = "14px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const { label, azimuth, dx, dy } of directions) {
    const point = horizonDirection(frame.latitude, azimuth);
    const x = point.x * scale + dx;
    const y = point.y * scale + dy;
    context.fillText(label, x, y);
    const labelWidth = context.measureText(label).width;
    occupied.push({ x: x - labelWidth / 2, y, width: labelWidth });
  }
  if (horizonOnly) {
    context.font = "13px sans-serif";
    context.textAlign = "left";
    context.fillStyle = clusterColor;
    if (showClusters) for (const cluster of clusters) {
      const label = zoom >= 3 || cluster.id === selection || layers.deep === "自动" ? cluster.label : cluster.designation;
      drawName(label, { ...cluster, radius: clusterRadius }, cluster.id === selection);
    }
    context.fillStyle = "#f3dbad";
    if (layers.starNames) {
      traditionalStars.sort((a, b) => a.magnitude - b.magnitude);
      for (const star of traditionalStars) {
        if (highlight.has(star.hip)) drawName(memberNames.get(star.hip)![0], star, false);
      }
      for (const star of starsToLabel(namedStars, zoom)) {
        drawName(catalog.names.get(star.hip)!, star, zoom >= allStarLabelsZoom);
      }
      for (const star of traditionalStars) drawName(memberNames.get(star.hip)![0], star, false);
    }
  } else {
    drawRings(context, date, time, frame.latitude < 0 ? -1 : 1);
  }
  const keyboard = [
    ...namedStars.map(star => starId(star.hip)),
    ...visible.filter(marker => !marker.id.startsWith("star:")).map(marker => marker.id),
  ];
  return { visible, center, keyboard };
}

function drawRings(context: CanvasRenderingContext2D, date: string, time: string, hemisphere: number) {
  const [hours, minutes] = time.split(":").map(Number);
  const clockAngle = (hour: number) => -Math.PI / 2 - hemisphere * fullTurn * hour / 24;
  const selected = clockAngle(hours + minutes / 60);
  const { year, index, days } = dayOfYear(date);
  const january = `${year}-01-01`;
  const tick = (angle: number, start: number, end: number) => {
    context.beginPath();
    context.moveTo(Math.cos(angle) * start, Math.sin(angle) * start);
    context.lineTo(Math.cos(angle) * end, Math.sin(angle) * end);
    context.stroke();
  };
  const label = (text: string, angle: number, radius: number) => {
    context.fillText(text, Math.cos(angle) * radius, Math.sin(angle) * radius);
  };

  context.strokeStyle = "#4b5a71";
  for (const radius of [dateRing.outer, 366]) {
    context.beginPath();
    context.arc(0, 0, radius, 0, fullTurn);
    context.stroke();
  }
  context.fillStyle = "#c5cddd";
  context.font = "14px sans-serif";
  for (let day = 0; day < days; day++) {
    const iso = shiftDate(january, day);
    const dayOfMonth = Number(iso.slice(8));
    const angle = selected + hemisphere * fullTurn * (day - index) / days;
    tick(angle, dayOfMonth === 1 ? 346 : 352, dateRing.outer);
    if (dayOfMonth === 1) label(`${Number(iso.slice(5, 7))}月`, angle, 332);
  }
  for (let hour = 0; hour < 24; hour++) {
    const angle = clockAngle(hour);
    tick(angle, 366, 373);
    if (hour % 2 === 0) label(String(hour).padStart(2, "0"), angle, 383);
  }
  context.strokeStyle = "#e6b87e";
  tick(selected, dateRing.outer - 8, 374);
}
