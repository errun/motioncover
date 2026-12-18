import { useEffect, useRef, useState, type ReactNode } from "react";
import { Brush, Eraser, Hand, Eye, EyeOff, Pause, Play, Undo2, X } from "lucide-react";
import type { BrushOptions } from "./Brush";

type Props = {
  zh:boolean; close:()=>void; children:ReactNode; action:ReactNode;
  busy:boolean; options:BrushOptions; set:(o:BrushOptions)=>void; undo:()=>void;
  empty:boolean; playing:boolean; toggle:()=>void;
};

// Zoom only the editor viewport. The image, painted mask and output coordinates stay aligned.
export default function Focus({zh,close,children,action,busy,options,set,undo,empty,playing,toggle}:Props){
  const t=(cn:string,en:string)=>zh?cn:en;
  const dialog=useRef<HTMLDialogElement>(null);
  const view=useRef<HTMLDivElement>(null);
  const drag=useRef<{x:number;y:number}|null>(null);
  const [zoom,setZoom]=useState(1);
  const [hand,setHand]=useState(false);
  const centre=useRef({x:.5,y:.5});
  useEffect(()=>{
    const d=dialog.current!;
    const style=document.body.style, old=style.overflow;
    d.showModal();
    style.overflow="hidden";
    return ()=>{style.overflow=old;d.close();};
  },[]);
  useEffect(()=>{
    const v=view.current!;
    v.scrollLeft=v.scrollWidth*centre.current.x-v.clientWidth/2;
    v.scrollTop=v.scrollHeight*centre.current.y-v.clientHeight/2;
  },[zoom]);
  function magnify(z:number){
    const v=view.current!;
    centre.current={x:(v.scrollLeft+v.clientWidth/2)/v.scrollWidth,y:(v.scrollTop+v.clientHeight/2)/v.scrollHeight};
    setZoom(z);
    if(z===1)setHand(false);
  }
  const icon="grid place-items-center rounded-xl h-10 min-w-9 flex-1 text-xs disabled:opacity-30 aria-pressed:text-emerald-200 aria-pressed:bg-emerald-300/15 hover:bg-white/10";
  return <dialog ref={dialog} data-clarity-mask="true" aria-label={t("全屏画笔","Full-screen brush")}
    onCancel={e=>{e.preventDefault();close();}}
    className="fixed inset-0 m-0 max-h-none max-w-none w-screen h-dvh text-white bg-[#0c0d11] p-0">
    <div className="flex flex-col h-full pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <header className="flex items-center gap-1 px-3 py-1 bg-[#17181e]">
        <button className={icon} aria-label={t("退出全屏","Exit full screen")} onClick={close}><X size={20}/></button>
        {[1,1.5,2].map(z=><button key={z} className={icon} aria-pressed={zoom===z} onClick={()=>magnify(z)}>{z}×</button>)}
        <button className={icon} onClick={toggle} disabled={busy} aria-label={playing?t("暂停","Pause"):t("播放","Play")}>{playing?<Pause size={18}/>:<Play size={18}/>}</button>
      </header>
      <div ref={view} className="flex-1 min-h-0 overflow-auto overscroll-contain [container-type:size]">
        <div className="grid min-h-full min-w-full w-max place-items-center">
          <div className="relative aspect-[9/16] overflow-hidden" style={{width:`calc(min(100cqw,56.25cqh) * ${zoom})`}}>
            {children}
            {hand&&<div className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
              aria-label={t("拖动查看画布","Pan zoomed view")}
              onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY};}}
              onPointerMove={e=>{
                if(!drag.current||!e.currentTarget.hasPointerCapture(e.pointerId))return;
                view.current?.scrollBy(drag.current.x-e.clientX,drag.current.y-e.clientY);
                drag.current={x:e.clientX,y:e.clientY};
              }} onLostPointerCapture={()=>{drag.current=null;}}/>}
          </div>
        </div>
      </div>
      <div className="shrink-0 bg-[#17181e] px-3 py-1 max-h-[44dvh] overflow-auto">
        <fieldset disabled={busy} className="flex gap-1 items-center max-w-lg mx-auto">
          <button className={icon} aria-label={t("画笔","Paint")} aria-pressed={!hand&&options.mode==="paint"} onClick={()=>{setHand(false);set({...options,mode:"paint",show:true});}}><Brush size={18}/></button>
          <button className={icon} aria-label={t("擦除","Erase")} aria-pressed={!hand&&options.mode==="erase"} onClick={()=>{setHand(false);set({...options,mode:"erase",show:true});}}><Eraser size={18}/></button>
          <button className={icon} disabled={zoom===1} aria-label={t("平移视图","Pan view")} aria-pressed={hand} onClick={()=>setHand(!hand)}><Hand size={18}/></button>
          <button className={icon} aria-label={t("撤销","Undo")} disabled={empty} onClick={undo}><Undo2 size={18}/></button>
          <button className={icon} aria-label={t("显示选区","Show mask")} aria-pressed={options.show} onClick={()=>set({...options,show:!options.show})}>{options.show?<Eye size={18}/>:<EyeOff size={18}/>}</button>
        </fieldset>
        <div className="mx-auto flex max-w-lg gap-3 items-center pb-1">
          <label className="min-w-0 flex-1 text-xs text-zinc-300">{hand?t("拖动移位，点画笔继续","Pan, then tap the brush"):t("笔刷大小","Brush size")+" · "+options.size+"px"}
            <input type="range" aria-label={t("笔刷大小","Brush size")} min={12} max={300} step={4} disabled={busy||hand}
              className="block h-6 w-full accent-emerald-300" value={options.size} onChange={e=>set({...options,size:+e.target.value})}/>
          </label>
          <div className="w-[52%] text-sm">{action}</div>
        </div>
      </div>
    </div>
  </dialog>;
}
