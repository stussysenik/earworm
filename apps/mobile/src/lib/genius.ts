import { normalize } from './match';

export interface GeniusFacts {
  geniusId: number;
  image: string | null;
  releaseDate: string | null;
  writers: string | null;
  producers: string | null;
  description: string | null;
}

const GENIUS = 'https://api.genius.com';
const token = process.env.EXPO_PUBLIC_GENIUS_CLIENT_ACCESS_TOKEN;

// Genius has no lyrics endpoint but is the best free metadata source for a song:
// release date, writers, producers, description, and a canonical link.
export async function fetchGeniusFacts(
  title: string,
  artist: string,
): Promise<GeniusFacts | null> {
  if (!token) return null;
  const cleanTitle = title.replace(/\s*[([].*$/, '').trim();
  const primaryArtist = artist.split(',')[0].trim();
  try {
    const search = await fetch(
      `${GENIUS}/search?q=${encodeURIComponent(`${cleanTitle} ${primaryArtist}`)}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
    );
    if (!search.ok) return null;
    const hits = ((await search.json()) as { response?: { hits?: unknown[] } }).response?.hits ?? [];
    const wanted = normalize(cleanTitle);
    const artistWanted = normalize(primaryArtist);
    const hit =
      (hits as Array<{ result: { id: number; title: string; primary_artist?: { name?: string } } }>).find(
        (candidate) =>
          normalize(candidate.result.title) === wanted &&
          normalize(candidate.result.primary_artist?.name ?? '').includes(artistWanted),
      ) ?? undefined;
    if (!hit) return null;

    const song = await fetch(
      `${GENIUS}/songs/${hit.result.id}?text_format=plain`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
    );
    if (!song.ok) return null;
    const data = ((await song.json()) as { response?: { song?: Record<string, unknown> } }).response?.song;
    if (!data) return null;
    const components = data.release_date_components as { year?: number; month?: number; day?: number } | undefined;
    const releaseDate = components?.year
      ? `${components.year}-${String(components.month ?? 1).padStart(2, '0')}-${String(components.day ?? 1).padStart(2, '0')}`
      : ((data.release_date_for_display as string) ?? null);
    const names = (key: string) =>
      (data[key] as Array<{ name?: string }> | undefined)
        ?.map((entry) => entry.name ?? '')
        .filter(Boolean)
        .join(', ') || null;
    const plainDescription = data.description as { plain?: string } | undefined;
    return {
      geniusId: data.id as number,
      image: (data.song_art_image_url as string) ?? null,
      releaseDate,
      writers: names('writer_artists'),
      producers: names('producer_artists'),
      description: plainDescription?.plain ? plainDescription.plain.slice(0, 1600) : null,
    };
  } catch {
    return null;
  }
}
