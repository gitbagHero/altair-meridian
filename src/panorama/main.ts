import { bindPanels, bindTools } from "./tools";
import { illustrationLayer } from "./artwork";
import { equipment } from "./equipment";
import { previewNight } from "./night";
import { glowPanel } from "./glow";
import { localScene } from "./local-scene";
import { splitView } from "./split";
import { connectChart } from "./return";
import { lessonPanel } from "./lesson-panel";
import { discMap } from "./disc-map";
import { practice } from "./practice";
import { transmission, simulate, recognition, threshold } from "./visibility";
import { conditions } from "./conditions";
import { loadGalaxy, type Galaxy } from "./galaxy";
import { skyModel, inView, type Model, type Light, type Mark } from "./sky-model";
import { starField } from "./star-field";
import { paintDiscs } from "./discs";
import { drawConstellationLines, drawConstellationNames } from "./constellations";
import { labels, panelClearance } from "./labels";
import { bindCamera, perspective, type Projection } from "./camera";
import { blocked, paintTerrain, sightLine } from "./terrain";
import { fitCanvas, paintHorizon, paintCompass } from "./scene";
import { describeTarget, targetById, type Target } from "../targets";
import { figureFrame, searchSky, skyTitle, type Figure } from "./figure-search";
import { panoramaClock } from "./clock";
import { daylight, type SkyLight } from "./daylight";
import { highlight, hit, locate } from "./selection";
import { compassDirection, targetFacts } from "../target-position";
import "./style.css";
import { describeCity, searchCities } from "../cities";
import { panoramaPicker } from "./pickers";
import { dateAt } from "../observation";
import { beijing, fromLink, observe } from "./observer";

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>("#" + id)!;
const date = get<HTMLInputElement>("date");
const time = get<HTMLInputElement>("time");
const city = get<HTMLInputElement>("city");
const notice = get("notice");
const link = fromLink(window.location.hash);
let site = link?.observation.site ?? beijing;
date.value = link?.observation.date ?? dateAt(new Date(), site.timeZone);
time.value = link?.observation.time ?? "21:00";
const playback = panoramaClock(date, time, () => site.timeZone, render);
if (link) playback.restore(new Date(link.observation.utc));

function showNotice(text: string) {
  notice.hidden = !text;
  notice.textContent = text;
}

