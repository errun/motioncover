import { Brush, Eraser, RotateCcw, Undo2 } from "lucide-react";
import { useEffect, useRef, type PointerEvent } from "react";
import { dab, rasterize, type Stroke, type Effect } from "./motion";
import { width, height } from "./encode";
import { group, pill } from "./Tools";

export type BrushOptions = {
  mode:"paint"|"erase"|"position";
  size:number;
  effect:Effect;
  angle:number;
  show:boolean;
};
export const initialBrush:BrushOptions={mode:"paint",size:100,effect:"ripple",angle:0,show:true};
type Props={ zh:boolean; options:BrushOptions; strokes:Stroke[]; change:(s:Stroke[])=>void };

export function Mask({options,zh,strokes,change}:Props) {
  const ref=useRef<HTMLCanvasElement>(null);
  const cursor=useRef<HTMLDivElement>(null);
  const stroke=useRef<Stroke|null>(null);
  useEffect(()=>{
    if(ref.current)rasterize(ref.current.getContext("2d")!,strokes);
  },[strokes]);
  function point(e:PointerEvent<HTMLCanvasElement>){
    const rect=e.currentTarget.getBoundingClientRect();
    const x=(e.clientX-rect.left)*width/rect.width, y=(e.clientY-rect.top)*height/rect.height;
    if(cursor.current){
      cursor.current.style.left=x/width*100+"%";
      cursor.current.style.top=y/height*100+"%";
      cursor.current.style.visibility="visible";
    }
    return {x,y};
  }
  function finish(e:PointerEvent<HTMLCanvasElement>){
    if(!stroke.current||!e.isPrimary)return;
    change([...strokes,stroke.current]);
    stroke.current=null;
    if(cursor.current)cursor.current.style.visibility="hidden";
  }
  return <>
    <canvas ref={ref} width={width} height={height} aria-label={zh?"画笔选区":"Motion mask"}
      className="absolute inset-0 w-full h-full touch-none cursor-none" style={{opacity:options.show ? .47 : 0}}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const at=point(e);
        stroke.current={points:[at],size:options.size,erase:options.mode==="erase"};
        dab(e.currentTarget.getContext("2d")!,stroke.current,at,at);
      }}
      onPointerMove={e=>{
        if(!e.isPrimary)return;
        const at=point(e),s=stroke.current;
        if(!s)return;
        dab(e.currentTarget.getContext("2d")!,s,s.points[s.points.length-1],at);
        s.points.push(at);
      }}
      onPointerUp={finish} onLostPointerCapture={finish}
      onPointerLeave={()=>{if(cursor.current)cursor.current.style.visibility="hidden";}}/>
    <div ref={cursor} className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow-[0_0_0_1px_#0009] aspect-square"
      style={{width:100*options.size/width+"%",visibility:"hidden"}}/>
  </>;
}

export function BrushControls({zh,options,strokes,change,set}:Props & { set:(v:BrushOptions)=>void }) {
  const t=(cn:string,en:string)=>zh?cn:en;
  return <div className="space-y-3">
    <p className="text-xs leading-relaxed text-zinc-300">{t(
      "先调整构图，再在预览里涂出要动的区域。选区固定在画面上，绿色标记不会导出。",
      "Frame your art first, then paint on the preview. The mask stays in place when you reframe. Green marks are never exported.")}</p>
    <div className={group}>
      <button className={pill} aria-pressed={options.mode==="paint"} onClick={()=>set({...options,mode:"paint",show:true})}><Brush size={14} className="inline"/> {t("画笔","Paint")}</button>
      <button className={pill} aria-pressed={options.mode==="erase"} onClick={()=>set({...options,mode:"erase",show:true})}><Eraser size={14} className="inline"/> {t("擦除","Erase")}</button>
      <button className={pill} aria-pressed={options.mode==="position"} onClick={()=>set({...options,mode:"position"})}>{t("移动构图","Reframe")}</button>
    </div>
    <div className="flex gap-3 items-center justify-between text-xs text-zinc-300">
      <label className="flex items-center gap-1"><input className="accent-emerald-300" type="checkbox" checked={options.show} disabled={options.mode==="position"}
        onChange={e=>set({...options,show:e.target.checked})}/>{t("显示选区","Show mask")}</label>
      <button disabled={!strokes.length} className="disabled:opacity-40" onClick={()=>change(strokes.slice(0,-1))}><Undo2 className="inline" size={13}/> {t("撤销","Undo")}</button>
      <button disabled={!strokes.length} className="disabled:opacity-40" onClick={()=>change([])}><RotateCcw className="inline" size={13}/> {t("清空","Clear")}</button>
    </div>
    <div className="grid grid-cols-2 gap-4 text-xs">
      <label>{t("笔刷大小","Brush size")} · {options.size}px
        <input aria-label={t("笔刷大小","Brush size")} className="w-full mt-2 block accent-emerald-300" type="range" min="12" max="300" step="4" value={options.size} onChange={e=>set({...options,size:+e.target.value})}/></label>
      <label>{t("方向","Direction")} · {options.angle}°
        <input aria-label={t("方向","Direction")} className="w-full mt-2 block accent-emerald-300" type="range" min="0" max="360" step="5" value={options.angle} onChange={e=>set({...options,angle:+e.target.value})}/></label>
    </div>
    <div className={group}>
      {(["drift","ripple","glow"] as const).map((effect,i)=><button key={effect} className={pill} aria-pressed={options.effect===effect} onClick={()=>set({...options,effect})}>
        {(zh?["漂移","波纹","微光"]:["Drift","Ripple","Glow"])[i]}</button>)}
    </div>
  </div>;
}
