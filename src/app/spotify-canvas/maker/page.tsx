import type { Metadata } from "next";
import Studio from "@/features/canvas-maker/Studio";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getRequestLocale } from "@/i18n/server";
import { withLocalePathname } from "@/i18n/routing";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.motioncover.app";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isZh = locale === "zh";

  const title = isZh
    ? "免费 Spotify Canvas 制作器 · 六款模板"
    : "Free Spotify Canvas Maker · 6 Animated Templates";
  const description = isZh
    ? "上传图片与音乐，使用六款免费模板或局部动态画笔制作 3–8 秒的竖屏循环视频，在浏览器本地导出 MP4。"
    : "Create a 3–8 second animated vertical MP4 from your own art and music with six free templates or a local motion brush. No uploads to a server.";

  return {
    title,
    description,
    alternates: {
      canonical: `${baseUrl}${withLocalePathname("/spotify-canvas/maker", locale)}`,
      languages: {
        en: `${baseUrl}/en/spotify-canvas/maker`,
        "zh-CN": `${baseUrl}/zh/spotify-canvas/maker`,
      },
    },
    openGraph: {
      title,
      description,
      url: `${baseUrl}${withLocalePathname("/spotify-canvas/maker", locale)}`,
      siteName: "MotionCover",
      type: "website",
    },
  };
}

export default async function SpotifyCanvasMakerPage() {
  const locale = await getRequestLocale();
  const isZh = locale === "zh";

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <Studio zh={isZh} />
      <Footer />
    </div>
  );
}
