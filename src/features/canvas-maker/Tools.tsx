import Link from "next/link";
import { Clapperboard, Image as Art, RotateCcw } from "lucide-react";
import { useRef, type PointerEvent } from "react";
import { centered, moveFocus, type Framing } from "./framing";

type I18n = { zh: boolean };
export const pill = "rounded-lg flex-1 py-2 px-2 text-xs font-medium text-zinc-300 hover:bg-white/10 aria-pressed:bg-emerald-300/15 aria-pressed:text-emerald-200 disabled:opacity-40";
export const group = "flex gap-1 p-1 rounded-xl border border-white/10 bg-black/25";

export function ToolTabs({zh,video=false}:{video?:boolean} & I18n) {
  return <nav aria-label={zh?"Canvas 工具":"Canvas tools"} className={group+" mb-5 max-w-md"}>
    {[false,true].map((item)=>{
      const active=item===video;
      const Icon=item?Clapperboard:Art;
      return <Link key={String(item)} aria-current={active?"page":undefined}
        href={"/"+(zh?"zh":"en")+"/spotify-canvas/"+(item?"checker":"maker")}
        className={"flex-1 flex justify-center items-center gap-1.5 rounded-lg text-xs sm:text-sm font-semibold py-2.5 px-1 sm:px-2.5 "+
          (active?"text-emerald-200 bg-emerald-300/15":"text-zinc-300 hover:bg-white/10")}>
        <Icon size={16}/>{item?(zh?"检查与转换视频":"Check & convert video"):(zh?"制作动态封面":"Animate artwork")}
      </Link>;
    })}
  </nav>;
}

type FrameProps = { frame:Framing; change:(f:Framing)=>void } & I18n;
export function FrameControls({zh,frame,change}:FrameProps) {
  return <div className="space-y-2">
    <div className="flex items-center justify-between text-sm">
      <strong>{zh?"画面构图":"Framing"}</strong>
      <button type="button" className="flex items-center gap-1 text-xs text-zinc-300 hover:text-white py-1" onClick={()=>change(centered)}>
        <RotateCcw size={13}/>{zh?"重置构图":"Reset framing"}
      </button>
    </div>
    <div className={group}>
      <button type="button" className={pill} aria-pressed={!frame.fit} onClick={()=>change({...frame,fit:false})}>{zh?"铺满画面":"Fill frame"}</button>
      <button type="button" className={pill} aria-pressed={frame.fit} onClick={()=>change({...centered,fit:true})}>{zh?"保留完整画面":"Fit entire image"}</button>
    </div>
    <div className="flex gap-3 text-xs items-center">
      {(!frame.fit ? ["zoom","x","y"] as const : ["x","y"] as const).map(k=>{
        const title=k==="zoom"?(zh?"画面缩放":"Scale"):k==="x"?(zh?"横向位置":"Horizontal"):(zh?"纵向位置":"Vertical");
        const n=Math.round(frame[k]*100);
        return <label key={k} className="flex-1 min-w-0 text-zinc-300">{title} · {n}%
          <input aria-label={title} className="accent-emerald-300 w-full block mt-1.5" type="range"
            min={k==="zoom"?100:0} max={k==="zoom"?300:100} value={n} onChange={e=>change({...frame,[k]:+e.target.value/100})}/>
        </label>;
      })}
    </div>
    <p className="text-xs text-zinc-400">{frame.fit?(zh?"整张素材会保留在画面内，空白处用暗化背景填充。":"Keep every edge visible against a dimmed backdrop."):
      (zh?"拖动预览调整位置。放大后可移动的范围更大。":"Drag the preview to reframe. Zoom in for more room to pan.")}</p>
  </div>;
}

export function Pan({media,frame,change,zh,aspect=9/16}:FrameProps & {
  media:HTMLCanvasElement|HTMLVideoElement; aspect?:number;
}) {
  const drag=useRef<{x:number;y:number;frame:Framing}|null>(null);
  function start(e:PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button!==0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current={x:e.clientX,y:e.clientY,frame};
  }
  return <div aria-hidden title={zh?"拖动构图":"Drag to reframe"} className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none"
    onPointerDown={start} onLostPointerCapture={()=>{drag.current=null;}} onPointerMove={e=>{
      if(!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId))return;
      const r=e.currentTarget.getBoundingClientRect(), d=drag.current;
      change(moveFocus(media,d.frame,(e.clientX-d.x)/r.width,(e.clientY-d.y)/r.height,aspect));
    }}/>;
}
