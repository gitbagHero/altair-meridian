import { compassDirection, targetFacts, targetPosition } from "./target-position";
import { bindPicker } from "./picker";
import { searchTargets, resultTitle } from "./target-search";
import { stars, describeTarget, nearestTarget, targetById, type Marker } from "./targets";
import "./style.css";
import sky from "./data/sky.json";
import { createSkyFrame } from "./sky";
import { drawPlanisphere, dateRing, pointerOnDisc } from "./planisphere";
import { dateAt, dayOfYear, defaultObservationTime, instantAt, shiftDate } from "./observation";
import { describeCity, searchCities } from "./cities";
import type { City } from "./cities";
import { planetPositions } from "./planets";
import { setupNightTimeline } from "./night-timeline";
import { setupSkyViewport } from "./sky-viewport";

const canvas = document.querySelector<HTMLCanvasElement>("#planisphere")!;
const page = document.querySelector<HTMLElement>("main")!;
const expand = document.querySelector<HTMLButtonElement>("#expand-sky")!;
const close = document.querySelector<HTMLButtonElement>("#close-sky")!;
const expanded = document.querySelector<HTMLElement>("#expanded-sky")!;
const expandedCanvas = document.querySelector<HTMLCanvasElement>("#expanded-chart")!;
const expandedStage = document.querySelector(".expanded-stage")!;
const expandedTools = document.querySelector<HTMLElement>(".expanded-tools")!;
const toolsToggle = document.querySelector<HTMLButtonElement>("#expanded-tools-toggle")!;
const expandedOptions = document.querySelector<HTMLElement>("#expanded-options")!;
const expandedStatus = document.querySelector("#expanded-status")!;
const expandedLocation = document.querySelector("#expanded-location")!;
const date = document.querySelector<HTMLInputElement>("#date")!;
const time = document.querySelector<HTMLInputElement>("#time")!;
const status = document.querySelector("#chart-status")!;
const detail = document.querySelector<HTMLElement>("#star-detail")!;
const controls = detail.parentElement!;
const trackTarget = document.querySelector<HTMLButtonElement>("#track-target")!;
const centerTarget = document.querySelector<HTMLButtonElement>("#center-target")!;
const targetSite = document.querySelector("#target-site")!;
const targetData = document.querySelector("#target-facts")!;
const targetDirection = document.querySelector("#target-direction")!;
const visibilityStatus = document.querySelector("#visibility-status")!;
const starName = document.querySelector("#star-name")!;
const starAliases = document.querySelector("#star-aliases")!;
const starGroup = document.querySelector("#star-group")!;
const locationName = document.querySelector("#location-name")!;
const citySearch = document.querySelector<HTMLInputElement>("#city-search")!;
const cityResults = document.querySelector<HTMLUListElement>("#city-results")!;
const locate = document.querySelector<HTMLButtonElement>("#locate")!;
const locationStatus = document.querySelector("#location-status")!;
const timeZoneControl = document.querySelector<HTMLElement>("#time-zone-control")!;
const timeZone = document.querySelector<HTMLSelectElement>("#time-zone")!;
let location = { name: "北京", latitude: 39.9042, longitude: 116.4074, timeZone: "Asia/Shanghai" };
let locationRequest = 0;
let matches: City[] = [];
const catalog = {
  stars,
  constellations: sky.constellations,
  lineStars: new Set(sky.constellations.flatMap(({ paths }) => paths.flat())),
  names: new Map(sky.details.map(star => [star.hip, star.name])),
};
const layers = { constellationLines: true, backgroundStars: true };
let visible: Marker[] = [];
let keyboard: string[] = [];
let expandedCenter = { x: 0, y: 0 };
let selection: string | undefined;
// Repeat one-shot centering during fullscreen resize, but not after the observation changes.
let focusKey = "";
let tracking = false;

function selectTarget(id?: string) {
  selection = id;
  tracking = false;
  focusKey = "";
}

function observationKey() {
  return [selection, date.value, time.value, location.latitude, location.longitude, location.timeZone].join("/");
}
let nativeFullscreen = false;
let fullscreenRequest = false;
const updateNightTimeline = setupNightTimeline(date, time, render, todayAtLocation);
const viewport = setupSkyViewport(expandedCanvas, document.querySelector<HTMLOutputElement>("#sky-zoom")!, render, point => {
  selectTarget(nearestTarget(visible, point.x - expandedCenter.x, point.y - expandedCenter.y));
  render();
}, action => {
  focusKey = "";
  if (action === "pan") tracking = false;
});

