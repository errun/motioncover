const measurement = "G-DT8NFE95MX";
const replay = "ztyjkmch8m";
const routes = ["", "about", "faq", "charts", "governors-ball-2026-lineup", "spotify-canvas",
  "spotify-canvas/download", "spotify-canvas/length", "spotify-canvas/dimensions",
  "spotify-canvas/maker", "spotify-canvas/checker", "canvas", "search", "random", "studio", "visualizer",
  "visualizer/cover-led", "visualizer/cover-25d", "visualizer/architect",
  "visualizer/cockpit", "visualizer/effects", "visualizer/parallax"];
type Action = "video_check" | "video_convert" | "brush_export" | "mp4" | "spotify_import" | "catalog_search" | "extra_catalogs" | "track_lookup" | "canvas_download" |
  "ai_cover" | "ai_layers" | "depth";
type Fields = {
  operation?: Action;
  media_type?: "audio" | "image" | "video";
  duration_ms?: number;
  result_type?: "empty" | "found" | "fallback" | "partial" | "valid" | "needs_fix";
  channel?: "email" | "form";
};
type EventName = "page_view" | "tool_opened" | "file_selected" | "file_parsed" | "file_failed" |
  "processing_started" | "processing_succeeded" | "processing_failed" | "processing_cancelled" |
  "result_edited" | "download_started" | "tool_reused" | "feedback_opened";
type Queue = ((...values: unknown[]) => void) & { q?: IArguments[] };
type MetricsWindow = Window & {
  dataLayer?: IArguments[];
  clarity?: Queue;
  "ga-disable-G-DT8NFE95MX"?: boolean;
};
const consentKey = "motioncover.stats.v1";
let active = false;
let previous = "";
let recording = false;
let initialized = false;
let lastEdit = -Infinity;

export function preference(): boolean | null {
  if (navigator.doNotTrack === "1" || ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)) return false;
  try {
    const value = localStorage.getItem(consentKey);
    return value === null ? null : value === "yes";
  } catch { return false; }
}

function page() {
  const [, locale, ...parts] = location.pathname.split("/");
  const path = parts.join("/");
  const slug = routes.includes(path) ? path : path.startsWith("artist/") ? "artist" : "other";
  const language = locale === "zh" ? "zh" : "en";
  const tool = slug.replaceAll("/", "_").replaceAll("-", "_") || "home";
  return { tool, site_language: language, page_title: "MotionCover | " + tool,
    page_location: location.origin + "/" + language + (slug ? "/" + slug : "") };
}

function referrer() {
  try { return new URL(document.referrer).origin + "/"; } catch { return ""; }
}

function script(url: string) {
  const element = document.createElement("script");
  element.async = true;
  element.referrerPolicy = "origin";
  element.src = url;
  document.head.appendChild(element);
}

function gtag(...args: unknown[]) {
  // The Google tag processes an Arguments object, not an array.
  // eslint-disable-next-line prefer-rest-params -- Google tag command queue requires IArguments
  if (args.length) ((window as MetricsWindow).dataLayer ??= []).push(arguments);
}

export function track(event: EventName, details: Fields = {}) {
  if (!active) return;
  if (event === "result_edited") {
    if (performance.now() - lastEdit < 1000) return;
    lastEdit = performance.now();
  }
  gtag("event", event, { send_to: measurement, ...page(), ...details });
}

export function pageView() {
  if (!active) return;
  const info = page();
  if (previous === info.page_location) return;
  gtag("set", { ...info, page_referrer: previous || referrer() });
  previous = info.page_location;
  track("page_view");
  if (/^(visualizer|spotify_canvas_checker|spotify_canvas_maker|search|canvas|studio)/.test(info.tool)) track("tool_opened");
}

function publicPage(url: URL) {
  return !url.search && !url.hash && /^\/(en|zh)(\/(faq|about|spotify-canvas(\/(length|dimensions|download))?))?$/.test(url.pathname);
}

