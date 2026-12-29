import { offerVisit } from "./chart-visit";
import { bindExport } from "./export";
import { parseSnapshot, restoreLayers, settingsOf, type Snapshot } from "./snapshot";
import { bindFavorites, type Site, readSite } from "./favorites";
import { bindDeepBrowser } from "./deep-browser";
import { bindAtlas } from "./atlas";
import { createLayers, bindLayers, showRegion } from "./sky-layers";
import { createTrajectory } from "./trajectory";
import { setupPlayback } from "./playback";
import { localDay, dailyRows, targetTimes } from "./events";
import { compassDirection, targetFacts, targetPosition } from "./target-position";
import { bindPicker } from "./picker";
import { searchSky, skyTitle, type Figure } from "./constellation-search";
import { chartFigure } from "./chart-figure";
import { memberships, stars, describeTarget, nearestTarget, targetById, type Marker } from "./targets";
import "./style.css";
import sky from "./data/sky.json";
import { createSkyFrame } from "./sky";
import { drawPlanisphere, dateRing, pointerOnDisc } from "./planisphere";
import { dateAt, dayOfYear, defaultObservationTime, shiftDate } from "./observation";
import { describeCity, searchCities } from "./cities";
import type { City } from "./cities";
import { lunarPhase, drawMoon } from "./moon";
import { solarPositions } from "./planets";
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
const trajectory = createTrajectory();
const trailButton = document.querySelector<HTMLButtonElement>("#toggle-trail")!;
const trailLegend = document.querySelector<HTMLElement>("#trail-legend")!;
let showTrail = false;
trailButton.addEventListener("click", () => {
  showTrail = !showTrail;
  trailButton.setAttribute("aria-pressed", String(showTrail));
  render();
});
const trackTarget = document.querySelector<HTMLButtonElement>("#track-target")!;
const centerTarget = document.querySelector<HTMLButtonElement>("#center-target")!;
const phasePanel = document.querySelector<HTMLElement>("#moon-phase")!;
const phaseIcon = document.querySelector<HTMLCanvasElement>("#moon-icon")!;
const phaseText = document.querySelector("#moon-text")!;
const targetSite = document.querySelector("#target-site")!;
const targetData = document.querySelector("#target-facts")!;
const toolsDialog = document.querySelector<HTMLDialogElement>("#tools-dialog")!;
const toolsButton = document.querySelector<HTMLButtonElement>("#tools-button")!;
const deepDialog = document.querySelector<HTMLDialogElement>("#deep-dialog")!;
const deepButton = document.querySelector<HTMLButtonElement>("#deep-button")!;
const atlas = document.querySelector<HTMLDialogElement>("#atlas")!;
const browse = document.querySelector<HTMLButtonElement>("#browse")!;
const eventDialog = document.querySelector<HTMLDialogElement>("#events")!;
const eventButtons = document.querySelectorAll<HTMLButtonElement>(".show-events");
const targetSchedule = document.querySelector("#target-times")!;
let scheduleKey = "";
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
const cityPicker = citySearch.parentElement!;
const catalog = {
  stars,
  constellations: sky.constellations,
  lineStars: new Set(sky.constellations.flatMap(({ paths }) => paths.flat())),
  names: new Map(sky.details.map(star => [star.hip, star.name])),
};
const layers = createLayers();
const cultureControls = document.querySelector<HTMLElement>(".culture-controls")!;
const skyHeading = document.querySelector(".sky-heading")!;
const playbackControls = document.querySelector(".playback-controls")!;
let visible: Marker[] = [];
let keyboard: string[] = [];
let expandedCenter = { x: 0, y: 0 };
let selection: string | undefined;
let figure: Figure | undefined;
// Repeat one-shot centering during fullscreen resize, but not after the observation changes.
let focusKey = "";
let tracking = false;

function selectTarget(id?: string) {
  selection = id;
  figure = undefined;
  tracking = false;
  focusKey = "";
}

function observationKey() {
  return [selection ?? figure?.name, date.value, time.value, location.latitude, location.longitude, location.timeZone].join("/");
}
let nativeFullscreen = false;
let fullscreenRequest = false;
const entrances = document.querySelectorAll<HTMLAnchorElement>(".open-panorama");
const playback = setupPlayback(date, time, () => location.timeZone, render);
const updateNightTimeline = setupNightTimeline(date, time, render, todayAtLocation, playback.manual);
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
function chooseTarget(id: string) {
  if (layers.region && layers.mode !== "modern") {
    const links = memberships.get(id) ?? [];
    if (!links.some(group => group.region === layers.region)) showRegion(layers);
    else if (layers.focus && !links.includes(layers.focus)) showRegion(layers, layers.region);
    syncLayers();
  }
  selectTarget(id);
  finishSearch();
}

