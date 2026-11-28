// Place search with the MapTiler Geocoding API, used to recognise the start place people type.
// Without VITE_MAPTILER_KEY it returns nothing and the app falls back to the known start towns.

const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined;
export const canGeocode = !!KEY;

export interface FoundPlace { name: string; label: string; lon: number; lat: number }

/** Towns, villages and districts matching the text, biased towards Brno (most people start nearby). */
export async function geocode(text: string, lang: string, signal?: AbortSignal, limit = 5): Promise<FoundPlace[]> {
  const q = text.trim();
  if (!KEY || q.length < 2) return [];
  const params = new URLSearchParams({
    key: KEY, limit: String(limit), language: [...new Set([lang, 'en'])].join(','), proximity: '16.61,49.2',
    types: 'municipality,municipal_district,locality,neighbourhood,place,postal_code',
  });
  const r = await fetch(`https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?${params}`, { signal });
  if (!r.ok) return [];
  const json = (await r.json()) as { features?: { place_name?: string; text?: string; center?: [number, number] }[] };
  return (json.features ?? []).filter((f) => f.center && f.place_name).map((f) => ({
    // Store a short name ("Líšeň, Brno"), show the full one in suggestions.
    name: f.place_name!.split(',').slice(0, 2).join(',').trim().slice(0, 120),
    label: f.place_name!,
    lon: f.center![0],
    lat: f.center![1],
  }));
}
