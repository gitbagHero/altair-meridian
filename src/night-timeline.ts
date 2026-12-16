import { defaultObservationTime, shiftDate } from "./observation";

const dayMinutes = 24 * 60;

interface Observation {
  date: string;
  time: string;
}

function clockMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatClock(minutes: number) {
  const clock = ((minutes % dayMinutes) + dayMinutes) % dayMinutes;
  const hours = String(Math.floor(clock / 60)).padStart(2, "0");
  return `${hours}:${String(clock % 60).padStart(2, "0")}`;
}

export function nightDateFor(date: string, time: string): string {
  return time && time <= "06:00" ? shiftDate(date, -1) : date;
}

export function clockDateBounds(selectedDate: string, minDate: string, maxDate: string) {
  const previous = shiftDate(selectedDate, -1);
  const following = shiftDate(selectedDate, 1);
  return {
    first: previous < minDate ? minDate : previous,
    last: following > maxDate ? maxDate : following,
  };
}

export function shiftClock(observation: Observation, minutes: number, bounds: { first: string; last: string }): Observation {
  const elapsed = clockMinutes(observation.time || "00:00") + minutes;
  const date = shiftDate(observation.date, Math.floor(elapsed / dayMinutes));
  if (date < bounds.first) return { date: bounds.first, time: "00:00" };
  if (date > bounds.last) return { date: bounds.last, time: "23:59" };
  return { date, time: formatClock(elapsed) };
}

function bindStrip<T>(
  strip: HTMLElement,
  pixelsPerUnit: () => number,
  current: () => T | undefined,
  shift: (origin: T, units: number) => void,
) {
  let drag: { pointer: number; x: number; origin: T; pixelsPerUnit: number } | undefined;
  let wheelOffset = 0;
  strip.addEventListener("pointerdown", event => {
    const origin = current();
    if (event.button !== 0 || !event.isPrimary || origin === undefined || drag) return;
    drag = { pointer: event.pointerId, x: event.clientX, origin, pixelsPerUnit: pixelsPerUnit() };
    strip.setPointerCapture(event.pointerId);
  });
  strip.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const units = Math.round((drag.x - event.clientX) / drag.pixelsPerUnit);
    shift(drag.origin, units);
  });
  strip.addEventListener("lostpointercapture", () => { drag = undefined; });
  strip.addEventListener("wheel", event => {
    const origin = current();
    if (origin === undefined) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? strip.clientWidth : 1;
    wheelOffset += delta * unit / pixelsPerUnit();
    const units = Math.trunc(wheelOffset);
    if (!units) return;
    wheelOffset -= units;
    shift(origin, units);
  }, { passive: false });
  strip.addEventListener("keydown", event => {
    const origin = current();
    if (origin === undefined || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    shift(origin, event.key === "ArrowLeft" ? -1 : 1);
  });
}