const canvas = get<HTMLCanvasElement>("sky");
const landscape = get<HTMLSelectElement>("landscape");
const scenes = localScene(landscape,schedule,playback.pause,()=>site,chooseSite);
const ground = scenes.current;
const atmosphere = get<HTMLInputElement>("atmosphere");
const twilight = get<HTMLInputElement>("twilight");
const environment = get<HTMLDetailsElement>("environment");
document.addEventListener("pointerdown", event => {
  if (!environment.contains(event.target as Node)) environment.open = false;
});
const moonlight = get<HTMLInputElement>("moonlight");
const galaxy = get<HTMLInputElement>("galaxy");
let map: Galaxy | undefined;
let sky: SkyLight | undefined;
loadGalaxy().then(texture => {
  map = texture;
  illuminate();
}, () => {
  galaxy.disabled = true;
  galaxy.checked = false;
  get("texture-error").hidden = false;
});
function illuminate() {
  sky = model && daylight(model, { atmosphere: atmosphere.checked, twilight: twilight.checked,
    moonlight: moonlight.checked, galaxy: galaxy.checked ? map : undefined });
  const demo = !sky?.atmosphere || !sky?.twilight || !sky?.moonlight;
  const comparing = quality.compare();
  get<HTMLButtonElement>("calibrate").disabled = demo || comparing;
  get<HTMLButtonElement>("quick-dark").disabled = get<HTMLButtonElement>("darker").disabled = !sky || (!sky.atmosphere && !comparing);
  if (sky) {
    const ratio = quality.baseline().ratio;
    const manual = quality.active();
    sky = comparing ? simulate(sky,site,manual ? .05 : Math.min(.05,ratio ?? .05))
      : simulate(sky,site,ratio,manual,quality.assumed());
    const offset = quality.calibrated();
    if (offset !== undefined && !demo && !(comparing && manual)) {
      sky.bias += offset;
      sky.known = true;
    }
    const unknown=!sky.known;
    directional.update(sky,site,model!.instant,demo || comparing);
    quality.setDirectional(!!sky.glow,!!sky.glow && unknown);
    const limit = threshold(sky,[0,0,1]);
    get("limit").textContent = demo ? "演示画面 · 部分自然光效已关闭" : !sky.known ? "条件未知 · 以假设暗夜演示" :
      limit < -1.5 ? "日间天光过亮" : "估计天顶极限约 " + limit.toFixed(1) + " 等" + (limit > 6.5 ? " · 暗星表至约 6.5 等" : "");
  } else { quality.setDirectional(false,false); directional.invalid(); get("limit").textContent = ""; }
  moonlight.disabled = !atmosphere.checked;
  get("credit").hidden = !sky?.milkyWay;
  get("phase").textContent = sky?.phase ?? "时刻无效";
  get("sun-height").textContent = model ? "太阳高度 " + model.sun.altitude.toFixed(1) + "°" : "";
  schedule();
}
atmosphere.onchange = twilight.onchange = galaxy.onchange = moonlight.onchange = illuminate;
const grid = get("grid");
const names = get("names");
const constellationLines = get("constellation-lines");
const constellationNames = get("constellation-names");
const lineLayer = get<HTMLCanvasElement>("figure-lines");
const constellationArt = get("constellation-art");
const paintIllustrations = illustrationLayer(get("artwork"),get("art-error"));
const field = get<HTMLCanvasElement>("lights");
const overlay = get<HTMLCanvasElement>("overlay");
const measurePanels = panelClearance(overlay,schedule);
const paintStars = starField(field, schedule);
let model: Model | undefined;
const search = get<HTMLInputElement>("search");
const center = get<HTMLButtonElement>("center");
const track = get<HTMLButtonElement>("track");
let selected: Target | undefined;
let focus: {
  group: Figure;
  origin: { view: ReturnType<typeof camera.current>; selected?: Target; tracking: boolean };
  auto: boolean;
  last?: {model?: Model; scene: ReturnType<typeof ground>; width: number; height: number};
} | undefined;
const figureHighlight = get<HTMLButtonElement>("figure-highlight");
let light: Light | undefined;
let tracking = false;
let frame: { p: Projection; marks: Mark[]; sky: SkyLight; scene: ReturnType<typeof ground> } | undefined;
let background: { p: Projection; sky?: SkyLight; ratio: number; grid: boolean; vivid: boolean } | undefined;
canvas.addEventListener("contextrestored", () => { background = undefined; schedule(); });
// Only the photographic backdrop gets a smaller raster during direct motion.
// Always repaint the current scene when motion ends, even if the last input
// arrived between frames. A scene change must not retain a previous photo.
let photoTimer: number | undefined;
function movingPhoto() {
  if (typeof ground() !== "object") return;
  clearTimeout(photoTimer);
  photoTimer = window.setTimeout(()=>{
    photoTimer = undefined;
    schedule();
  },140);
}
landscape.addEventListener("change",()=>{
  clearTimeout(photoTimer);
  photoTimer = undefined;
});
const camera = bindCamera(canvas, action => {
  if (focus) focus.auto = false;
  movingPhoto();
  if (action === "pan") { kit.stop(); follow(false); }
  schedule();
}, (x, y) => {
  if (!frame) return;
  const picked = blocked(ground(), sightLine(frame.p, x, y)) ? undefined : hit(frame.marks,frame.p,x,y);
  if (focus && !picked) return leaveFigure();
  if (!model || !lessons.run.answer(picked,model.lights)) select(picked);
});

function steer(aim:Parameters<typeof camera.aim>[0]) {
  if (focus) focus.auto = false;
  movingPhoto();
  kit.stop();
  follow(false);
  camera.aim(aim);
  schedule();
}
const paintSplit = splitView(schedule,steer,target=>select(target,true));
const paintMap = discMap(schedule,steer,star => {
  if (lessons.run.active()) {
    camera.aim(star);
    schedule();
  } else select(star.target,true);
});
const quality = conditions(camera.current, illuminate, playback.pause, chooseSite);

const directional = glowPanel(illuminate,steer);
const lessons = lessonPanel(playback.pause,schedule,(aim,fov)=>{
  select();
  camera.aim(aim,fov);
  schedule();
});
get("calibrate").onclick = () => {
  if (!model || !sky) return;
  playback.pause();
  const start = model;
  const offset = quality.calibrated() ?? 0;
  practice(model,ground(),sky,site.name + " · " + date.value + " " + time.value, (change,label) => {
    if (model === start) quality.setOffset(offset+change,label);
  });
};