// A recording must end at the document boundary before any private workspace or search.
function leavePublicPage(e: MouseEvent) {
  const link = e.target instanceof Element ? e.target.closest("a") : null;
  if (!link || link.target || !link.href || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const url = new URL(link.href);
  if (url.origin === location.origin && !publicPage(url)) {
    e.preventDefault();
    location.assign(url.href);
  }
}

export function activate() {
  if (initialized || preference() !== true) return;
  if (!["www.motioncover.app", "motioncover.app", "localhost"].includes(location.hostname)) return;
  initialized = active = true;
  (window as MetricsWindow)["ga-disable-G-DT8NFE95MX"] = false;
  gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied",
    ad_user_data: "denied", ad_personalization: "denied" });
  // Apply before js: the Google container can initialize a destination before config runs.
  const settings = { ...page(), page_referrer: referrer(), send_page_view: false,
    allow_google_signals: false, allow_ad_personalization_signals: false, cookie_domain: location.hostname,
    cookie_prefix: "motioncover" };
  gtag("set", settings);
  gtag("js", new Date());
  gtag("config", measurement, settings);
  if (location.hostname !== "localhost" && !document.querySelector('script[src^="https://www.googletagmanager.com/gtag/"]')) {
    script("https://www.googletagmanager.com/gtag/js?id=" + measurement);
  }
  pageView();
  if (!publicPage(new URL(location.href)) || /[?#]/.test(document.referrer)) return;
  recording = true;
  document.addEventListener("click", leavePublicPage, true);
  const w = window as MetricsWindow;
  // eslint-disable-next-line prefer-rest-params -- retain the Clarity bootstrap queue format
  w.clarity ??= function () { (w.clarity!.q ??= []).push(arguments); };
  w.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
  if (location.hostname !== "localhost") script("https://www.clarity.ms/tag/" + replay);
}

export function choose(value: boolean) {
  try { localStorage.setItem(consentKey, value ? "yes" : "no"); } catch { return; }
  if (value) return activate();
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith("motioncover.used.")) sessionStorage.removeItem(key);
    }
  } catch {}
  if (!active) return;
  active = false;
  const w = window as MetricsWindow;
  w["ga-disable-G-DT8NFE95MX"] = true;
  gtag("consent", "update", { analytics_storage: "denied" });
  w.clarity?.("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
  for (const cookie of document.cookie.split(";")) {
    const key = cookie.split("=")[0].trim();
    if (key.startsWith("motioncover_") || /^_cl(ck|sk)$/.test(key)) {
      for (const domain of ["", "; Domain=" + location.hostname, "; Domain=motioncover.app"]) {
        document.cookie = key + "=; Max-Age=0; Path=/" + domain;
      }
    }
  }
  // Never reload a workspace containing unsaved work.
  if (recording) location.reload();
  else { initialized = false; previous = ""; }
}

function timing(started: number) {
  return Math.round(performance.now() - started);
}

export function selectFile(media_type: "audio" | "image" | "video") {
  if (!active) return () => {};
  const start = performance.now();
  track("file_selected", { media_type });
  return (ok: boolean) => track(ok ? "file_parsed" : "file_failed", { media_type, duration_ms: timing(start) });
}

export function processStep(operation: Action) {
  const start = performance.now();
  const key = "motioncover.used." + page().tool + "." + operation;
  const measured = active;
  if (measured) {
    try { if (sessionStorage.getItem(key)) track("tool_reused", { operation }); } catch {}
    track("processing_started", { operation });
  }
  let done = false;
  return (status: "succeeded" | "failed" | "cancelled", result_type?: Fields["result_type"]) => {
    if (done || !measured || !active) return;
    done = true;
    track(("processing_" + status) as EventName, { operation, duration_ms: timing(start), result_type });
    if (status === "succeeded") {
      try { sessionStorage.setItem(key, "1"); } catch {}
    }
  };
}
