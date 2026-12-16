"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageSquare, X } from "lucide-react";
import { activate, choose, pageView, preference, track } from "@/lib/metrics";

const form = "https://docs.google.com/forms/d/e/1FAIpQLScm-3K8AS54AvKcCQvVEN1SQSPIb3PVSP_JPDE7_Ms6P9oZ5Q/viewform";

export default function SiteControls() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const zh = path === "/zh" || path.startsWith("/zh/");
  const t = (cn: string, en: string) => zh ? cn : en;

  useEffect(() => {
    function sync() {
      const pref = preference();
      setConsent(pref);
      if (pref) activate();
      if (pref === false) choose(false);
      setReady(true);
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  useEffect(() => { pageView(); }, [path]);

  function update(value: boolean) {
    choose(value);
    setConsent(preference());
    setOpen(false);
  }

  if (!ready) return null;
  const title = t("反馈与隐私", "Feedback & privacy");
  const first = consent === null && !open;
  const button = "rounded-full py-2 px-3 font-medium border border-white/25 hover:border-emerald-300";
  return (
    <aside aria-label={title} data-clarity-mask="true"
      className="fixed z-[70] bottom-3 left-3 max-w-[calc(100vw-1.5rem)] text-white text-xs">
      {open || first ? (
        <div className="w-80 max-w-full rounded-2xl bg-zinc-950/95 p-4 shadow-xl border border-white/20 leading-relaxed max-h-[75dvh] overflow-auto">
          <div className="flex items-center justify-between gap-2 mb-1">
            <strong className="text-sm">{first ? t("允许使用统计吗？", "Allow analytics?") : title}</strong>
            {first ? <button className="underline" onClick={() => setOpen(true)}>{t("反馈", "Feedback")}</button> :
              <button className="p-1" aria-label={t("关闭", "Close")} onClick={() => setOpen(false)}><X size={16}/></button>}
          </div>
          {open && <div className="mb-3 pb-3 border-b border-white/15 flex flex-col items-start gap-2">
            <a href={form} target="_blank" rel="noopener noreferrer" className="text-emerald-300 underline text-sm"
              onClick={() => track("feedback_opened", { channel: "form" })}>
              {t("填写意见反馈（Google 表单）", "Send feedback via Google Forms")} ↗
            </a>
            <a href="mailto:contact@rayvision.fun?subject=MotionCover" className="underline"
              onClick={() => track("feedback_opened", { channel: "email" })}>contact@rayvision.fun</a>
            <span>{t("请勿提交私人资料或文件。", "Please omit personal details and files.")}</span>
          </div>}
          <p className="text-zinc-300 mb-3">{t(
            "同意后，Google Analytics 使用 Cookie 统计访问与操作，Clarity 在部分公开介绍页记录已遮蔽的操作。可随时关闭，不影响使用。",
            "With your permission, Google Analytics uses cookies to measure visits and actions. Clarity records masked sessions on selected public pages. You can opt out anytime."
          )}</p>
          {open && <p className="mb-2">{t("使用统计", "Analytics")} · {consent ? t("已开启", "On") : t("已关闭", "Off")}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button className={button} onClick={() => update(false)}>{t("不允许", "Decline")}</button>
            <button className={button} onClick={() => update(true)}>{t("允许统计", "Allow analytics")}</button>
          </div>
        </div>
      ) : <button className="inline-flex items-center gap-1.5 rounded-full py-2.5 px-3 border border-white/20 bg-zinc-950/90 shadow-md hover:text-emerald-300"
        onClick={() => setOpen(true)} title={title} aria-label={title}>
        <MessageSquare size={16}/><span className="hidden sm:inline">{title}</span>
      </button>}
    </aside>
  );
}