const kit = equipment(() => model && sky ? {
  visit:{site,date:date.value,time:time.value,utc:model.instant.toISOString(),target:selected?.id},
  model,sky,light,scene:ground(),view:camera.current(),
} : undefined, playback.pause, schedule, (aim,fov)=>{
  follow(false);
  camera.aim(aim,fov);
  schedule();
}, ({visit,view})=>{
  scenes.update(visit.site);
  site = visit.site;
  city.value = "";
  playback.restore(new Date(visit.utc));
  follow(false);
  render();
  select(visit.target ? targetById.get(visit.target) : undefined);
  camera.aim(view,view.fov);
});
landscape.addEventListener("change",kit.stop);
get("quality").addEventListener("click",kit.stop);
const stylePicker = get<HTMLFieldSetElement>("render-style");
const restoreStyle = get<HTMLButtonElement>("restore-style");
const natural = stylePicker.querySelector<HTMLInputElement>('[value="natural"]')!;
const starry = stylePicker.querySelector<HTMLInputElement>('[value="vivid"]')!;
function updateStyle() {
  const label = starry.checked ? "星河模拟" : "星辉模拟";
  restoreStyle.textContent = label + " ×";
  restoreStyle.setAttribute("aria-label",label + "，恢复自然画质");
  schedule();
}
stylePicker.onchange = updateStyle;
restoreStyle.onclick = ()=>{
  natural.checked = true;
  canvas.focus({preventScroll:true});
  schedule();
};
environment.addEventListener("change",event=>{
  if (!stylePicker.contains(event.target as Node)) kit.stop();
});

get("preview-night").onclick=()=>{
  if (!model) return;
  playback.pause();
  const wasTracking=tracking;
  follow(false);
  const ok=previewNight(site,model.instant,selected ?? model.moon.target,ground(),instant=>{
    playback.restore(instant);
    render();
    return sky?.phase ?? "";
  },keep=>{ if (!keep && wasTracking) follow(true); });
  if (!ok) {
    follow(wasTracking);
    showNotice("此地缺少对应的当地时刻，请调整日期后再试。");
  }
};

function follow(on: boolean) {
  if (!on && !tracking) return;
  tracking = on;
  track.setAttribute("aria-pressed", String(on));
  track.textContent = on ? "停止追踪" : "追踪";
  if (on) aim();
}

function aim() {
  kit.stop();
  if (light && light.altitude >= 0) camera.aim(light);
  schedule();
}

function updateDetails() {
  light = model && selected && locate(model, selected);
  get("details").hidden = !selected;
  center.disabled = !light || light.altitude < 0;
  track.disabled = !light;
  if (!light || !model) {
    get("facts").textContent = get("position").textContent = "";
    return;
  }
  const { constellation, magnitude } = targetFacts(light.target, model.instant, site);
  const { azimuth, altitude } = light;
  get("facts").textContent = [constellation, magnitude === undefined ? "" : magnitude.toFixed(2) + " 等",
    "category" in light.target ? "仅标目录位置" : ""].filter(Boolean).join(" · ");
  get("position").textContent = `${compassDirection(azimuth)} ${(Number(azimuth.toFixed(1)) % 360).toFixed(1)}° · 高度 ${altitude.toFixed(1)}°`;
  if (tracking) aim();
}

function select(target?: Target, centerOnTarget = false) {
  follow(false);
  kit.stop();
  focus = undefined;
  get("figure-card").hidden = true;
  selected = target;
  get("target-name").textContent = target?.name ?? "";
  get("aliases").textContent = target ? describeTarget(target).aliases : "";
  updateDetails();
  if (centerOnTarget) aim();
  schedule();
}

function frameFigure(force = false) {
  if (!focus) return;
  const width = canvas.clientWidth, height = canvas.clientHeight, scene = ground();
  if (!width || !height) return;
  const last = focus.last;
  if (!force && last && last.model===model && last.scene===scene && last.width===width && last.height===height) return;
  focus.last = {model,scene,width,height};
  const result = model && figureFrame(focus.group,model,scene,width,height);
  const state = get("figure-state");
  const message = result?.message ?? "请校正时间";
  if (state.textContent !== message) state.textContent = message;
  get<HTMLButtonElement>("figure-fit").disabled = figureHighlight.disabled = !result?.view;
  if (focus.auto && result?.view && !get<HTMLDialogElement>("overnight").open)
    camera.aim(result.view,result.view.fov);
}

function leaveFigure() {
  if (!focus) return;
  const {view,selected,tracking} = focus.origin;
  select(selected);
  camera.aim(view,view.fov);
  if (tracking) follow(true);
  canvas.focus({preventScroll:true});
}
get("figure-fit").onclick = ()=>{
  if (!focus) return;
  focus.auto = true;
  frameFigure(true);
  schedule();
};
figureHighlight.onclick = ()=>{
  figureHighlight.setAttribute("aria-pressed",String(figureHighlight.getAttribute("aria-pressed")!=="true"));
  schedule();
};
get("figure-close").onclick = leaveFigure;
get("learn").addEventListener("click",leaveFigure);
get("overnight").addEventListener("close",()=>{ frameFigure(true); schedule(); });

