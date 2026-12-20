import { skyModel, inView, type Model } from "./sky-model";
import { starField } from "./star-field";
import { paintDiscs } from "./discs";
import { labels } from "./labels";
import { bindCamera, perspective } from "./camera";
import { fitCanvas, paintHorizon } from "./scene";
import { compassDirection } from "../target-position";
import "./style.css";
import { describeCity, searchCities } from "../cities";
import { bindPicker } from "../picker";
import { dateAt, wallTime } from "../observation";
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
let pinned = link && new Date(link.observation.utc);

function showNotice(text: string) {
  notice.hidden = !text;
  notice.textContent = text;
}

const canvas = get<HTMLCanvasElement>("sky");
const grid = get("grid");
const names = get("names");
const field = get<HTMLCanvasElement>("lights");
const overlay = get<HTMLCanvasElement>("overlay");
const paintStars = starField(field, schedule);
let model: Model | undefined;
const camera = bindCamera(canvas, schedule, () => {});
let pending = 0;
function schedule() {
  if (pending) return;
  pending = requestAnimationFrame(draw);
}
function draw() {
  pending = 0;
  const view = camera.current();
  const p = perspective(view, canvas.clientWidth, canvas.clientHeight);
  const ratio = fitCanvas(canvas);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  paintHorizon(ctx, p, grid.getAttribute("aria-pressed") === "true");
  fitCanvas(overlay);
  field.hidden = !model;
  if (model) fitCanvas(field);
  const top = overlay.getContext("2d")!;
  top.setTransform(ratio, 0, 0, ratio, 0, 0);
  top.clearRect(0, 0, p.width, p.height);
  if (model) {
    const marks = inView(model, p);
    paintStars(model, p, ratio, top, marks);
    paintDiscs(top, p, model, ratio);
    if (names.getAttribute("aria-pressed") === "true") labels(top, p, marks);
  }
  const bearing = Number(view.azimuth.toFixed(1)) % 360;
  get("angles").textContent = `${compassDirection(bearing)}  ${bearing.toFixed(1)}° · 仰角 ${view.altitude.toFixed(1)}°`;
  get("field").textContent = `垂直视场 ${view.fov.toFixed(1)}°`;
}
for (const button of [grid, names]) button.onclick = () => {
  button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
  schedule();
};
new ResizeObserver(schedule).observe(canvas);
window.addEventListener("resize", schedule);

function render() {
  schedule();
  const current = observe(site, date.value, time.value, pinned);
  model = current && skyModel(current);
  get("site").textContent = site.name;
  get("coordinates").textContent = [site.latitude, site.longitude].map(v => v.toFixed(3) + "°").join("  /  ");
  get("zone").textContent = site.timeZone;
  get("utc").textContent = current ? current.utc.slice(0, 16).replace("T", " ") + " UTC" : "";
  showNotice(current ? "" : "请检查日期和时间，该地点可能没有这个当地时刻。");
}
function edit() {
  pinned = undefined;
  render();
}
bindPicker(city, get("cities"), searchCities, describeCity, item => {
  site = item;
  city.value = "";
  edit();
}, "没有找到城市");
date.oninput = time.oninput = edit;
document.querySelector(".go-now")!.addEventListener("click", () => {
  pinned = new Date(Math.floor(Date.now() / 60000) * 60000);
  const stamp = wallTime(pinned, site.timeZone);
  date.value = stamp.slice(0, 10);
  time.value = stamp.slice(11, 16);
  render();
});
render();
if (window.location.hash.startsWith("#sky=") && !link) showNotice("观测链接无效，已使用默认观测条件。");