const targetSearch = document.querySelector<HTMLInputElement>("#target-search")!;
const picker = targetSearch.parentElement!;
const help = document.querySelector(".chart-help")!;
bindPicker(targetSearch, document.querySelector("#target-results")!, searchTargets, resultTitle, target => {
  selectTarget(target.id);
  focusKey = expanded.hidden ? "" : observationKey();
  targetSearch.value = "";
  render();
  (expanded.hidden ? canvas : expandedCanvas).focus({ preventScroll: true });
}, "未找到匹配的天体。");

date.value = todayAtLocation();
time.value = defaultObservationTime;

function todayAtLocation() {
  return dateAt(new Date(), location.timeZone);
}

function render() {
  const horizonOnly = !expanded.hidden;
  const activeCanvas = horizonOnly ? expandedCanvas : canvas;
  const activeStatus = horizonOnly ? expandedStatus : status;
  if (horizonOnly) {
    expandedLocation.textContent = location.name;
    updateNightTimeline();
  }
  const instant = date.validity.valid && time.validity.valid
    ? instantAt(date.value, time.value, location.timeZone)
    : null;
  if (!instant) {
    activeStatus.textContent = "请选择有效的当地日期和时间。";
    activeCanvas.hidden = true;
    detail.hidden = true;
    visible = [];
    keyboard = [];
    return;
  }
  activeStatus.textContent = "";
  activeCanvas.hidden = false;
  const frame = createSkyFrame(instant, location);
  const planets = planetPositions(instant, location);
  const target = selection ? targetById.get(selection) : undefined;
  const position = target && targetPosition(target, frame, planets);
  if (focusKey !== observationKey()) focusKey = "";
  if (horizonOnly && (tracking || focusKey) && position && position.altitude >= 0) {
    viewport.centerOn(position.point, frame.latitude);
  }
  const drawing = drawPlanisphere(activeCanvas, frame, { ...catalog, planets }, date.value, time.value, {
    selection, horizonOnly, layers, view: horizonOnly ? viewport.current() : undefined,
  });
  visible = drawing.visible;
  if (horizonOnly) expandedCenter = drawing.center;
  keyboard = drawing.keyboard;
  detail.hidden = !target;
  if (target && position) {
    const below = position.altitude < 0;
    trackTarget.textContent = tracking ? "停止追踪" : "持续追踪";
    trackTarget.setAttribute("aria-pressed", String(tracking));
    centerTarget.hidden = tracking;
    centerTarget.disabled = below;
    centerTarget.textContent = horizonOnly ? "重新定位" : "全屏定位";
    visibilityStatus.textContent = below ? (tracking ? "地平线以下，升起后恢复追踪" : "当前位于地平线以下") :
      tracking ? "正在追踪 · 拖动星图可停止" :
      target.kind === "cluster" && (!horizonOnly || viewport.current().zoom < 2) ? "全屏放大至 200% 可见标记" :
      !visible.some(marker => marker.id === target.id) ? "当前位于视野之外" : "";
    const facts = targetFacts(target, instant, location);
    targetSite.textContent = `${location.name} · ${date.value} ${time.value}`;
    targetData.textContent = `${facts.constellation} · 视星等 ${facts.magnitude?.toFixed(2) ?? "暂无数据"}`;
    const { altitude, azimuth } = position;
    const bearing = Number(azimuth.toFixed(1)) % 360;
    targetDirection.textContent = `高度 ${altitude.toFixed(1)}° · 方位 ${bearing.toFixed(1)}° ${compassDirection(bearing)}`;
    const description = describeTarget(target);
    starName.textContent = target.name;
    starAliases.textContent = description.aliases;
    starGroup.textContent = description.group;
  }
}

for (const layer of ["constellationLines", "backgroundStars"] as const) {
  const inputs = document.querySelectorAll<HTMLInputElement>(`input[name="${layer}"]`);
  for (const input of inputs) {
    input.checked = layers[layer];
    input.addEventListener("change", () => {
      layers[layer] = input.checked;
      for (const control of inputs) control.checked = input.checked;
      render();
    });
  }
}

