import { fitHorizon } from "./planisphere";
import type { Point } from "./sky";

export interface SkyView {
  zoom: number;
  offset: Point;
  allowEdgeCenter?: boolean;
}

const defaultView: SkyView = { zoom: 1, offset: { x: 0, y: 0 } };
const maxZoom = 8;

export function boundSkyView(view: SkyView, width: number, height: number): SkyView {
  // A located object on the horizon can require more pan than ordinary zoom.
  const limit = view.allowEdgeCenter ? Math.min(view.zoom, 2 * (view.zoom - 1)) : view.zoom - 1;
  const maxX = width * limit / 2;
  const maxY = height * limit / 2;
  return {
    ...view,
    offset: {
      x: Math.max(-maxX, Math.min(maxX, view.offset.x)),
      y: Math.max(-maxY, Math.min(maxY, view.offset.y)),
    },
  };
}

export function zoomSkyView(view: SkyView, target: number, anchor: Point, width: number, height: number): SkyView {
  const zoom = Math.max(1, Math.min(maxZoom, target));
  if (zoom === view.zoom) return view;
  if (zoom === 1) return defaultView;
  const ratio = zoom / view.zoom;
  return boundSkyView({
    ...view,
    zoom,
    offset: {
      x: anchor.x - (anchor.x - view.offset.x) * ratio,
      y: anchor.y - (anchor.y - view.offset.y) * ratio,
    },
  }, width, height);
}

export function centeredView(point: Point, latitude: number, width: number, height: number, zoom: number): SkyView {
  const fit = fitHorizon(latitude, width, height);
  const scale = Math.max(2, zoom);
  return {
    zoom: scale, allowEdgeCenter: true,
    offset: {
      x: (width / 2 - fit.center.x - point.x * fit.scale) * scale,
      y: (height / 2 - fit.center.y - point.y * fit.scale) * scale,
    },
  };
}

export function figureView(points: readonly Point[], latitude: number, width: number, height: number): SkyView {
  if (!points.length || !width || !height) return defaultView;
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  const { scale } = fitHorizon(latitude, width, height);
  const zoom = Math.min(4, width * .58 / ((right - left) * scale), height * .58 / ((bottom - top) * scale));
  // The overview is safer than clipping long figures at the minimum centred zoom.
  if (zoom < 2) return defaultView;
  return centeredView({ x: (left + right) / 2, y: (top + bottom) / 2 }, latitude, width, height, zoom);
}

export function setupSkyViewport(
  canvas: HTMLCanvasElement,
  zoomLabel: HTMLOutputElement,
  redraw: () => void,
  pick: (point: Point) => void,
  onManualView: (action: "zoom" | "pan") => void,
) {
  let view = defaultView;
  let frame: number | undefined;
  let drag: { pointer: number; point: Point } | undefined;
  let dragged = false;
  let gestureZoom: number | undefined;

  function scheduleDraw() {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      zoomLabel.value = `${Math.floor(view.zoom * 100 + 1e-8)}%`;
      canvas.classList.toggle("zoomed", view.zoom > 1);
      redraw();
    });
  }

  function zoomAt(target: number, event?: { clientX: number; clientY: number }) {
    const bounds = canvas.getBoundingClientRect();
    const anchor = event ? {
      x: event.clientX - bounds.left - bounds.width / 2,
      y: event.clientY - bounds.top - bounds.height / 2,
    } : { x: 0, y: 0 };
    const next = zoomSkyView(view, target, anchor, bounds.width, bounds.height);
    if (next === view) return;
    onManualView("zoom");
    view = next;
    if (view.zoom === 1 && drag) canvas.releasePointerCapture(drag.pointer);
    scheduleDraw();
  }

  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    if (!event.deltaY || (event.ctrlKey && gestureZoom !== undefined)) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    const sensitivity = event.ctrlKey ? 100 : 420;
    zoomAt(view.zoom * Math.exp(-event.deltaY * unit / sensitivity), event);
  }, { passive: false });

  // Safari exposes trackpad pinch through its gesture events.
  canvas.addEventListener("gesturestart", event => {
    event.preventDefault();
    gestureZoom = view.zoom;
  });

  canvas.addEventListener("gesturechange", event => {
    event.preventDefault();
    const gesture = event as MouseEvent & { scale: number };
    if (gestureZoom === undefined || !Number.isFinite(gesture.scale)) return;
    zoomAt(gestureZoom * gesture.scale, gesture);
  });

  canvas.addEventListener("gestureend", event => {
    event.preventDefault();
    gestureZoom = undefined;
  });

  canvas.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const factor = event.key === "+" || event.key === "=" ? 1.25 : event.key === "-" ? 0.8 : 1;
    if (factor === 1) return;
    event.preventDefault();
    zoomAt(view.zoom * factor);
  });

  canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    if (view.zoom === 1) return;
    drag = {
      pointer: event.pointerId,
      point: { x: event.clientX, y: event.clientY },
    };
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.pointer || view.zoom === 1) return;
    const dx = event.clientX - drag.point.x;
    const dy = event.clientY - drag.point.y;
    if (!dragged && Math.hypot(dx, dy) < 4) return;
    onManualView("pan");
    dragged = true;
    drag.point = { x: event.clientX, y: event.clientY };
    canvas.classList.add("panning");
    view = boundSkyView({
      ...view,
      offset: { x: view.offset.x + dx, y: view.offset.y + dy },
    }, canvas.clientWidth, canvas.clientHeight);
    scheduleDraw();
  });

  function endDrag(event: PointerEvent) {
    if (event.pointerId !== drag?.pointer) return;
    drag = undefined;
    canvas.classList.remove("panning");
  }

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);

  canvas.addEventListener("click", event => {
    if (dragged) return;
    const bounds = canvas.getBoundingClientRect();
    pick({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
  });

  return {
    framePoints(points: readonly Point[], latitude: number) {
      const { width, height } = canvas.getBoundingClientRect();
      view = figureView(points, latitude, width, height);
      zoomLabel.value = `${Math.floor(view.zoom * 100 + 1e-8)}%`;
      canvas.classList.toggle("zoomed", view.zoom > 1);
    },
    centerOn(point: Point, latitude: number) {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      view = centeredView(point, latitude, width, height, view.zoom);
      zoomLabel.value = `${Math.floor(view.zoom * 100 + 1e-8)}%`;
      canvas.classList.add("zoomed");
    },
    restore({ x, y, zoom }: { x: number; y: number; zoom: number }) {
      const { width, height } = canvas.getBoundingClientRect();
      view = boundSkyView({ zoom, offset: { x: x * width, y: y * height }, allowEdgeCenter: true }, width, height);
      scheduleDraw();
    },
    current() {
      const { width, height } = canvas.getBoundingClientRect();
      view = boundSkyView(view, width, height);
      return view;
    },
    reset() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      drag = undefined;
      dragged = false;
      gestureZoom = undefined;
      view = defaultView;
      zoomLabel.value = "100%";
      canvas.classList.remove("zoomed", "panning");
    },
  };
}
