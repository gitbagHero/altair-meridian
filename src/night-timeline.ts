import { shiftDate } from "./observation";

const evening = 18 * 60;
const day = 24 * 60;
const nightLength = 12 * 60;

export function nightMinutesFor(time: string): number | null {
  if (!time) return null;
  const [hours, minutes] = time.split(":").map(Number);
  const offset = (hours * 60 + minutes - evening + day) % day;
  return offset <= nightLength ? offset : null;
}

export function nightDateFor(date: string, time: string): string {
  return time && time <= "06:00" ? shiftDate(date, -1) : date;
}

export function observationForNight(nightDate: string, minutes: number) {
  const elapsed = evening + minutes;
  const clock = elapsed % day;
  const hours = String(Math.floor(clock / 60)).padStart(2, "0");
  const remainder = String(clock % 60).padStart(2, "0");
  return {
    date: elapsed >= day ? shiftDate(nightDate, 1) : nightDate,
    time: `${hours}:${remainder}`,
  };
}

export function setupNightTimeline(date: HTMLInputElement, time: HTMLInputElement, render: () => void) {
  const range = document.querySelector<HTMLInputElement>("#night-time")!;
  const marker = document.querySelector<HTMLElement>("#night-time-marker")!;
  const strip = document.querySelector<HTMLElement>("#date-strip")!;
  const ticks = document.querySelector("#date-ticks")!;
  const dateMarker = document.querySelector("#night-date")!;
  let pixelsPerDay = 5;
  let previousDate = "";
  let previousWidth = 0;
  let drag: { pointer: number; x: number; date: string; pixelsPerDay: number } | undefined;
  let wheelOffset = 0;

  function chooseObservation(nightDate: string, minutes: number | null) {
    const next = minutes === null
      ? { date: nightDate, time: time.value }
      : observationForNight(nightDate, minutes);
    if (next.date < date.min || next.date > date.max) return;
    if (date.value === next.date && time.value === next.time) return;
    date.value = next.date;
    time.value = next.time;
    render();
  }

  function selectTime() {
    if (!date.value) return;
    chooseObservation(nightDateFor(date.value, time.value), Number(range.value));
  }
  range.addEventListener("input", selectTime);
  range.addEventListener("pointerup", event => {
    if (event.button === 0 && nightMinutesFor(time.value) === null) selectTime();
  });
  strip.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !date.value || drag) return;
    drag = { pointer: event.pointerId, x: event.clientX, date: nightDateFor(date.value, time.value), pixelsPerDay };
    strip.setPointerCapture(event.pointerId);
  });
  strip.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const days = Math.round((drag.x - event.clientX) / drag.pixelsPerDay);
    chooseObservation(shiftDate(drag.date, days), nightMinutesFor(time.value));
  });
  strip.addEventListener("lostpointercapture", () => { drag = undefined; });
  strip.addEventListener("wheel", event => {
    if (!date.value) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? strip.clientWidth : 1;
    wheelOffset += delta * unit / pixelsPerDay;
    const days = Math.trunc(wheelOffset);
    if (!days) return;
    wheelOffset -= days;
    chooseObservation(shiftDate(nightDateFor(date.value, time.value), days), nightMinutesFor(time.value));
  }, { passive: false });
  strip.addEventListener("keydown", event => {
    if (!date.value || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const days = event.key === "ArrowLeft" ? -1 : 1;
    chooseObservation(shiftDate(nightDateFor(date.value, time.value), days), nightMinutesFor(time.value));
  });

  return function update() {
    const minutes = nightMinutesFor(time.value);
    range.disabled = !date.value;
    marker.hidden = minutes === null;
    if (minutes !== null) {
      range.value = String(minutes);
      marker.style.left = `${minutes / nightLength * 100}%`;
      range.setAttribute("aria-valuetext", minutes >= 360 ? `次日 ${time.value}` : time.value);
    } else {
      range.value = "0";
      range.setAttribute("aria-valuetext", "当前时刻在夜间时间尺范围外");
    }

    const width = strip.clientWidth;
    const nightDate = date.value ? nightDateFor(date.value, time.value) : "";
    if (nightDate === previousDate && width === previousWidth) return;
    previousDate = nightDate;
    previousWidth = width;
    dateMarker.textContent = nightDate;
    if (!nightDate || !width) {
      ticks.replaceChildren();
      return;
    }
    pixelsPerDay = Math.max(4, width / 180);
    const side = Math.ceil(width / (2 * pixelsPerDay));
    const fragment = document.createDocumentFragment();
    for (let days = -side; days <= side; days++) {
      const iso = shiftDate(nightDate, days);
      const month = Number(iso.slice(5, 7));
      const dateOfMonth = Number(iso.slice(8));
      const tick = document.createElement("span");
      tick.className = dateOfMonth === 1 ? "date-month" : dateOfMonth % 5 === 0 ? "date-major" : "date-tick";
      tick.style.left = `${width / 2 + days * pixelsPerDay}px`;
      if (dateOfMonth === 1) tick.textContent = month === 1 ? `${iso.slice(0, 4)}年1月` : `${month}月`;
      fragment.append(tick);
    }
    ticks.replaceChildren(fragment);
  };
}
