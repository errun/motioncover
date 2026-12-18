"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Clapperboard, Download, Pause, Play, Upload, X } from "lucide-react";
import { processStep, selectFile, track } from "@/lib/metrics";
import { Capability, useCapability } from "./Capability";
import { width, height } from "./encode";
import { centered, drawFrame, type Framing } from "./framing";
import { convert, inspect, readClip, release, seek, sourceTime, type Clip, type Trim } from "./video";
import { FrameControls, group, Pan, pill, ToolTabs } from "./Tools";

const initial:Trim={seconds:8,start:0,reverse:false};

export default function VideoStudio({zh}:{zh:boolean}) {
  const t=(cn:string,en:string)=>zh?cn:en;
  const access=useCapability(true);
  const canExport=access==="ready";
  const [join,setJoin]=useState(false);
  const [clip,setClip]=useState<Clip|null>(null);
  const [name,setName]=useState("");
  const [frame,setFrame]=useState(centered);
  const [trim,setTrim]=useState(initial);
  const [playing,setPlaying]=useState(false);
  const [position,setPosition]=useState(0);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [progress,setProgress]=useState<number|null>(null);
  const [result,setResult]=useState("");
  const controller=useRef<AbortController|null>(null);
  const preview=useRef<HTMLCanvasElement>(null);
  const fileInput=useRef<HTMLInputElement>(null);
  const busy=progress!==null;
  const checks=clip && inspect(clip);
  const ok=checks && Object.values(checks).every(Boolean);
  const maxStart=clip?Math.max(0,Math.floor((clip.duration-trim.seconds)*100)/100):0;
  const disabled=loading||busy||access==="testing"||access==="blocked";
  const decodeError=t("无法解码该视频，请换用当前浏览器支持的 MP4（H.264）文件。","Cannot decode this video. Try an H.264 MP4 supported by your browser.");
  useEffect(()=>()=>controller.current?.abort(),[]);
  useEffect(()=>()=>{ if(clip) release(clip); },[clip]);
  useEffect(()=>()=>{ if(result) URL.revokeObjectURL(result); },[result]);

  const [playbackStart,setPlaybackStart]=useState(0);
  const seekPosition=playing?playbackStart:position;
  useEffect(()=>{
    const ctx=preview.current?.getContext("2d");
    if(!ctx || !clip || disabled) return;
    const abort=new AbortController();
    let timer=0;
    const begin=performance.now();
    const render=async()=>{
      const elapsed=(performance.now()-begin)/1000;
      const edge=.8/trim.seconds;
      const fraction=join?1-edge+(elapsed%1.6)/trim.seconds:
        playing?(seekPosition+elapsed/trim.seconds)%1:seekPosition;
      const at=fraction%1;
      try {
        await seek(clip,sourceTime(clip,trim,at),abort.signal);
        if(abort.signal.aborted)return;
        drawFrame(ctx,clip.media,frame,width,height);
        if(playing) {
          setPosition(at);
          timer=requestAnimationFrame(render);
        }
      } catch {
        if(!abort.signal.aborted){ setPlaying(false); setError(decodeError); }
      }
    };
    void render();
    return ()=>{abort.abort();cancelAnimationFrame(timer);};
  },[clip,disabled,frame,trim,playing,join,seekPosition,decodeError]);

  function edit() {
    track("result_edited");
    setJoin(false);setPlaying(false); setError("");setResult("");
  }
  function reframe(f:Framing) { edit();setFrame(f); }
  function update(changes:Partial<Trim>) {
    if (!clip) return;
    edit();
    const next={...trim,...changes};
    next.start=Math.min(next.start,Math.max(0,Math.floor((clip.duration-next.seconds)*100)/100));
    setTrim(next);setPosition(0);
  }

  async function load(file:File) {
    if (disabled || controller.current) return;
    setJoin(false);
    const job=new AbortController();
    controller.current=job;
    setLoading(true);setError("");setResult("");setPlaying(false);setClip(null);
    const parsed=selectFile("video");
    const finish=processStep("video_check");
    try {
      const next=await readClip(file,job.signal);
      if(job.signal.aborted){release(next);return;}
      setClip(next);setName(file.name);setFrame(centered);setPosition(0);
      setTrim({...initial,seconds:Math.min(8,Math.max(3,Math.floor(next.duration*10)/10)),reverse:next.duration<3});
      parsed(true);
      finish("succeeded",Object.values(inspect(next)).every(Boolean)?"valid":"needs_fix");
    } catch {
      if(!job.signal.aborted){parsed(false);finish("failed");setError(decodeError);}
    } finally {controller.current=null;setLoading(false);}
  }

  async function save() {
    if (!clip || !canExport || controller.current) return;
    const job=new AbortController();
    controller.current=job;
    setJoin(false);setPlaying(false);setProgress(0);setError("");setResult("");
    const finish=processStep("video_convert");
    try {
      const blob=await convert(clip,trim,frame,job.signal,setProgress);
      job.signal.throwIfAborted();
      const url=URL.createObjectURL(blob);
      setResult(url);finish("succeeded");
      const a=document.createElement("a");
      a.href=url;a.download="MotionCover-Canvas.mp4";a.click();
      track("download_started",{operation:"video_convert"});
    } catch(e) {
      finish(job.signal.aborted?"cancelled":"failed");
      if(!job.signal.aborted){
        const reason=e instanceof Error?e.message:"";
        setError(reason==="verify"?t("导出复检未通过，未下载。请尝试不同的时长。","Output failed verification. Try another length."):
          reason==="decode"?decodeError:t("MP4 编码失败，请使用新版 Chrome 或 Edge。","Encoding failed. Try the latest Chrome or Edge."));
      }
    } finally {controller.current=null;setProgress(null);}
  }

  const upload=<input ref={fileInput} type="file" className="sr-only" disabled={disabled}
    aria-label={t("选择视频","Choose video")} accept="video/*,.mov,.mp4,.webm"
    onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void load(f);}}/>;
  return <main className="min-h-screen bg-[#0c0d11] px-4 pt-24 sm:pt-28 pb-24 text-white">
    <div className="mx-auto max-w-[1000px]">
      <ToolTabs zh={zh} video/>
      <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight">{t("Spotify Canvas 视频检查与转换","Spotify Canvas Checker & Converter")}</h1>
      <p className="text-sm text-zinc-400 mt-2 mb-6">{canExport?t("检查格式与尺寸，截取 3–8 秒，导出无声 MP4。视频只在此浏览器中处理。","Check the file, trim a 3–8 second loop and export a silent MP4. Your video stays on this device."):t("在本机检查视频规格，文件不会上传。","Check video specs locally. Your file stays on this device.")}</p>
      <Capability access={access} zh={zh} checker/>
      {upload}
      {!clip||!checks?<button type="button" disabled={disabled} onClick={()=>fileInput.current?.click()}
        onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)void load(f);}}
        className="w-full rounded-3xl min-h-72 flex flex-col items-center justify-center p-8 gap-3 border border-dashed border-emerald-300/45 bg-gradient-to-br from-emerald-300/10 to-zinc-900 hover:border-emerald-300">
        <Clapperboard size={36} className="text-emerald-300"/>
        <strong className="text-lg">{loading?t("正在检查…","Checking…"):t("将视频拖到这里","Drop a video here")}</strong>
        <span className="text-zinc-400 text-sm">{t("MP4、MOV 或 WebM，需浏览器支持解码","MP4, MOV or WebM with a browser-supported codec")}</span>
        <span className="rounded-full px-5 py-2.5 bg-emerald-300 text-black font-semibold mt-3 flex gap-2 items-center"><Upload size={16}/>{t("选择本地视频","Select video")}</span>
      </button>:
      <div className="grid md:grid-cols-[minmax(270px,.83fr)_1.17fr] gap-5 items-start">
        <section className="md:sticky md:top-24 p-4 bg-[#17181e] rounded-3xl border border-white/10">
          <div className="relative overflow-hidden rounded-2xl aspect-[9/16] max-h-[min(60vh,565px)] max-md:max-h-[38vh] mx-auto">
            <canvas ref={preview} width={width} height={height} className="w-full h-full" aria-label={t("成片预览","Output preview")}/>
            {canExport&&!disabled&&<Pan zh={zh} media={clip.media} frame={frame} change={reframe}/>}
          </div>
          <div className="mt-4 flex gap-3 items-center">
            <button type="button" disabled={disabled} aria-label={playing?t("暂停","Pause"):t("循环预览","Preview loop")} className="rounded-full bg-white/10 p-2.5" onClick={()=>{setJoin(false);setPlaybackStart(position);setPlaying(!playing);}}>{playing?<Pause size={16}/>:<Play size={16}/>}</button>
            <input aria-label={t("预览位置","Preview position")} className="min-w-0 flex-1 accent-emerald-300" type="range" min={0} max={.999} step={.001} disabled={disabled} value={position}
              onChange={e=>{setJoin(false);setPlaying(false);setPosition(+e.target.value);}}/>
            <span className="tabular-nums text-xs">{(trim.seconds*position).toFixed(1)} / {trim.seconds}s</span>
          </div>
          {canExport && <button type="button" aria-pressed={playing&&join} disabled={disabled}
            className={pill+" mt-2 w-full border border-white/10"}
            onClick={()=>{setJoin(!(join&&playing));setPlaying(!(join&&playing));}}>
            {join&&playing?t("停止衔接预览","Stop join preview"):t("预览首尾衔接","Preview loop join")}
          </button>}
          {canExport && <p className="mt-1 text-center text-xs text-zinc-400">{t("循环查看末尾和开头各 0.8 秒","Compare the last and first 0.8 seconds on repeat")}</p>}
        </section>
        <section className="p-4 sm:p-6 bg-[#17181e] border border-white/10 min-w-0 rounded-3xl">
          <div className="flex gap-3 items-center mb-4">
            <div className="flex-1 min-w-0"><div className="truncate text-sm font-medium">{name}</div>
              <p className="text-xs mt-1 text-zinc-400">{clip.w} × {clip.h} · {clip.duration.toFixed(3)}s · {clip.format}</p>
            </div>
            <button disabled={disabled} type="button" className="text-emerald-300 text-xs" onClick={()=>fileInput.current?.click()}>{t("换视频","Replace")}</button>
            <button disabled={disabled} type="button" aria-label={t("移除视频","Remove video")} onClick={()=>{edit();setClip(null);}}><X size={16}/></button>
          </div>
          <section aria-live="polite" data-valid={String(ok)} className="rounded-2xl bg-black/20 p-4 text-xs">
            <h2 className={"mb-3 font-semibold text-sm "+(ok?"text-emerald-300":"text-amber-200")}>{ok?t("原视频通过 4 项规格检查","Source passes all 4 checks"):t("原视频需要调整","Source needs adjustments")}</h2>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              {([["mp4","MP4"],["duration",t("时长 3–8 秒","3–8 seconds")],["ratio",t("竖屏 9:16","Vertical 9:16")],["height",t("高 720–1080 px","720–1080 px tall")]] as const).map(([key,label])=>{
                const Icon=checks[key]?Check:CircleAlert;
                return <li key={key} data-check={key} data-pass={String(checks[key])} className="flex items-center gap-1.5">
                  <Icon size={15} className={checks[key]?"text-emerald-300":"text-amber-200"}/>{label}
                  <span className="sr-only">{checks[key]?t("符合","Pass"):t("需修复","Fix")}</span></li>;
              })}
            </ul>
          </section>
          {canExport && <>
          <fieldset disabled={disabled} className="mt-5 space-y-4 min-w-0 disabled:opacity-60">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <label>{t("截取起点","Start")} · {trim.start.toFixed(2)}s
                <input type="range" aria-label={t("截取起点","Start")} value={trim.start} min={0} max={maxStart} step={.01} className="w-full block accent-emerald-300 mt-2"
                  disabled={!maxStart} onChange={e=>update({start:+e.target.value})}/></label>
              <label>{t("导出时长","Duration")} · {trim.seconds}s
                <input type="range" aria-label={t("导出时长","Duration")} value={trim.seconds} min={3} max={8} step={.1} className="w-full block accent-emerald-300 mt-2"
                  onChange={e=>update({seconds:+e.target.value})}/></label>
            </div>
            {clip.duration>8&&<p className="text-xs text-amber-100">{t("长片默认取前 8 秒。导出前请核对截取起点和下方区间。","Long clip: the first 8 seconds are selected by default. Check the start and range before exporting.")}</p>}
            <div className={group}>
              {[false,true].map(reverse=><button key={String(reverse)} type="button" className={pill}
                aria-pressed={trim.reverse===reverse} onClick={()=>update({reverse})}>
                {reverse?t("无缝往返","Seamless bounce"):t("正常播放","Forward")}</button>)}
            </div>
            <p className="text-xs text-zinc-400">{t("取原片","Source")} {trim.start.toFixed(2)}–{Math.min(trim.start+trim.seconds,clip.duration).toFixed(2)}s
              {trim.reverse?t(" · 正放再倒放，适合动作或镜头摇移，会改变速度"," · Plays out and back. Good for motion, but changes speed."):trim.seconds>clip.duration?t(" · 减速适配时长"," · Slowed to fit"):t(" · 按原顺序播放，首尾差异大时试试往返"," · Original order. Try bounce if the join jumps.")}</p>
            <FrameControls zh={zh} frame={frame} change={reframe}/>
          </fieldset>
          <div className="mt-5 text-xs text-zinc-400 mb-3">MP4 · 594 × 1056 · 30 fps · {t("静音","Muted")}</div>
          <div className="max-sm:sticky max-sm:bottom-0 max-sm:z-30 max-sm:bg-[#17181e] max-sm:py-2 max-sm:pl-9 max-sm:pb-[max(.5rem,env(safe-area-inset-bottom))]">
          {busy?<button className="w-full p-3 rounded-full bg-zinc-700" onClick={()=>controller.current?.abort()}>{progress}% · {t("取消导出","Cancel export")}</button>:
            <button type="button" className="w-full p-3 rounded-full bg-emerald-300 text-black font-semibold flex justify-center items-center gap-2 hover:bg-emerald-200" disabled={disabled} onClick={save}>
              <Download size={18}/>{ok?t("导出 MP4","Export MP4"):t("一键修复并下载","Fix & download MP4")}</button>}
          </div>
          {result && <div role="status" className="text-emerald-300 text-sm mt-3 text-center">{t("导出复检通过","Export verified")} · <a className="underline" href={result} download="MotionCover-Canvas.mp4" onClick={()=>track("download_started",{operation:"video_convert"})}>{t("再次下载","Download again")}</a></div>}
          </>}
        </section>
      </div>}
      {error&&<p role="alert" className="mt-3 text-amber-200 text-sm">{error}</p>}
      <div className="text-zinc-400 text-sm mt-7 leading-relaxed">
        <h2 className="text-white font-semibold mb-1">{t("如何修复尺寸或时长？","How do I fix the ratio or duration?")}</h2>
        {t("默认居中裁切，长片截取前 8 秒，短于 3 秒的片段自动往返。只使用你有权使用的视频。本地检查不保证平台接收。","By default, we center-crop long videos to the first 8 seconds and loop short clips under 3 seconds back and forth. Use only videos you have rights to. Local checks cannot guarantee acceptance.")}
        {" "}<a className="underline" target="_blank" rel="noreferrer" href="https://support.spotify.com/ws/artists/article/fix-spotify-canvas-upload-error/">{t("Spotify 上传说明","Spotify upload help")}</a>
      </div>
    </div>
  </main>;
}