function finishSearch() {
  focusKey = expanded.hidden ? "" : observationKey();
  targetSearch.value = "";
  render();
  (expanded.hidden ? canvas : expandedCanvas).focus({ preventScroll: true });
}
bindPicker(targetSearch, document.querySelector("#target-results")!, searchSky, skyTitle, match => {
  if (!("paths" in match)) return chooseTarget(match.id);
  selectTarget();
  figure = match;
  finishSearch();
}, "未找到匹配的天体、星座、星官或星群。");
targetSearch.addEventListener("focus", () => {
  if (targetSearch.value.trim()) targetSearch.dispatchEvent(new Event("input"));
});
const openDeep = bindDeepBrowser(deepDialog, layers, render, chooseTarget);
deepButton.addEventListener("click", () => {
  playback.pause();
  const instant = playback.sync();
  if (!instant) return;
  (expanded.hidden ? document.body : expanded).append(deepDialog);
  openDeep(createSkyFrame(instant, location), [location.name, date.value, time.value].join(" · "));
});

date.value = todayAtLocation();
time.value = defaultObservationTime;

function todayAtLocation() {
  return dateAt(new Date(), location.timeZone);
}

let frameCache: { key: string; value: ReturnType<typeof createSkyFrame> } | undefined;
function render() {
  const horizonOnly = !expanded.hidden;
  const activeCanvas = horizonOnly ? expandedCanvas : canvas;
  const activeStatus = horizonOnly ? expandedStatus : status;
  if (horizonOnly) {
    expandedLocation.textContent = location.name;
    updateNightTimeline();
  }
  const instant = playback.sync();
  deepButton.disabled = browse.disabled = !instant;
  for (const link of entrances) link.setAttribute("aria-disabled",String(!instant));
  for (const button of eventButtons) button.disabled = !instant;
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
  const frameKey = [instant.getTime(), location.latitude, location.longitude].join("/");
  if (frameCache?.key !== frameKey) frameCache = { key: frameKey, value: createSkyFrame(instant, location) };
  const frame = frameCache.value;
  const bodies = solarPositions(instant, location);
  const phase = lunarPhase(instant);
  const target = selection ? targetById.get(selection) : undefined;
  const position = target && targetPosition(target, frame, bodies);
  const group = figure && chartFigure(figure, frame);
  if (focusKey !== observationKey()) focusKey = "";
  if (horizonOnly && (tracking || focusKey) && position && position.altitude >= 0) {
    viewport.centerOn(position.point, frame.latitude);
  } else if (horizonOnly && focusKey && group?.points.length) {
    viewport.framePoints(group.points, frame.latitude);
  }
  const trail = target && showTrail ? trajectory(target, instant, location) : undefined;
  trailLegend.hidden = !trail;
  if (trail) {
    trailLegend.textContent = trail.past.some(Boolean) || trail.future.some(Boolean)
      ? "虚线为过去 6 小时，实线为未来 6 小时"
      : "前后 6 小时均在地平线下";
  }
  const drawing = drawPlanisphere(activeCanvas, frame, { ...catalog, bodies, phase }, date.value, time.value, {
    selection, figure, horizonOnly, layers, trail, view: horizonOnly ? viewport.current() : undefined,
  });
  visible = drawing.visible;
  if (horizonOnly) expandedCenter = drawing.center;
  keyboard = drawing.keyboard;
  detail.hidden = !target && !figure;
  detail.classList.toggle("figure-detail", !!figure);
  trailButton.hidden = trackTarget.hidden = !!figure;
  if (figure && group) {
    phasePanel.hidden = true;
    starName.textContent = figure.name;
    starAliases.textContent = figure.description;
    starGroup.textContent = (figure.type === "星座" ? "现代星座" : figure.type) + " · 临时高亮";
    targetSite.textContent = `${location.name} · ${date.value} ${time.value}`;
    targetData.textContent = `地平线上方的${figure.type === "星座" ? "连线星" : "成员星"} ${group.points.length} / ${group.total}`;
    targetDirection.textContent = targetSchedule.textContent = "";
    scheduleKey = "";
    visibilityStatus.textContent = group.status;
    centerTarget.hidden = false;
    centerTarget.disabled = !group.points.length;
    centerTarget.textContent = horizonOnly ? "重新定位" : "全屏定位";
  } else if (target && position) {
    phasePanel.hidden = target.kind !== "moon";
    if (!phasePanel.hidden) {
      phaseText.textContent = `${phase.name} · 照明 ${(phase.fraction * 100).toFixed(1)}%`;
      const context = phaseIcon.getContext("2d")!;
      context.clearRect(0, 0, 64, 64);
      drawMoon(context, 32, 32, 30, phase);
    }
    const below = position.altitude < 0;
    trackTarget.textContent = tracking ? "停止追踪" : "持续追踪";
    trackTarget.setAttribute("aria-pressed", String(tracking));
    centerTarget.hidden = tracking;
    centerTarget.disabled = below;
    centerTarget.textContent = horizonOnly ? "重新定位" : "全屏定位";
    visibilityStatus.textContent = below ? (tracking ? "地平线以下，升起后恢复追踪" : "当前位于地平线以下") :
      tracking ? "正在追踪 · 拖动星图可停止" :
      !visible.some(marker => marker.id === target.id) ? "当前位于视野之外" : "";
    const facts = targetFacts(target, instant, location);
    targetSite.textContent = `${location.name} · ${date.value} ${time.value}`;
    targetData.textContent = `${facts.constellation} · 视星等 ${facts.magnitude?.toFixed(2) ?? "暂无数据"}`;
    const { altitude, azimuth } = position;
    const bearing = Number(azimuth.toFixed(1)) % 360;
    targetDirection.textContent = `高度 ${altitude.toFixed(1)}° · 方位 ${bearing.toFixed(1)}° ${compassDirection(bearing)}`;
    const key = [target.id, date.value, location.latitude, location.longitude, location.timeZone].join("/");
    if (key !== scheduleKey) {
      const times = targetTimes(localDay(date.value, location), target);
      targetSchedule.textContent = `升 ${times.rise} · 中天 ${times.transit} · 落 ${times.set}`;
      scheduleKey = key;
    }
    const description = describeTarget(target);
    starName.textContent = target.name;
    starAliases.textContent = target.kind === "star" && !target.name.startsWith("HIP ")
      ? [description.aliases, `HIP ${target.hip}`].filter(Boolean).join(" · ") : description.aliases === target.name ? "" : description.aliases;
    starGroup.textContent = description.group;
  }
}