function selectFigure(target: Figure) {
  playback.pause();
  const origin = focus?.origin ?? {view:camera.current(),selected,tracking};
  select();
  focus = {group:target,origin,auto:true};
  figureHighlight.setAttribute("aria-pressed","true");
  const modern = target.type === "星座";
  figureHighlight.textContent = modern ? "高亮连线" : "高亮成员";
  figureHighlight.title = modern ? "临时突出这组连线，不改变图层开关" : "圆圈标出成员位置，不代表肉眼可见";
  get("figure-name").textContent = target.name;
  get("figure-card").hidden = false;
  frameFigure(true);
}

panoramaPicker(search, get("targets"), searchSky, skyTitle, target => {
  // City lookup keeps the light settings open for comparison. A star lookup
  // needs the centre of the sky and the target card back, even on phones.
  if (!get("conditions").hidden) get("close-conditions").click();
  if (!get("lessons").hidden) get("exit-lessons").click();
  search.value = "";
  if ("paths" in target) selectFigure(target);
  else select(target, true);
  canvas.focus({ preventScroll: true });
}, "没有找到天体、星座、星官或星群");
get("dismiss").onclick = () => select();
center.onclick = aim;
track.onclick = () => { follow(!tracking); schedule(); };
window.addEventListener("keydown", event => {
  if (document.querySelector("dialog[open]")) return;
  if (event.key === "Escape" && environment.open) { environment.open = false; return; }
  if (event.key === "Escape" && !event.isComposing && !(event.target instanceof HTMLInputElement)) {
    if (focus) leaveFigure(); else select();
  }
});

let pending = 0;
function schedule() {
  if (pending) return;
  pending = requestAnimationFrame(draw);
}
function draw() {
  // A burst of edits needs only the last wall time. Keep the scheduled frame
  // marked pending while rebuilding so illuminate() does not request a second.
  flushTime();
  pending = 0;
  lessons.update(model,sky,ground());
  frameFigure();
  const view = camera.current();
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  // Camera values are immutable. A layer toggle keeps the same projection.
  const previous = background?.p;
  const p = previous && previous.view === view && previous.width === width && previous.height === height
    ? previous : perspective(view,width,height);
  const ratio = fitCanvas(canvas,p);
  const showGuides = get("lessons").hidden;
  const glow = showGuides && !natural.checked;
  const vivid = showGuides && starry.checked;
  if (restoreStyle.hidden === glow) restoreStyle.hidden = !glow;
  const showGrid = grid.getAttribute("aria-pressed") === "true";
  if (!background || background.p !== p || background.sky !== sky ||
      background.ratio !== ratio || background.grid !== showGrid || background.vivid !== vivid) {
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintHorizon(ctx, p, showGrid, sky, vivid);
    background = {p,sky,ratio,grid:showGrid,vivid};
  }
  fitCanvas(overlay,p);
  if (field.hidden === !!model) field.hidden = !model;
  if (model) fitCanvas(field,p);
  const top = overlay.getContext("2d")!;
  top.setTransform(ratio, 0, 0, ratio, 0, 0);
  top.clearRect(0, 0, p.width, p.height);
  if (!model || !sky) frame = undefined;
  const hidden = light && blocked(ground(), light);
  let visible;
  const dim = light && sky && transmission(sky, light) < .015 && !("category" in light.target);
  const illumination = sky;
  const clear = measurePanels();
  const accent = focus && !figureHighlight.disabled && figureHighlight.getAttribute("aria-pressed")==="true"
    ? focus.group : undefined;
  const modernFocus = accent?.type === "星座" ? accent.name : undefined;
  const allLines = constellationLines.getAttribute("aria-pressed") === "true";
  lineLayer.hidden = !model || !showGuides || (!allLines && !accent);
  paintIllustrations(p,showGuides && constellationArt.getAttribute("aria-pressed") === "true" ? model : undefined,modernFocus);
  if (model && illumination) {
    const scene = ground();
    if (frame?.p !== p || frame.scene !== scene || frame.sky !== illumination) {
      const marks = inView(model,p).filter(({light}) => !blocked(scene,light) && transmission(illumination,light) >= .015);
      frame = {p,marks,scene,sky:illumination};
    }
    const {marks} = frame;
    if (!lineLayer.hidden) {
      fitCanvas(lineLayer,p);
      drawConstellationLines(lineLayer,p,model,marks,illumination,ratio,accent,allLines);
    }
    paintStars(model, p, ratio, top, marks, illumination, glow);
    paintDiscs(top, p, model, ratio, illumination);
    if (lessons.run.active()) lessons.run.draw(top,p);
    else {
      visible = hidden ? undefined : light && highlight(top, p, light,clear);
      const occupied = names.getAttribute("aria-pressed") === "true"
        ? labels(top,p,marks,clear,selected?.id,visible) : visible ? [visible] : [];
      if (showGuides && constellationNames.getAttribute("aria-pressed") === "true")
        drawConstellationNames(top,p,model,ground(),marks,occupied,clear,modernFocus);
    }
  }
  paintTerrain(top, p, ground(), sky?.ground ?? 0, photoTimer !== undefined);
  paintCompass(top,p,clear);
  kit.draw(top,p);
  if (get("split-panel").hidden) paintMap(p,ground(),model,sky,lessons.run.direction() ?? light);
  else paintSplit(p,model,selected?.id,accent);
  // Keep the compact card informative without announcing changing angles.
  const alert = get("target-alert");
  const reason = !selected ? "" : !light ? "请校正时间" :
    light.altitude < 0 ? (tracking ? "等待升起 · 将恢复追踪" : "地平线以下") :
    hidden ? "地景遮挡" : dim ? "当前天光下难辨" : "";
  if (alert.textContent !== reason) alert.textContent = reason;
  if (selected) {
    get("visibility").textContent = light && sky && !hidden ? recognition(sky,light) : "";
    get("status").textContent = !light ? "请先校正观测时间" :
      light.altitude < 0 ? (tracking ? "地平线以下 · 升起后恢复追踪" : "地平线以下") :
      hidden ? (tracking ? "被示意地景遮挡 · 追踪中" : "被示意地景遮挡") :
      dim ? "仅标目录位置" :
      tracking ? "追踪中 · 转动视角可停止" : visible ? "固定朝向" : "视野外 · 点击居中定位";
  }
  const bearing = Number(view.azimuth.toFixed(1)) % 360;
  get("angles").textContent = `${compassDirection(bearing)}  ${bearing.toFixed(1)}° · 仰角 ${view.altitude.toFixed(1)}°`;
  get("field").textContent = `垂直视场 ${view.fov.toFixed(1)}°`;
  const boot = document.getElementById("boot");
  if (boot && getComputedStyle(canvas).position === "absolute") boot.remove();
}
for (const button of [grid, names, constellationLines, constellationNames, constellationArt]) button.onclick = () => {
  button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
  schedule();
};
new ResizeObserver(schedule).observe(canvas);
window.addEventListener("resize", schedule);