date.addEventListener("input", render);
time.addEventListener("input", render);
window.addEventListener("resize", render);
new ResizeObserver(() => { if (!expanded.hidden) render(); }).observe(expandedStage);

function setExpandedTools(open: boolean) {
  if (open === !expandedOptions.hidden) return;
  const returnFocus = !open && expandedOptions.contains(document.activeElement);
  expandedOptions.hidden = !open;
  toolsToggle.setAttribute("aria-expanded", String(open));
  if (returnFocus) toolsToggle.focus({ preventScroll: true });
}

toolsToggle.addEventListener("click", () => setExpandedTools(true));
expandedTools.addEventListener("pointerenter", event => {
  if (event.pointerType === "mouse") setExpandedTools(true);
});
expandedTools.addEventListener("pointerleave", event => {
  const focused = document.activeElement;
  if (event.pointerType !== "mouse") return;
  // A native date or time picker can take the pointer outside the document.
  const nativePicker = focused instanceof HTMLInputElement && (focused.type === "date" || focused.type === "time");
  if (event.relatedTarget === null && nativePicker && expandedOptions.contains(focused)) return;
  setExpandedTools(false);
});
expandedTools.addEventListener("focusout", event => {
  const next = event.relatedTarget;
  if (next instanceof Node && !expandedTools.contains(next)) setExpandedTools(false);
});
expanded.addEventListener("pointerdown", event => {
  if (event.target instanceof Node && !expandedTools.contains(event.target)) setExpandedTools(false);
});

trackTarget.addEventListener("click", () => {
  tracking = !tracking;
  focusKey = "";
  if (expanded.hidden) expand.click();
  else render();
});

centerTarget.addEventListener("click", () => {
  focusKey = observationKey();
  if (expanded.hidden) expand.click();
  else render();
  expandedCanvas.focus({ preventScroll: true });
});

expand.addEventListener("click", () => {
  expanded.hidden = false;
  page.inert = true;
  document.body.classList.add("showing-expanded-sky");
  expandedStage.append(picker, detail);
  setExpandedTools(false);
  toolsToggle.focus({ preventScroll: true });
  render();

  if (document.fullscreenEnabled && !fullscreenRequest) {
    fullscreenRequest = true;
    void expanded.requestFullscreen({ navigationUI: "hide" }).then(() => {
      if (expanded.hidden && document.fullscreenElement === expanded) {
        void document.exitFullscreen().catch(() => {});
      }
    }).catch(() => {
      // The viewport-sized view remains available when native fullscreen is denied.
    }).finally(() => { fullscreenRequest = false; });
  }
});

function closeExpanded() {
  if (expanded.hidden) return;
  expanded.hidden = true;
  tracking = false;
  focusKey = "";
  viewport.reset();
  setExpandedTools(false);
  page.inert = false;
  document.body.classList.remove("showing-expanded-sky");
  help.before(picker);
  controls.append(detail);
  nativeFullscreen = false;
  if (document.fullscreenElement === expanded) void document.exitFullscreen().catch(() => {});
  render();
  expand.focus({ preventScroll: true });
}

close.addEventListener("click", closeExpanded);
document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement === expanded) nativeFullscreen = true;
  else if (nativeFullscreen) closeExpanded();
});
document.addEventListener("keydown", event => {
  if (event.isComposing || event.key !== "Escape" || expanded.hidden) return;
  event.preventDefault();
  event.stopPropagation();
  closeExpanded();
});

function changeLocation(site: typeof location) {
  location = site;
  locationName.textContent = site.name;
  selectTarget();
  render();
}

function chooseCity(city: City) {
  locationRequest++;
  locate.disabled = false;
  locationStatus.textContent = "";
  timeZoneControl.hidden = true;
  citySearch.value = city.name;
  cityResults.hidden = true;
  changeLocation(city);
  citySearch.focus();
}

citySearch.addEventListener("input", () => {
  matches = searchCities(citySearch.value);
  const items = matches.map(city => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = describeCity(city);
    button.addEventListener("click", () => chooseCity(city));
    item.append(button);
    return item;
  });
  cityResults.replaceChildren(...items);
  cityResults.hidden = !matches.length;
  locationStatus.textContent = !matches.length && citySearch.value.trim() ? "未找到匹配的城市。" : "";
});