const nightButtons = document.querySelectorAll<HTMLButtonElement>(".night-mode");
for (const button of nightButtons) {
  button.addEventListener("click", () => {
    const night = document.documentElement.classList.toggle("red-light");
    for (const toggle of nightButtons) {
      toggle.setAttribute("aria-pressed", String(night));
      toggle.textContent = night ? "关闭红光" : "夜间红光";
    }
  });
}

const refreshFavorites = bindFavorites(toolsDialog, applySite, chooseTarget);
toolsButton.addEventListener("click", () => {
  refreshFavorites(location, selection);
  playback.pause();
  (expanded.hidden ? document.body : expanded).append(toolsDialog);
  toolsDialog.showModal();
});

const syncLayers = bindLayers(layers, render);
const openAtlas = bindAtlas(atlas, (region, group, id) => {
  atlas.close();
  if (layers.mode === "modern") layers.mode = "compare";
  showRegion(layers, region, group);
  syncLayers();
  selectTarget(id);
  if (id && !expanded.hidden) focusKey = observationKey();
  else if (!expanded.hidden) viewport.reset();
  render();
  (expanded.hidden ? canvas : expandedCanvas).focus({ preventScroll: true });
});
browse.addEventListener("click", () => {
  playback.pause();
  const instant = playback.sync();
  if (!instant) return;
  (expanded.hidden ? document.body : expanded).append(atlas);
  openAtlas(createSkyFrame(instant, location), [location.name, date.value, time.value].join(" · "), layers.region, layers.focus);
});

date.addEventListener("input", render);
time.addEventListener("input", render);
window.addEventListener("resize", render);
new ResizeObserver(() => { if (!expanded.hidden) render(); }).observe(expandedStage);

for (const button of eventButtons) {
  button.addEventListener("click", () => {
    playback.pause();
    const rows = dailyRows(localDay(date.value, location));
    eventDialog.querySelector("#events-date")!.textContent = `${location.name} · ${date.value} · ${location.timeZone}`;
    eventDialog.querySelector("#events-rows")!.replaceChildren(...rows.map(values => {
      const row = document.createElement("tr");
      for (const value of values) row.insertCell().textContent = value;
      return row;
    }));
    (expanded.hidden ? document.body : expanded).append(eventDialog);
    eventDialog.showModal();
  });
}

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

expand.addEventListener("click", () => enterExpanded(true));
function enterExpanded(native: boolean) {
  expanded.hidden = false;
  page.inert = true;
  document.body.classList.add("showing-expanded-sky");
  playbackControls.prepend(cultureControls);
  expandedStage.append(picker, detail);
  expandedLocation.after(cityPicker);
  setExpandedTools(false);
  toolsToggle.focus({ preventScroll: true });
  render();

  if (native && document.fullscreenEnabled && !fullscreenRequest) {
    fullscreenRequest = true;
    void expanded.requestFullscreen({ navigationUI: "hide" }).then(() => {
      if (expanded.hidden && document.fullscreenElement === expanded) {
        void document.exitFullscreen().catch(() => {});
      }
    }).catch(() => {
      // The viewport-sized view remains available when native fullscreen is denied.
    }).finally(() => { fullscreenRequest = false; });
  }
}

