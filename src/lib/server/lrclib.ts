import { env } from '$env/dynamic/private';
import { hasJapanese } from '$lib/japanese';

// LRCLIB : base libre et gratuite de paroles horodatées ligne par ligne (https://lrclib.net).

// LRCLIB_URL ne sert qu'aux tests, pour viser un faux serveur.
const base = () => env.LRCLIB_URL || 'https://lrclib.net/api';
const HEADERS = { 'User-Agent': 'Uta/0.1 (jeu prive pour apprendre le japonais)' };

export type LrclibTrack = {
	id: number;
	trackName: string;
	artistName: string;
	albumName: string | null;
	duration: number | null;
	instrumental: boolean;
	plainLyrics: string | null;
	syncedLyrics: string | null;
};

async function call<T>(path: string): Promise<T> {
	const res = await fetch(base() + path, { headers: HEADERS, signal: AbortSignal.timeout(10_000) });
	if (res.status === 404) throw new Error('introuvable');
	if (!res.ok) throw new Error(`LRCLIB a répondu ${res.status}`);
	return (await res.json()) as T;
}

/** Recherche, limitée aux chansons dont les paroles horodatées sont en japonais. */
export async function searchTracks(query: string): Promise<LrclibTrack[]> {
	const results = await call<LrclibTrack[]>(`/search?q=${encodeURIComponent(query)}`);
	const seen = new Set<string>();
	return results.filter((t) => {
		if (t.instrumental || !t.syncedLyrics || !hasJapanese(t.syncedLyrics)) return false;
		// LRCLIB a souvent plusieurs fois la même chanson (album, single…) : une seule suffit.
		const key = `${t.trackName}|${t.artistName}`.toLowerCase();
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

export function getTrack(id: number): Promise<LrclibTrack> {
	return call<LrclibTrack>(`/get/${id}`);
}
