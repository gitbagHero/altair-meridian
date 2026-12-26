import { drawMoon, type lunarPhase } from "../moon";
import { placeStarLabel, type LabelBox } from "../star-labels";
import { targetById, type Marker } from "../targets";
import type { Point } from "../sky";
import type { Projection } from "./camera";
import type { Model } from "./sky-model";

// The standalone chart always labels solar bodies. Keep their symbols and hit
// areas here when the split view needs an unlabelled base map.
export function drawBodies(ctx:CanvasRenderingContext2D, model:Model, visible:Marker[],
    project:(aim:Model["sun"])=>Point, phase:ReturnType<typeof lunarPhase>) {
  ctx.save();
  for (const light of model.lights) {
    if (!("body" in light.target) || light.altitude < 0) continue;
    const {x,y} = project(light);
    const radius = light.radius ? 10 : 3.25;
    visible.push({id:light.target.id,x,y,radius});
    if (light === model.moon) drawMoon(ctx,x,y,radius,phase);
    else {
      ctx.beginPath();
      ctx.arc(x,y,radius,0,2*Math.PI);
      if (light === model.sun) { ctx.fillStyle = "#ffd78a"; ctx.fill(); }
      else { ctx.strokeStyle = "#90dfd2"; ctx.stroke(); }
    }
  }
  ctx.restore();
}

export function splitLabels(model:Model, visible:Marker[], selection?:string) {
  const byId = new Map(visible.map(marker=>[marker.id,marker]));
  const selected = selection && byId.get(selection);
  const anchors = model.points.filter(({target,magnitude})=>
    target.kind==="star" && target.info && magnitude<=2 && target.id!==selection && byId.has(target.id));
  const obstacles = visible.filter(m=>m.radius>3).map(({x,y,radius:r})=>
    ({x:x-r,y,width:2*r,height:2*r}));

  // Only the view and a few bright stars change while the observer turns.
  return (ctx:CanvasRenderingContext2D, p:Projection, center:Point, width:number, height:number,
          inside:(x:number,y:number)=>boolean) => {
    const bounds = {left:4-center.x,right:width-center.x-4,top:4-center.y,bottom:height-center.y-4};
    const occupied:LabelBox[] = [...obstacles];
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#081020";
    function label(marker:Marker, primary:boolean) {
      const name = targetById.get(marker.id)!.name;
      ctx.font = primary ? "600 14px system-ui" : "13px system-ui";
      const box = placeStarLabel({...marker,radius:primary?Math.max(11,marker.radius+4):marker.radius},
        ctx.measureText(name).width,bounds,occupied,inside,primary);
      if (!box) return false;
      occupied.push(box);
      ctx.fillStyle = primary ? "#ffda9d" : "#d5e2f4";
      ctx.strokeText(name,box.x,box.y,box.width);
      ctx.fillText(name,box.x,box.y,box.width);
      return true;
    }
    if (selected) label(selected,true);
    let count = 0;
    for (const light of anchors) {
      const pt = p.project(light.vector);
      if (!pt || pt.x<0 || pt.y<0 || pt.x>=p.width || pt.y>=p.height) continue;
      if (label(byId.get(light.target.id)!,false) && ++count===3) break;
    }
    ctx.restore();
  };
}
