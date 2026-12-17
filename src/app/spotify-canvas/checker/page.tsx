import type { Metadata } from "next";
import VideoStudio from "@/features/canvas-maker/VideoStudio";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getRequestLocale } from "@/i18n/server";
import { withLocalePathname } from "@/i18n/routing";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.motioncover.app";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isZh = locale === "zh";

  const title = isZh
    ? "Spotify Canvas 视频检查与转换 · 免费修复尺寸"
    : "Spotify Canvas Checker & Video Converter · Free";
  const description = isZh
    ? "在浏览器中检查视频格式、时长、比例和尺寸。裁切 9:16 竖屏，生成 3–8 秒无声 MP4。"
    : "Check your Spotify Canvas, fix a wrong ratio, trim video to 3–8 seconds and export a silent 9:16 MP4. Free, with no server uploads.";

  return {
    title,
    description,
    alternates: {
      canonical: `${baseUrl}${withLocalePathname("/spotify-canvas/checker", locale)}`,
      languages: {
        en: `${baseUrl}/en/spotify-canvas/checker`,
        "zh-CN": `${baseUrl}/zh/spotify-canvas/checker`,
      },
    },
    openGraph: {
      title,
      description,
      url: `${baseUrl}${withLocalePathname("/spotify-canvas/checker", locale)}`,
      siteName: "MotionCover",
      type: "website",
    },
  };
}

export default async function SpotifyCanvasCheckerPage() {
  const locale = await getRequestLocale();
  const isZh = locale === "zh";

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <VideoStudio zh={isZh} />
      <Footer />
    </div>
  );
}
