import { bindPicker } from "../picker";

// The chart owns search and selection. Keep mobile viewport fitting and IME
// event handling local to the panorama page.
export function panoramaPicker<T>(input:HTMLInputElement,list:HTMLElement,search:(query:string)=>T[],
  title:(item:T)=>string,choose:(item:T)=>void,empty:string) {
  const close=bindPicker(input,list,search,title,choose,empty);
  function place() {
    if (list.hidden) return;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0, left = viewport?.offsetLeft ?? 0;
    const bottom = top + (viewport?.height ?? innerHeight);
    const width = viewport?.width ?? innerWidth;
    const box = input.parentElement!.getBoundingClientRect();
    const below = bottom-box.bottom-16, above = box.top-top-16;
    const up = below < 150 && above > below;
    const w = Math.min(348,width-24);
    list.style.width = w+"px";
    list.style.left = Math.max(left+12,Math.min(box.left,left+width-w-12))+"px";
    list.style.maxHeight = Math.max(0,Math.min(360,up ? above : below))+"px";
    list.style.top = (up ? box.top-6-list.offsetHeight : box.bottom+6)+"px";
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({block:"nearest"});
  }
  new MutationObserver(place).observe(list,{attributes:true,attributeFilter:["hidden"],childList:true});
  window.addEventListener("resize",place);
  window.visualViewport?.addEventListener("resize",place);
  window.visualViewport?.addEventListener("scroll",place);
  input.addEventListener("focus",()=>{
    if (input.value.trim() && list.hidden) input.dispatchEvent(new Event("input"));
  });

  let composing = false, commit = 0;
  input.addEventListener("compositionstart",()=>{ composing = true; close(); });
  input.addEventListener("compositionend",()=>{
    composing = false;
    commit = requestAnimationFrame(()=>{
      if (!composing && document.activeElement === input) input.dispatchEvent(new Event("input",{bubbles:true}));
    });
  });
  input.addEventListener("input",event=>{
    cancelAnimationFrame(commit);
    if (composing || (event as InputEvent).isComposing) event.stopImmediatePropagation();
  },true);
  input.addEventListener("keydown",event=>{
    if (composing || event.isComposing || event.keyCode === 229) event.stopImmediatePropagation();
  },true);
}
