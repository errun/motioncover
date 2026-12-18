"use client";

import { processStep, selectFile, track } from "@/lib/metrics";

import { useEffect, useMemo, useRef, useState } from "react";
import Focus from "./Focus";
import { Capability, useCapability } from "./Capability";
import { Maximize2, Download, ImagePlus, Music2, Pause, Play, Check, X, Volume2, VolumeX } from "lucide-react";
import { ToolTabs, FrameControls, Pan, pill, group } from "./Tools";
import { centered, compose, type Framing } from "./framing";
import { brushLayer, type Stroke } from "./motion";
import { BrushControls, initialBrush, Mask } from "./Brush";
import { demo, paint, templates, type Scene } from "./paint";
import { decode, encode, envelope, width, height } from "./encode";

function Tile({scene}: {scene: Scene}) {
  const el = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (el.current) paint(el.current.getContext("2d")!,scene,.28);
  },[scene]);
  return <canvas ref={el} aria-hidden width={126} height={224} className="w-full h-[74px] object-cover"/>;
}

export default function Studio({zh}: {zh:boolean}) {
  const t = (cn:string,en:string) => zh ? cn : en;
  const access=useCapability(false);
  const enabled=access==="ready";
  const [focus,setFocus]=useState(false);
  const [aac,setAac]=useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const job = useRef<AbortController | null>(null);
  const [art, setArt] = useState<HTMLCanvasElement | null>(null);
  const [name,setName] = useState("");
  const [sound,setSound] = useState<AudioBuffer | null>(null);
  const [song,setSong] = useState("");
  const [seconds,setSeconds] = useState(8);
  const [start,setStart] = useState(0);
  const [strength,setStrength] = useState(65);
  const [frame,setFrame] = useState(centered);
  const [local,setLocal] = useState(false);
  const [brush,setBrush] = useState(initialBrush);
  const [strokes,setStrokes] = useState<Stroke[]>([]);
  const [preset,setPreset] = useState(0);
  const [playing,setPlaying] = useState(true);
  const [listen,setListen] = useState(false);
  const [include,setInclude] = useState(false);
  const [loading,setLoading] = useState(false);
  const [message,setMessage] = useState("");
  const [progress,setProgress] = useState<number | null>(null);
  const [result,setResult] = useState<{url:string;file:string} | null>(null);
  const busy = progress !== null;
  const pulse = useMemo(()=>envelope(sound,start,seconds),[sound,start,seconds]);
  const portrait = useMemo(()=>art && compose(art,frame,width,height),[art,frame]);
  const square = useMemo(()=>art && compose(art,frame,720,720),[art,frame]);
  const mask = useMemo(()=>local && portrait ? brushLayer(portrait,strokes,brush.effect,brush.angle) : null,
    [portrait,local,strokes,brush.effect,brush.angle]);
  const scene = useMemo(()=>square && portrait && ({
    art:square,portrait,fit:frame.fit,brush:mask,seconds,strength:strength/100,preset,pulse
  }),[square,portrait,frame.fit,mask,seconds,strength,preset,pulse]);
  const operation = local ? "brush_export" : "mp4";
  function reframe(value:Framing) { changed();setFrame(value); }
  function redraw(next:Stroke[]) { changed();setStrokes(next); }
  const brushProps={zh,strokes,options:brush,change:redraw};
  const maxSeconds = sound ? Math.min(8,Math.floor(sound.duration)) : 8;
  const lastStart = sound ? Math.max(0,Math.floor((sound.duration-seconds)*10)/10) : 0;
  const time = useRef(0);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(document.createElement("canvas").getContext("2d"))setArt(demo());
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    return ()=>{job.current?.abort(); void audioCtx.current?.close();};
  },[]);
  useEffect(()=>()=>{if(result)URL.revokeObjectURL(result.url);},[result]);
  useEffect(()=>{
    if (!scene || !canvas.current) return;
    const ctx = canvas.current.getContext("2d",{alpha:false})!;
    const begin = performance.now();
    const base = time.current % seconds;
    const ac = audioCtx.current;
    const source = ac && playing && listen && sound && !busy ? ac.createBufferSource() : null;
    if (source && ac) {
      source.buffer = sound; source.loop = true; source.loopStart = start;
      source.loopEnd = start + seconds; source.connect(ac.destination);
      source.start(0, start + base);
    }
    let raf = 0;
    let last = -100;
    function tick(now:number) {
      if (now - last >= 30) {
        last = now;
        const at = playing && !busy ? (base + (now - begin)/1000) % seconds : base;
        time.current = at;
        paint(ctx,scene!,at/seconds);
        if(bar.current)bar.current.style.width = (at/seconds)*100+"%";
      }
      if (playing && !busy) raf=requestAnimationFrame(tick);
    }
    tick(begin);
    return ()=>{cancelAnimationFrame(raf);source?.stop();source?.disconnect();};
  },[scene,playing,busy,seconds,sound,start,listen,focus]);

  function changed(edit = true) {
    if (edit && art) track("result_edited");
    setMessage(""); setResult(null);
  }
  async function load(file:File, image:boolean) {
    if(!enabled||loading||busy)return;
    changed(false); setLoading(true);
    const parsed = selectFile(image ? "image" : "audio");
    try {
      if (image) {
        if(!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size>25*1024*1024) throw Error();
        const bitmap = await createImageBitmap(file);
        try {
          const target = document.createElement("canvas");
          const scale = Math.min(1,2048/Math.max(bitmap.width,bitmap.height));
          target.width = Math.max(1,Math.round(bitmap.width*scale));
          target.height = Math.max(1,Math.round(bitmap.height*scale));
          target.getContext("2d")!.drawImage(bitmap,0,0,target.width,target.height);
          setArt(target);setName(file.name);
          setFrame(centered);setStrokes([]);setBrush(initialBrush);
        } finally {bitmap.close();}
      } else {
        if(file.size>50*1024*1024)throw Error();
        const decoded = await decode(file);
        if(decoded.duration<3)throw Error();
        const audioConfig={codec:"mp4a.40.2", numberOfChannels:Math.min(2,decoded.numberOfChannels),sampleRate:48000,bitrate:128000};
        let supported=false;
        try {supported=!!window.AudioData && !!(await window.AudioEncoder?.isConfigSupported(audioConfig))?.supported;} catch { /* silent export remains available */ }
        setAac(supported);
        setSong(file.name);setSound(decoded);setListen(false);setInclude(false);
        setSeconds(Math.min(seconds,Math.floor(decoded.duration)));setStart(0);
      }
      time.current=0;
      parsed(true);
    }catch{
      parsed(false);
      setMessage(image ? t("请选择有效的 JPG、PNG 或 WebP 图片，最大 25 MB。","Choose a valid JPG, PNG or WebP up to 25 MB.") :
        t("音频需至少 3 秒，最大 50 MB。请尝试 MP3 或 WAV。","Use a playable audio file of at least 3 seconds, up to 50 MB. Try MP3 or WAV."));
    }finally{setLoading(false);}
  }
  async function save() {
    if(!enabled || !scene || job.current || loading || mask?.empty)return;
    const controller = new AbortController();
    job.current=controller;
    const finish = processStep(operation);
    changed(false);setProgress(0);
    try {
      const blob=await encode(scene,include?sound:null,start,controller.signal,setProgress);
      controller.signal.throwIfAborted();
      const url=URL.createObjectURL(blob);
      const file="MotionCover-"+(local?brush.effect:templates[preset].id)+"-"+seconds+"s.mp4";
      setResult({url,file});
      finish("succeeded");
      const a=document.createElement("a");a.href=url;a.download=file;a.click();
      track("download_started", { operation });
    }catch(err) {
      finish(controller.signal.aborted ? "cancelled" : "failed");
      if(!controller.signal.aborted)setMessage(err instanceof Error && err.message==="audio" ?
        t("此浏览器无法编码 AAC，请取消勾选音轨。","AAC is unavailable. Uncheck audio export.") :
        t("无法编码 MP4。请使用支持 H.264 的新版 Chrome 或 Edge。","MP4 encoding failed. Try a current Chrome or Edge browser with H.264 support."));
    }finally{job.current=null;setProgress(null);}
  }
  const surface=<>
            <canvas ref={canvas} width={width} height={height} aria-label={t("动态预览","Loop preview")} className="h-full w-full"/>
            {enabled && art && !busy && !loading && (local && brush.mode!=="position"
              ? <Mask {...brushProps}/>
              : <Pan zh={zh} media={art} frame={frame} change={reframe} aspect={!local && [0,4,5].includes(preset)?1:9/16}/>)}
  </>;
  const action=(
          <div aria-live="polite" className={focus?"": "mt-4 max-sm:sticky max-sm:bottom-0 max-sm:z-30 max-sm:bg-[#17181e] max-sm:pl-9 max-sm:pt-2 max-sm:pb-[max(.5rem,env(safe-area-inset-bottom))]"}>
            {busy?<button className="w-full p-3 rounded-full bg-zinc-700" onClick={()=>job.current?.abort()}>{progress}% · {t("取消导出","Cancel export")}</button>:
            <button className="w-full rounded-full bg-emerald-300 text-black font-semibold p-3 flex gap-2 justify-center items-center hover:bg-emerald-200 disabled:opacity-50" disabled={!enabled||!art||loading||mask?.empty} onClick={save}>
              <Download size={18}/>{!enabled?t("导出不可用","Export unavailable"):loading?t("读取中…","Loading…"):mask?.empty?t("请先涂抹选区","Paint an area first"):t("导出 MP4","Export MP4")}
            </button>}
            {result && <a className="block break-all mt-3 text-sm text-emerald-300 underline text-center" onClick={()=>track("download_started", {operation})} href={result.url} download={result.file}>{t("再次下载","Download again")} · {result.file}</a>}
            {message && <p role="alert" className="mt-3 text-sm text-amber-200">{message}</p>}
          </div>
);
  const controls = "flex items-center gap-3 rounded-xl bg-white/[.045] border border-white/10 p-3 min-w-0 cursor-pointer hover:bg-white/10 focus-within:ring-2 focus-within:ring-emerald-300";
  return <main className="min-h-screen bg-[#0c0d11] px-4 pt-24 sm:pt-28 pb-24 text-white">
    <div className="mx-auto max-w-[1000px]">
      <ToolTabs zh={zh}/>
      <div className="flex items-center gap-3 mb-2">
        <h1 className="font-semibold tracking-tight text-2xl sm:text-4xl">{t("Spotify Canvas 制作器","Spotify Canvas Maker")}</h1>
        <span className="rounded-full px-2 py-1 bg-emerald-400/10 text-emerald-300 text-xs">{t("免费","Free")}</span>
      </div>
      <p className="text-sm text-zinc-400 mb-6">{t("仅使用你有权使用的素材。图片和音频留在浏览器中。","Use media you have rights to. Your files stay in this browser.")}</p>
      <Capability access={access} zh={zh}/>
      {focus&&<Focus zh={zh} close={()=>setFocus(false)} action={action} busy={busy}
        options={brush} set={setBrush} undo={()=>redraw(strokes.slice(0,-1))} empty={!strokes.length}
        playing={playing} toggle={()=>setPlaying(!playing)}>{surface}</Focus>}
      <div className="grid items-start gap-5 md:grid-cols-[minmax(270px,0.83fr)_1.17fr]">
        <section className={"rounded-3xl p-4 bg-[#17181e] border border-white/10 md:sticky md:top-24 "+
          (local?"max-md:sticky max-md:top-20 max-md:z-20 max-md:p-2 max-md:shadow-xl":"")}>
          <div className={"relative overflow-hidden rounded-2xl mx-auto max-h-[min(60vh,565px)] aspect-[9/16] "+
            (local?"max-md:max-h-[43dvh]":"max-md:max-h-[40vh]")}>
            {!focus&&surface}
            {!name && <span className="pointer-events-none absolute top-3 left-3 text-[11px] text-white bg-black/50 px-2 py-1 rounded-lg">{t("示例","Demo")}</span>}
          </div>
          <div className="flex gap-3 items-center mt-2 md:mt-4">
            <button className="p-2 bg-white/10 rounded-full" disabled={busy} aria-label={playing?t("暂停","Pause"):t("播放","Play")} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={16}/>:<Play size={16}/>}</button>
            <div className="flex-1 h-1 rounded-full bg-white/15 overflow-hidden"><div ref={bar} className="bg-emerald-300 h-full"/></div>
            <span className="text-xs tabular-nums text-zinc-300">{seconds}s</span>
            {local&&<button className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-300/15 text-emerald-200 text-sm"
              disabled={busy||loading||!enabled} onClick={()=>{if(brush.mode==="position")setBrush({...brush,mode:"paint",show:true});setFocus(true);}}>
              <Maximize2 size={16}/>{t("全屏编辑","Full screen")}</button>}
            {sound && <button aria-label={t("试听音乐","Monitor audio")} aria-pressed={listen} disabled={busy} onClick={async()=>{
              try {
                if(!listen){audioCtx.current ??= new AudioContext();await audioCtx.current.resume();setPlaying(true);}
                setListen(!listen);
              }catch{setMessage(t("无法播放音频。","Unable to play audio."));}
            }}>{listen?<Volume2 size={20}/>:<VolumeX size={20}/>}</button>}
          </div>
        </section>
        <section className="min-w-0 rounded-3xl p-4 sm:p-6 bg-[#17181e] border border-white/10">
          <fieldset disabled={!enabled||busy||loading} className="space-y-5 min-w-0 disabled:opacity-60">
            <div>
              <h2 className="text-sm font-semibold mb-3">{t("你的素材","Your media")}</h2>
              <div className="grid sm:grid-cols-2 gap-2">
                {[true,false].map(image=><label key={String(image)} className={controls}>
                  {image?<ImagePlus className="text-emerald-300 shrink-0" size={20}/>:<Music2 className="text-emerald-300 shrink-0" size={20}/>}
                  <span className="min-w-0"><span className="block text-sm">{image?t("选择图片","Choose image"):t("选择音乐","Choose music")}</span>
                    <span className="block truncate text-xs text-zinc-400 mt-1">{image?name||"JPG · PNG · WebP":song||t("可选 · 跟随节拍","Optional · beat sync")}</span></span>
                  <input className="sr-only" disabled={!enabled||(!image&&typeof window.OfflineAudioContext==="undefined")} type="file" accept={image?"image/jpeg,image/png,image/webp":"audio/*"} onChange={e=>{
                    const file=e.target.files?.[0];e.target.value="";if(file)void load(file,image);
                  }}/>
                </label>)}
              </div>
              {sound && <div className="mt-3 flex gap-3 text-xs items-center">
                <label className="flex-1">{t("音乐起点","Start")} · {start.toFixed(1)}s
                  <input className="block w-full accent-emerald-300" type="range" min="0" max={lastStart} step=".1" value={start} onChange={e=>{changed();setStart(+e.target.value);time.current=0;}}/>
                </label>
                <button className="p-2 inline-flex items-center gap-1" onClick={()=>{changed();setSound(null);setSong("");setStart(0);setListen(false);setInclude(false);}}><X size={14}/>{t("移除音乐","Remove audio")}</button>
              </div>}
            </div>
            <div className={group}>
              <button className={pill} aria-pressed={!local} onClick={()=>{changed();setLocal(false);}}>{t("六款模板","Templates")}</button>
              <button className={pill} aria-pressed={local} onClick={()=>{changed();setLocal(true);}}>{t("局部动态画笔","Motion brush")}</button>
            </div>
            {local?<BrushControls {...brushProps} set={value=>{
              if(value.effect!==brush.effect || value.angle!==brush.angle)changed();
              setBrush(value);
            }}/>:<div>
              <h2 className="text-sm font-semibold mb-3">{t("选择动效","Motion template")}</h2>
              <div className="grid grid-cols-3 gap-2">
                {templates.map((effect,i)=><button key={effect.id} data-template={effect.id} aria-pressed={preset===i}
                  className={"relative rounded-xl border-2 overflow-hidden text-[13px] transition hover:brightness-110 "+(preset===i?"border-emerald-300 bg-emerald-300/10 text-emerald-200":"border-transparent bg-white/5")}
                  onClick={()=>{changed();setPreset(i);}}>
                  {scene && <Tile scene={{...scene,preset:i}}/>}
                  <span className="block py-1.5">{zh?effect.zh:effect.en}</span>
                  {preset===i && <Check className="absolute right-1 top-1 bg-emerald-300 text-black rounded-full p-0.5" size={16}/>}
                </button>)}
              </div>
            </div>}
            <details open={!local} key={String(local)} className="space-y-4">
              <summary className="cursor-pointer text-sm font-semibold text-zinc-200">{t("高级参数 · 构图、时长和强度","Advanced · framing, duration & intensity")}</summary>
            <FrameControls zh={zh} frame={frame} change={reframe}/>
            <div className="grid grid-cols-2 gap-6 text-sm">
              <label>{t("时长","Duration")} · {seconds}s
                <input aria-label={t("时长","Duration")} className="mt-2 block w-full accent-emerald-300" type="range" min="3" max={maxSeconds} step="1" value={seconds} onChange={e=>{
                  changed();const v=+e.target.value;setSeconds(v);setStart(sound?Math.min(start,Math.floor((sound.duration-v)*10)/10):0);
                }}/>
              </label>
              <label>{t("动效强度","Intensity")} · {strength}%
                <input aria-label={t("动效强度","Intensity")} className="mt-2 block w-full accent-emerald-300" type="range" min="10" max="100" value={strength} onChange={e=>{changed();setStrength(+e.target.value);}}/>
              </label>
            </div>
            </details>
            {sound&&!aac&&<p className="text-xs text-amber-200">{t("不支持 AAC 编码。仍可跟随节拍并导出无声视频。","AAC encoding is unavailable. Beat sync and silent export still work.")}</p>}
            {sound && aac && <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" className="accent-emerald-300" checked={include} onChange={e=>{changed();setInclude(e.target.checked);}}/>
              {t("同时导出音轨（分享用）","Include audio for social sharing")}
            </label>}
            <p className="text-xs text-zinc-400">9:16 · 594 × 1056 · 30 fps · {include?"H.264 + AAC":t("无声循环","Silent loop")}</p>
          </fieldset>
          {!focus&&action}
        </section>
      </div>
      <section className="mt-7 text-sm text-zinc-400 leading-6">
        <h2 className="font-semibold text-white mb-1">{t("如何发布到 Spotify？","How to publish to Spotify")}</h2>
        {t("导出无声循环后，在 Spotify for Artists 中选择你管理的歌曲，添加 Canvas 并上传 MP4。", "Export a silent loop. In Spotify for Artists, choose a track you manage, select Add Canvas and upload your MP4.")}
        {" "}<a className="underline" target="_blank" rel="noreferrer" href="https://support.spotify.com/in-en/artists/article/canvas-guidelines/">{t("查看官方规范","Official guidelines")}</a>
      </section>
    </div>
  </main>;
}
