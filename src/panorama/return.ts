import { readVisit, type ChartVisit } from "../chart-visit";

export function connectChart(start:(visit:ChartVisit)=>void, current:()=>ChartVisit|undefined, notice:(text:string)=>void) {
  const back = document.querySelector<HTMLAnchorElement>("#back-chart")!;
  const carry = document.querySelector<HTMLButtonElement>("#carry")!;
  const id = /^#visit=([0-9a-f]{32})$/.exec(location.hash)?.[1];
  if (location.hash === "#standalone") {
    history.replaceState(null,"",location.pathname + location.search);
    notice("浏览器不支持标签页联动，当前为独立全景。");
    return;
  }
  if (!id || !("BroadcastChannel" in window)) return;
  const channel = new BroadcastChannel("altair-" + id);
  history.replaceState(null,"",location.pathname + location.search);
  let connected = false;
  let timer = setTimeout(disconnected,5000);
  function disconnected() {
    window.removeEventListener("pagehide",leave);
    channel.close();
    carry.hidden = true;
    back.onclick = null;
    back.textContent = "打开星图";
    notice("原星图未连接。可以继续独立观测，或打开新的二维星图。");
  }
  function leave() {
    clearTimeout(timer);
    channel.postMessage("leave");
    channel.close();
    window.removeEventListener("pagehide",leave);
  }
  channel.onmessage = ({data}) => {
    if (connected) {
      if (data === "applied") {
        clearTimeout(timer);
        window.close();
      }
      return;
    }
    const visit = readVisit(data?.start);
    if (!visit) return;
    clearTimeout(timer);
    connected = true;
    window.addEventListener("pagehide",leave,{once:true});
    back.textContent = "返回星图";
    back.onclick = event => {
      event.preventDefault();
      window.close();
    };
    carry.hidden = false;
    carry.onclick = () => {
      const visit = current();
      if (!visit) return;
      carry.disabled = true;
      timer = setTimeout(disconnected,5000);
      channel.postMessage({carry:visit});
    };
    start(visit);
  };
  channel.postMessage("ready");
}
