import { bearing, recommend, type Lesson } from "./lessons";
import type { Model, Light } from "./sky-model";
import type { SkyLight } from "./daylight";
import type { Landscape } from "./terrain";

const el = (id:string)=>document.getElementById(id)!;
export function lessonPanel(pause:()=>void, schedule:()=>void, select:(star:Light)=>void) {
  const panel = el("lessons"), toggle = el("learn");
  const menu = el("courses"), card = el("lesson-card");
  let current: Lesson | undefined;
  let last: SkyLight | undefined, landscape: Landscape | undefined;
  function menuMode() {
    current = undefined;
    menu.hidden = false;
    card.hidden = true;
    schedule();
  }
  function open(value:boolean) {
    panel.hidden = !value;
    toggle.setAttribute("aria-expanded",String(value));
    if (value) {
      pause();
      if (!el("conditions").hidden) el("close-conditions").click();
      last = undefined;
    }
    menuMode();
  }
  toggle.onclick = ()=>open(!!panel.hidden);
  el("exit-lessons").onclick = ()=>open(false);
  el("quality").addEventListener("click",()=>open(false));
  el("back-courses").onclick = menuMode;
  el("guide").onclick = ()=>{ if (current) select(current.target.light); };

  function start(lesson: Lesson) {
    current = lesson;
    menu.hidden = true;
    card.hidden = false;
    panel.scrollTop = 0;
    el("lesson-title").textContent = lesson.route.title + (lesson.complete ? "" : " · 双星练习");
    el("lesson-cue").textContent = lesson.cue;
    el("lesson-goal").textContent = lesson.target.light.target.name + " · " + bearing(lesson.target.light);
    const notes = lesson.members.map(({light,reason})=>{
      const line = document.createElement("div");
      line.textContent = light.target.name + " · " + (reason || bearing(light));
      if (reason) line.className = "unavailable";
      return line;
    });
    el("members").replaceChildren(...notes);
    schedule();
  }
  return function update(model:Model|undefined, sky:SkyLight|undefined, scene:Landscape) {
    if (panel.hidden || (last===sky && scene===landscape)) return;
    last = sky; landscape = scene;
    menuMode();
    const courses = model && sky ? recommend(model,sky,scene) : [];
    const first = courses.find(c=>c.usable);
    el("recommend").textContent = !model ? "请检查观测时刻" :
      model.sun.altitude > -6 ? "天色尚亮，请选择入夜后的时刻。" :
      !sky?.known ? "请先在夜空亮度中选择条件。" :
      !sky.atmosphere || !sky.twilight || !sky.moonlight ? "请在天光中开启大气、曙暮光和月光。" :
      first ? "按当前观测条件推荐，较暗或被挡的星可跳过。" : "当前缺少合适的参照星，请换时段或尝试较暗天空。";
    el("course-list").replaceChildren(...courses.map(course=>{
      const button = document.createElement("button");
      button.dataset.course = course.route.id;
      button.disabled = !course.usable;
      const title = document.createElement("strong");
      title.textContent = course.route.title;
      const note = document.createElement("span");
      const reasons = [...new Set(course.members.map(m=>m.reason).filter(Boolean))];
      note.textContent = [course === first ? "推荐" : "",course.complete ? "完整路线" : course.usable ? "双星练习" : reasons[0],
        `${course.available.length}/${course.members.length} 颗适合练习`].filter(Boolean).join(" · ");
      button.append(title,note);
      button.onclick = ()=>start(course);
      return button;
    }));
  };
}
