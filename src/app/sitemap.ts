/**
 * sitemap.xml generation
 */

import { MetadataRoute } from "next";
import { withLocalePathname } from "@/i18n/routing";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.motioncover.app";

const ROUTES: string[] = [
  "/",
  "/spotify-canvas",
  "/spotify-canvas/dimensions",
  "/spotify-canvas/length",
  "/spotify-canvas/maker",
  "/spotify-canvas/checker",
  "/spotify-canvas/download",
  "/about",
  "/faq",
  "/charts",
  "/governors-ball-2026-lineup",
  "/visualizer/cover-led",
  "/visualizer/cover-25d",
  "/visualizer/architect",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  return ROUTES.flatMap((pathname): MetadataRoute.Sitemap => {
    const enUrl = `${baseUrl}${withLocalePathname(pathname, "en")}`;
    const zhUrl = `${baseUrl}${withLocalePathname(pathname, "zh")}`;

    const isHome = pathname === "/";
    const isSpotifyCanvas = pathname === "/spotify-canvas";

    return [enUrl, zhUrl].map((url): MetadataRoute.Sitemap[number] => ({
      url,
      lastModified: now,
      changeFrequency: isHome ? "weekly" : isSpotifyCanvas ? "weekly" : "monthly",
      priority: isHome ? 1 : isSpotifyCanvas ? 0.9 : 0.7,
      alternates: {
        languages: {
          en: enUrl,
          "zh-CN": zhUrl,
        },
      },
    }));
  });
}
