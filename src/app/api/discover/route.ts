import { NextRequest } from "next/server";

type Match = { name: string; artist: string; url: string; trackId?: string };
type Claim = { mainsnak?: { datavalue?: { value?: string } } };

async function read<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": "MotionCover/1.0 (https://www.motioncover.app)" },
    signal: AbortSignal.timeout(3500), next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error("Catalog unavailable");
  return response.json();
}

async function wikidata(q: string, lang: string): Promise<Match[]> {
  const base = "https://www.wikidata.org/w/api.php?format=json&action=";
  const data = await read<{search: {id:string; label:string; description?:string}[]}>(
    base + "wbsearchentities&limit=6&language=" + lang + "&search=" + encodeURIComponent(q)
  );
  const entries = data.search.filter(e => /^Q\d+$/.test(e.id));
  if (!entries.length) return [];
  const detail = await read<{entities: Record<string, {claims?:{P2207?: Claim[]}}>}>(
    base + "wbgetentities&props=claims&ids=" + encodeURIComponent(entries.map(e => e.id).join("|"))
  );
  return entries.flatMap(e => {
    const id = detail.entities[e.id]?.claims?.P2207?.[0]?.mainsnak?.datavalue?.value;
    return id && /^[A-Za-z0-9]{22}$/.test(id) ? [{
      name: e.label, artist: e.description || "", trackId: id,
      url: "https://open.spotify.com/track/" + id,
    }] : [];
  });
}

// Only display metadata and store links. Never treat an Apple identifier as a Spotify identifier.
async function itunes(q: string, lang: string): Promise<Match[]> {
  const country = lang === "zh" ? "TW" : "US";
  const data = await read<{results: {trackName:string; artistName:string; trackViewUrl:string}[]}>(
    "https://itunes.apple.com/search?entity=song&limit=12&country=" + country + "&term=" + encodeURIComponent(q)
  );
  const seen = new Set<string>();
  return data.results.flatMap(t => {
    const key = t.trackName + "|" + t.artistName;
    if (!t.trackName || !t.artistName || !/^https:\/\/(music|itunes)\.apple\.com\//.test(t.trackViewUrl) || seen.has(key)) return [];
    seen.add(key);
    return [{ name: t.trackName, artist: t.artistName, url: t.trackViewUrl }];
  }).slice(0, 8);
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length > 140 || /https?:\/\/|spotify:/i.test(q)) return Response.json({ error: "Invalid query" }, { status: 400 });
  const lang = /[\u3400-\u9fff]/.test(q) ? "zh" : "en";
  const [wiki, apple] = await Promise.allSettled([wikidata(q, lang), itunes(q, lang)]);
  const partial = wiki.status === "rejected" || apple.status === "rejected";
  return Response.json({
    wiki: wiki.status === "fulfilled" ? wiki.value : [],
    apple: apple.status === "fulfilled" ? apple.value : [],
    partial,
  }, {headers: {"Cache-Control": partial ? "no-store" : "public, s-maxage=3600, stale-while-revalidate=86400"}});
}