let timeDirty = false;
function flushTime() {
  if (timeDirty) render();
}
function render() {
  timeDirty = false;
  kit.stop();
  schedule();
  const current = observe(site, date.value, time.value, playback.sync());
  get<HTMLDialogElement>("practice").close();
  model = current && skyModel(current);
  get<HTMLButtonElement>("preview-night").disabled = get<HTMLButtonElement>("carry").disabled = !model;
  quality.update(site, model?.instant);
  illuminate();
  updateDetails();
  get("site").textContent = site.name;
  get("coordinates").textContent = [site.latitude, site.longitude].map(v => v.toFixed(3) + "°").join("  /  ");
  get("zone").textContent = site.timeZone;
  get("utc").textContent = current ? current.utc.slice(0, 16).replace("T", " ") + " UTC" : "";
  showNotice(current ? "" : "请检查日期和时间，该地点可能没有这个当地时刻。");
}
function chooseSite(item: typeof site) {
  scenes.update(item);
  playback.manual();
  site = item;
  city.value = "";
  render();
}
panoramaPicker(city, get("cities"), searchCities, describeCity, chooseSite, "没有找到城市");
date.oninput = time.oninput = () => { timeDirty = true; schedule(); };
date.onchange = time.onchange = flushTime;
for (const event of ["pointerdown","keydown","click"]) document.addEventListener(event,flushTime,true);
render();
if (link?.target) select(targetById.get(link.target), true);
if (window.location.hash.startsWith("#sky=") && !link) showNotice("观测链接无效，已使用默认观测条件。");

connectChart((visit, figure)=>{
  site = visit.site;
  playback.restore(new Date(visit.utc));
  render();
  if (figure) selectFigure(figure);
  else select(visit.target ? targetById.get(visit.target) : undefined, true);
},()=>{
  if (!model) return;
  playback.pause();
  return {site, date:date.value, time:time.value, utc:model.instant.toISOString(),target:(focus?.origin.selected ?? selected)?.id};
},showNotice);
bindTools(schedule);
bindPanels();
