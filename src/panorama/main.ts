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

function render() {
  const current = observe(site, date.value, time.value, pinned);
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