function closeExpanded() {
  if (expanded.hidden) return;
  playback.pause();
  eventDialog.close();
  atlas.close();
  deepDialog.close();
  toolsDialog.close();
  expanded.hidden = true;
  tracking = false;
  focusKey = "";
  viewport.reset();
  setExpandedTools(false);
  page.inert = false;
  document.body.classList.remove("showing-expanded-sky");
  locate.parentElement!.before(cityPicker);
  skyHeading.append(cultureControls);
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
  if (toolsDialog.open || deepDialog.open || atlas.open || eventDialog.open || event.isComposing || event.key !== "Escape" || expanded.hidden) return;
  event.preventDefault();
  event.stopPropagation();
  closeExpanded();
});

function changeLocation(site: typeof location, keepView = false) {
  playback.manual();
  location = site;
  locationName.textContent = site.name;
  focusKey = "";
  if (!expanded.hidden && !tracking && !keepView) viewport.reset();
  render();
}

function applySite(city: Site, keepView = false) {
  locationRequest++;
  locate.disabled = false;
  locationStatus.textContent = "";
  timeZoneControl.hidden = true;
  citySearch.value = city.name;
  changeLocation(city,keepView);
}

function chooseCity(city: City) {
  applySite(city);
  citySearch.focus();
}

bindPicker(citySearch, cityResults, searchCities, describeCity, chooseCity, "未找到匹配的城市。");

document.querySelector("#reset-view")!.addEventListener("click", () => {
  tracking = false;
  focusKey = "";
  viewport.reset();
  render();
  expandedCanvas.focus({ preventScroll: true });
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
  playback.manual();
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

function capture() {
  const instant = playback.sync();
  if (!instant) return;
  const { zoom, offset } = viewport.current();
  const data: Snapshot = {
    version: 1, site: readSite(location)!, date: date.value, time: time.value, instant: instant.toISOString(),
    target: selection, settings: settingsOf(layers), trail: showTrail,
    night: document.documentElement.classList.contains("red-light"),
    view: expanded.hidden ? undefined : { zoom, x: offset.x / expandedCanvas.clientWidth, y: offset.y / expandedCanvas.clientHeight },
  };
  return { data, canvas: expanded.hidden ? canvas : expandedCanvas };
}

function restore(shot: Snapshot) {
  if (!shot.view && !expanded.hidden) closeExpanded();
  selectTarget(shot.target);
  Object.assign(layers, restoreLayers(shot.settings));
  syncLayers();
  showTrail = shot.trail;
  trailButton.setAttribute("aria-pressed", String(showTrail));
  if (document.documentElement.classList.contains("red-light") !== shot.night) nightButtons[0].click();
  date.value = shot.date;
  time.value = shot.time;
  applySite(shot.site);
  playback.restore(new Date(shot.instant));
  if (shot.view) {
    if (expanded.hidden) enterExpanded(false);
    viewport.restore(shot.view);
  }
  render();
}

if (import.meta.env.MODE !== "chart-only") for (const link of entrances) {
  link.onclick = event => {
    const instant = playback.sync();
    if (!instant) { event.preventDefault(); return; }
    playback.pause();
    if (document.fullscreenElement === expanded) {
      // Let the browser leave native fullscreen without closing the expanded chart.
      nativeFullscreen = false;
      void document.exitFullscreen().catch(()=>{ nativeFullscreen = document.fullscreenElement === expanded; });
    }
    const visit = !("BroadcastChannel" in window) ? "#standalone" : offerVisit({site:location,date:date.value,time:time.value,utc:instant.toISOString(),target:selection}, next=>{
      selectTarget(next.target);
      date.value = next.date;
      time.value = next.time;
      applySite(next.site,true);
      playback.restore(new Date(next.utc));
      render();
    }, figure?.name);
    link.hash = visit;
    setTimeout(()=>{ link.hash = ""; },0);
  };
}

bindExport(toolsDialog, capture, restore);
function readLink() {
  const hash = window.location.hash;
  if (!hash.startsWith("#sky=")) return;
  let shot: Snapshot | undefined;
  try { shot = parseSnapshot(decodeURIComponent(hash.slice(5))); } catch { /* malformed escape */ }
  if (shot) restore(shot);
  else locationStatus.textContent = "观测链接无效，已保留当前星图。";
}
window.addEventListener("hashchange", readLink);
render();
readLink();
