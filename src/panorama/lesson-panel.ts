import { lessonRun } from "./lesson-run";
import { recommend, type Lesson } from "./lessons";
import type { Model } from "./sky-model";
import type { SkyLight } from "./daylight";
import type { Landscape } from "./terrain";

const el = (id:string)=>document.getElementById(id)!;
export function lessonPanel(pause:()=>void, schedule:()=>void, move:Parameters<typeof lessonRun>[0]) {
  const panel = el("lessons"), toggle = el("learn");
  const menu = el("courses"), card = el("lesson-card");
  const run = lessonRun(move,schedule);
  let last: Model | undefined, landscape: Landscape | undefined, conditions = "";
  function menuMode() {
    run.cancel();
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
      landscape = undefined;
    }
    menuMode();
  }
  toggle.onclick = ()=>open(!!panel.hidden);
  el("exit-lessons").onclick = ()=>open(false);
  el("quality").addEventListener("click",()=>open(false));
  el("back-courses").onclick = menuMode;
  function start(lesson: Lesson, model: Model) {
    menu.hidden = true;
    card.hidden = false;
    el("lesson-title").textContent = lesson.route.title + (lesson.complete ? "" : " · 双星练习");
    run.start(lesson,model);
  }
  function update(model:Model|undefined, sky:SkyLight|undefined, scene:Landscape) {
    if (panel.hidden) return;
    // Loading the Milky Way texture asynchronously does not change the lesson.
    const key = sky ? [sky.atmosphere,sky.twilight,sky.moonlight,sky.artificial,sky.bias,sky.known,sky.glow?.levels,sky.glow?.up].join("/") : "";
    if (last===model && scene===landscape && conditions===key) return;
    last = model; landscape = scene; conditions = key;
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
      button.onclick = ()=>start(course,model!);
      return button;
    }));
  };
  return { update, run };
}