export function setupNightTimeline(
  date: HTMLInputElement,
  time: HTMLInputElement,
  render: () => void,
  todayAtLocation: () => string,
  onManual: () => void,
) {
  const expandedDate = document.querySelector<HTMLInputElement>("#expanded-date")!;
  const expandedTime = document.querySelector<HTMLInputElement>("#expanded-time")!;
  const today = document.querySelector<HTMLButtonElement>("#today")!;
  const resetTime = document.querySelector<HTMLButtonElement>("#reset-time")!;
  const timeStrip = document.querySelector<HTMLElement>("#time-strip")!;
  const timeTicks = document.querySelector("#time-ticks")!;
  const timeMarker = document.querySelector("#selected-time")!;
  const dateStrip = document.querySelector<HTMLElement>("#date-strip")!;
  const dateTicks = document.querySelector("#date-ticks")!;
  const dateMarker = document.querySelector("#night-date")!;
  let selectedDate = "";
  let observation = { date: "", time: "" };
  let pixelsPerMinute = 1;
  let pixelsPerDay = 4;
  let previousTimeKey = "";
  let previousDateKey = "";
  let pendingRender = false;

  expandedDate.min = date.min;
  expandedDate.max = date.max;

  function syncFields() {
    if (expandedDate.value !== date.value) expandedDate.value = date.value;
    if (expandedTime.value !== time.value) expandedTime.value = time.value;
  }

  function chooseObservation(next: Observation, base = selectedDate) {
    if (next.date && (next.date < date.min || next.date > date.max)) return;
    if (base === selectedDate && observation.date === next.date && observation.time === next.time) {
      syncFields();
      return;
    }
    onManual();
    selectedDate = base;
    observation = next;
    date.value = next.date;
    time.value = next.time;
    if (pendingRender) return;
    pendingRender = true;
    requestAnimationFrame(() => {
      pendingRender = false;
      render();
    });
  }

  expandedDate.addEventListener("input", () => {
    if (expandedDate.validity.valid) {
      chooseObservation({ date: expandedDate.value, time: time.value }, expandedDate.value);
    }
  });
  expandedTime.addEventListener("input", () => {
    if (expandedTime.validity.valid) {
      chooseObservation({ date: date.value, time: expandedTime.value });
    }
  });
  expandedDate.addEventListener("blur", () => {
    if (!expandedDate.validity.valid) expandedDate.value = date.value;
  });
  expandedTime.addEventListener("blur", () => {
    if (!expandedTime.validity.valid) expandedTime.value = time.value;
  });
  today.addEventListener("click", () => {
    const currentDate = todayAtLocation();
    chooseObservation({ date: currentDate, time: time.value }, currentDate);
  });
  resetTime.addEventListener("click", () => {
    chooseObservation({ date: date.value, time: defaultObservationTime });
  });

  bindStrip(timeStrip, () => pixelsPerMinute, () => date.value ? observation : undefined, (origin, minutes) => {
    chooseObservation(shiftClock(origin, minutes, clockDateBounds(selectedDate, date.min, date.max)));
  });
  bindStrip(dateStrip, () => pixelsPerDay, () => date.value ? { date: observation.date, base: selectedDate } : undefined,
    (origin, days) => chooseObservation(
      { date: shiftDate(origin.date, days), time: time.value },
      shiftDate(origin.base, days),
    ));

  return function update() {
    if (observation.date !== date.value || observation.time !== time.value) {
      observation = { date: date.value, time: time.value };
      selectedDate = date.value ? nightDateFor(date.value, time.value) : "";
    }
    syncFields();
    const timeWidth = timeStrip.clientWidth;
    const timeKey = `${observation.date}/${observation.time}/${selectedDate}/${timeWidth}`;
    if (timeKey !== previousTimeKey) {
      previousTimeKey = timeKey;
      timeMarker.textContent = time.value;
      pixelsPerMinute = Math.max(1, timeWidth / (12 * 60));
      const fragment = document.createDocumentFragment();
      if (observation.date && timeWidth) {
        const bounds = clockDateBounds(selectedDate, date.min, date.max);
        const middle = clockMinutes(time.value || "00:00");
        const side = timeWidth / (2 * pixelsPerMinute);
        for (let minute = Math.ceil((middle - side) / 15) * 15; minute <= middle + side; minute += 15) {
          const tick = document.createElement("span");
          const hour = minute % 60 === 0;
          const tickDate = shiftDate(observation.date, Math.floor(minute / dayMinutes));
          tick.className = hour ? "timeline-label" : "timeline-minor";
          tick.classList.toggle("outside-time-window", tickDate < bounds.first || tickDate > bounds.last);
          tick.style.left = `${timeWidth / 2 + (minute - middle) * pixelsPerMinute}px`;
          if (hour) tick.textContent = formatClock(minute);
          fragment.append(tick);
        }
      }
      timeTicks.replaceChildren(fragment);
    }

    const dateWidth = dateStrip.clientWidth;
    const dateKey = `${selectedDate}/${dateWidth}`;
    if (dateKey === previousDateKey) return;
    previousDateKey = dateKey;
    dateMarker.textContent = selectedDate;
    pixelsPerDay = Math.max(4, dateWidth / 180);
    const fragment = document.createDocumentFragment();
    if (selectedDate && dateWidth) {
      const side = Math.ceil(dateWidth / (2 * pixelsPerDay));
      for (let days = -side; days <= side; days++) {
        const iso = shiftDate(selectedDate, days);
        const month = Number(iso.slice(5, 7));
        const dateOfMonth = Number(iso.slice(8));
        const tick = document.createElement("span");
        tick.className = dateOfMonth === 1 ? "timeline-label" : dateOfMonth % 5 === 0 ? "timeline-major" : "timeline-minor";
        tick.style.left = `${dateWidth / 2 + days * pixelsPerDay}px`;
        if (dateOfMonth === 1) tick.textContent = month === 1 ? `${iso.slice(0, 4)}年1月` : `${month}月`;
        fragment.append(tick);
      }
    }
    dateTicks.replaceChildren(fragment);
  };
}