citySearch.addEventListener("keydown", event => {
  if (event.key === "Enter" && matches.length && !cityResults.hidden) chooseCity(matches[0]);
  if (event.key === "Escape") cityResults.hidden = true;
  if (event.key === "ArrowDown" && !cityResults.hidden) cityResults.querySelector("button")?.focus();
});

document.addEventListener("pointerdown", event => {
  if (event.target instanceof Node && event.target !== citySearch && !cityResults.contains(event.target)) {
    cityResults.hidden = true;
  }
});

locate.addEventListener("click", () => {
  if (!navigator.geolocation) {
    locationStatus.textContent = "浏览器定位不可用，可搜索城市。";
    return;
  }
  const request = ++locationRequest;
  locate.disabled = true;
  locationStatus.textContent = "正在获取位置…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (request !== locationRequest) return;
      locate.disabled = false;
      const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const options = [...new Set([deviceZone, "UTC", ...Intl.supportedValuesOf("timeZone")])];
      timeZone.replaceChildren(...options.map(zone => new Option(zone, zone)));
      timeZone.value = deviceZone;
      timeZoneControl.hidden = false;
      citySearch.value = "";
      const { latitude, longitude } = coords;
      locationStatus.textContent = `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°。请核对观测地时区。`;
      changeLocation({ name: "当前位置", latitude, longitude, timeZone: deviceZone });
    },
    () => {
      if (request !== locationRequest) return;
      locate.disabled = false;
      locationStatus.textContent = "无法获取位置，可搜索城市。";
    },
    { timeout: 10_000, maximumAge: 60_000 },
  );
});

timeZone.addEventListener("change", () => changeLocation({ ...location, timeZone: timeZone.value }));

let drag: { pointer: number; date: string; angle: number; rotation: number } | undefined;
canvas.addEventListener("pointerdown", event => {
  if (event.button !== 0 || !date.validity.valid || drag) return;
  const { angle, radius } = pointerOnDisc(canvas, event);
  if (radius < dateRing.inner || radius > dateRing.outer) return;
  drag = { pointer: event.pointerId, date: date.value, angle, rotation: 0 };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
  const { x, y, angle, radius } = pointerOnDisc(canvas, event);
  const onRing = radius >= dateRing.inner && radius <= dateRing.outer;
  canvas.style.cursor = onRing ? "grab" : nearestTarget(visible, x, y) === undefined ? "" : "pointer";
  if (!drag || drag.pointer !== event.pointerId) return;
  const difference = angle - drag.angle;
  drag.rotation += Math.atan2(Math.sin(difference), Math.cos(difference));
  drag.angle = angle;
  const direction = location.latitude < 0 ? 1 : -1;
  const delta = Math.round(direction * drag.rotation * dayOfYear(drag.date).days / (2 * Math.PI));
  const next = shiftDate(drag.date, delta);
  if (next === date.value || next < date.min || next > date.max) return;
  date.value = next;
  render();
});

canvas.addEventListener("lostpointercapture", () => { drag = undefined; });
canvas.addEventListener("click", event => {
  const { x, y, radius } = pointerOnDisc(canvas, event);
  if (radius >= dateRing.inner) return;
  selectTarget(nearestTarget(visible, x, y));
  render();
});

function selectByKeyboard(event: KeyboardEvent) {
  if (!["ArrowLeft", "ArrowRight", "Escape"].includes(event.key)) return;
  event.preventDefault();
  if (event.key === "Escape") selectTarget();
  else if (keyboard.length) {
    const current = selection ? keyboard.indexOf(selection) : -1;
    const next = current < 0 ? 0 : current + (event.key === "ArrowRight" ? 1 : -1);
    selectTarget(keyboard[(next + keyboard.length) % keyboard.length]);
  }
  render();
}

canvas.addEventListener("keydown", selectByKeyboard);
expandedCanvas.addEventListener("keydown", selectByKeyboard);

document.querySelector("#clear-target")!.addEventListener("click", () => {
  selectTarget();
  render();
  (expanded.hidden ? canvas : expandedCanvas).focus({ preventScroll: true });
});
render();
