import { useEffect, useState } from "react";
import { encodeFrames, fps, brushBitrate } from "./encode";
import { readClip, release } from "./video";

type Access = "testing" | "ready" | "check" | "blocked";
const mp4 = 'video/mp4; codecs="avc1.420028"';

// The synthetic frame goes through the same AVC config and muxer as real exports.
// No user data, file picker, analytics event or network request is involved.
async function testExport(checker: boolean, signal: AbortSignal): Promise<Access> {
  const video = document.createElement("video");
  const readable = (type:string) => !!video.canPlayType?.(type);
  const h264 = readable(mp4);
  if (checker && !h264 && !["video/mp4","video/webm","video/quicktime"].some(readable)) return "blocked";
  if (!isSecureContext || !window.VideoFrame || !window.VideoEncoder?.isConfigSupported ||
      !document.createElement("canvas").getContext("2d") || (checker && !h264) ||
      (!checker && !window.createImageBitmap)) return "check";

  const blank = (ctx:CanvasRenderingContext2D) => ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
  const probe = (bitrate?: number) => encodeFrames(1/fps,null,0,signal,()=>{},blank,bitrate);
  const sample = await probe();
  signal.throwIfAborted();
  if (checker) {
    // Conversion requires a readable output for the verification step.
    const clip = await readClip(sample,signal);
    release(clip);
  } else {
    await probe(brushBitrate);
  }
  return "ready";
}

export function useCapability(checker:boolean) {
  const [access, setAccess] = useState<Access>("testing");
  useEffect(()=>{
    const job = new AbortController();
    const timer = window.setTimeout(()=>{
      job.abort();
      setAccess("check");
    },6000);
    testExport(checker,job.signal).catch(()=>"check" as const).then(result=>{
      clearTimeout(timer);
      if(!job.signal.aborted) setAccess(result);
    });
    return ()=>{clearTimeout(timer);job.abort();};
  },[checker]);
  return access;
}

export function Capability({access,zh,checker=false}:{access:Access;zh:boolean;checker?:boolean}) {
  const t=(cn:string,en:string)=>zh?cn:en;
  return <div data-access={access} role="status" className={access==="ready"?"sr-only":"mb-4 rounded-xl border border-amber-200/20 bg-amber-200/5 px-4 py-3 text-sm leading-6 text-amber-100"}>
    {access==="testing"?t("正在测试本机 H.264 导出能力…","Testing H.264 export on this device…"):
      access==="ready"?t("H.264 导出测试通过","H.264 export test passed"):
      <>
        <strong>{access==="blocked"?t("浏览器无法读取视频。","Video playback is unavailable."):
          checker?t("仅可检查视频。","Check only."):t("此设备无法制作 MP4。","MP4 creation is unavailable.")}</strong>{" "}
        {checker && access==="check" && t("仍可检查浏览器能播放的视频。","You can still inspect videos this browser can play. ")}
        {t("请用最新版桌面 Chrome 或 Edge 通过 HTTPS 打开，确保支持 H.264。",
          "For H.264 export, open this page over HTTPS in a current desktop Chrome or Edge with H.264 support.")}
        {!checker&&<> <a className="underline" href={`/${zh?"zh":"en"}/spotify-canvas/checker`}>{t("检查已有视频","Check an existing video")}</a></>}
      </>}
  </div>;
}
