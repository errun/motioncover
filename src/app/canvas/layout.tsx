import type { Metadata } from "next";
import { getRequestLocale } from "@/i18n/server";
import { withLocalePathname } from "@/i18n/routing";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.motioncover.app";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isZh = locale === "zh";

  return {
    title: isZh ? "在 Spotify 查看 Canvas" : "View Canvas on Spotify",
    robots: {
      index: false,
      follow: true,
    },
    alternates: {
      canonical: `${baseUrl}${withLocalePathname("/charts", locale)}`,
    },
  };
}

export default function CanvasLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
