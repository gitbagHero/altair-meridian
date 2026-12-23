export type Vector = [number, number, number]; // east, north, up
export type Aim = { azimuth: number; altitude: number };
export type Camera = Aim & { fov: number };
export const radians = Math.PI / 180;
export const home: Camera = { azimuth: 150, altitude: 25, fov: 76 };

export function camera(azimuth: number, altitude: number, fov: number): Camera {
  return {
    azimuth: ((azimuth % 360) + 360) % 360,
    altitude: Math.max(0, Math.min(90, altitude)),
    fov: Math.max(3, Math.min(105, fov)),
  };
}
export function direction({ azimuth, altitude }: Aim): Vector {
  const a = azimuth * radians, h = altitude * radians;
  return [Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h)];
}
export function dot(a: Vector, b: Vector) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function perspective(view: Camera, width: number, height: number) {
  // Analytic basis stays defined even when looking straight up.
  const forward = direction(view);
  const up = direction({ ...view, altitude: view.altitude + 90 });
  const right = direction({ azimuth: view.azimuth + 90, altitude: 0 });
  const focal = height / (2 * Math.tan(view.fov * radians / 2));
  function project(v: Vector) {
    const depth = dot(v, forward);
    if (depth <= 0.00001) return;
    return { x: width / 2 + focal * dot(v, right) / depth, y: height / 2 - focal * dot(v, up) / depth };
  }
  return { width, height, focal, forward, up, right, project, view };
}
export type Projection = ReturnType<typeof perspective>;

export function bindCamera(canvas: HTMLCanvasElement, change: (action: "pan" | "zoom") => void, pick: (x: number, y: number) => void) {
  let view = { ...home };
  let drag: { x: number; y: number; start: Camera; moved: boolean; id: number } | undefined;
  function move(az: number, alt: number, fov = view.fov) {
    view = camera(az, alt, fov);
    change("pan");
  }
  function reset() { move(home.azimuth, home.altitude, home.fov); }
  function zoom(factor: number) {
    view = camera(view.azimuth, view.altitude, view.fov * factor);
    change("zoom");
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, start: view, moved: false, id: e.pointerId };
  };
  canvas.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const x = e.clientX - drag.x, y = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(x, y) < 4) return;
    drag.moved = true;
    const k = drag.start.fov / canvas.clientHeight;
    move(drag.start.azimuth - k * x, drag.start.altitude + k * y);
  };
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) pick(e.offsetX, e.offsetY);
    drag = undefined;
  };
  canvas.onpointercancel = canvas.onlostpointercapture = () => { drag = undefined; };
  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * (e.deltaMode === 0 ? 1 : 16) / (e.ctrlKey ? 120 : 550)));
  }, { passive: false });
  canvas.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = view.fov * (e.shiftKey ? .2 : .055);
    switch (e.key) {
      case "ArrowLeft": move(view.azimuth - step, view.altitude); break;
      case "ArrowRight": move(view.azimuth + step, view.altitude); break;
      case "ArrowUp": move(view.azimuth, view.altitude + step); break;
      case "ArrowDown": move(view.azimuth, view.altitude - step); break;
      case "+": case "=": zoom(.8); break;
      case "-": zoom(1.25); break;
      case "Home": reset(); break;
      default: return;
    }
    e.preventDefault();
  };
  document.querySelector("#reset")!.addEventListener("click", reset);
  document.querySelector("#closer")!.addEventListener("click", () => zoom(.8));
  document.querySelector("#wider")!.addEventListener("click", () => zoom(1.25));
  return {
    current: () => view,
    aim(aim: Aim, fov = view.fov) { view = camera(aim.azimuth, aim.altitude, fov); },
  };
}
