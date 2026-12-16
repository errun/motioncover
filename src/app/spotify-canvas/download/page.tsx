import type { Metadata } from "next";
import TrackSearch from "@/components/TrackSearch";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getRequestLocale } from "@/i18n/server";
import { withLocalePathname } from "@/i18n/routing";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.motioncover.app";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isZh = locale === "zh";

  const title = isZh
    ? "如何查看 Spotify Canvas 与导出自己的视频"
    : "Spotify Canvas Download Guide · Watch or Create";
  const description = isZh
    ? "在 Spotify 中查看原版 Canvas，在 MotionCover 导出自己的循环视频。"
    : "View original videos in Spotify or make your own MP4 in MotionCover.";

  return {
    title,
    description,
    alternates: {
      canonical: `${baseUrl}${withLocalePathname("/spotify-canvas/download", locale)}`,
      languages: {
        en: `${baseUrl}/en/spotify-canvas/download`,
        "zh-CN": `${baseUrl}/zh/spotify-canvas/download`,
      },
    },
    openGraph: {
      title,
      description,
      url: `${baseUrl}${withLocalePathname("/spotify-canvas/download", locale)}`,
      siteName: "MotionCover",
      type: "article",
    },
  };
}

export default async function SpotifyCanvasDownloadGuidePage() {
  const locale = await getRequestLocale();
  const isZh = locale === "zh";

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-24 pb-12 px-4 max-w-3xl mx-auto w-full">
        <h1 className="text-3xl font-bold mb-4">{isZh ? "如何查看原版 Spotify Canvas？" : "Can I download a Spotify Canvas?"}</h1>
        <p className="leading-7 text-zinc-300 mb-6">{isZh ? "本站不提供歌手原版视频下载。搜索歌曲或粘贴歌曲链接，选择「在 Spotify 中打开」，然后在手机应用的「正在播放」页面查看。部分歌曲没有 Canvas。" : "Original videos are not available for download here. Search or paste a track link, open it in Spotify and check Now Playing on mobile. Some tracks have no Canvas."}</p>
        <TrackSearch />
        <Link className="block p-5 bg-zinc-900 rounded-2xl text-emerald-300" href={withLocalePathname("/spotify-canvas/maker", locale)}>
          {isZh ? "用自己的图片和音乐制作并下载 MP4" : "Create and download an MP4 with your own image and music"} →
        </Link>
      </main>
      <Footer />
    </div>
  );
}
