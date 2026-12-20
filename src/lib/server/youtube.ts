import { env } from '$env/dynamic/private';
import { takeQuota } from './db';

// Recherche de la vidéo d'une chanson avec l'API YouTube Data (gratuite : 10 000 unités par jour,
// une recherche en coûte 101). Sans clé, on colle le lien de la vidéo à la main.

const ID = /^[A-Za-z0-9_-]{11}$/;

/** Identifiant d'une vidéo à partir d'un lien YouTube (ou de l'identifiant lui-même). */
export function parseYoutubeId(input: string): string | null {
	const s = input.trim();
	if (ID.test(s)) return s;
	let url: URL;
	try {
		url = new URL(s);
	} catch {
		return null;
	}
	const host = url.hostname.replace(/^(www|m|music)\./, '');
	let id: string | null = null;
	if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
	else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
		id = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/)?.[1] ?? null;
	}
	return id && ID.test(id) ? id : null;
}

/** Durée ISO 8601 (PT3M41S) en secondes. */
export function isoDuration(iso: string): number {
	const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
	if (!m) return 0;
	return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

export function youtubeSearchAvailable(): boolean {
	return !!env.YOUTUBE_API_KEY;
}

/** La vidéo dont la durée colle le mieux à celle des paroles (les paroles en dépendent). */
export async function findVideo(title: string, artist: string, durationSec: number | null): Promise<string | null> {
	const key = env.YOUTUBE_API_KEY;
	if (!key || !takeQuota('youtube', Number(env.YOUTUBE_DAILY_LIMIT ?? 80))) return null;
	const search = new URL('https://www.googleapis.com/youtube/v3/search');
	search.search = new URLSearchParams({
		part: 'snippet',
		q: `${artist} ${title}`,
		type: 'video',
		videoEmbeddable: 'true',
		maxResults: '8',
		key
	}).toString();
	const found = await fetch(search, { signal: AbortSignal.timeout(10_000) });
	if (!found.ok) return null;
	const ids = ((await found.json()).items ?? []).map((i: { id: { videoId: string } }) => i.id.videoId) as string[];
	if (!ids.length) return null;
	if (!durationSec) return ids[0];

	const details = new URL('https://www.googleapis.com/youtube/v3/videos');
	details.search = new URLSearchParams({ part: 'contentDetails', id: ids.join(','), key }).toString();
	const res = await fetch(details, { signal: AbortSignal.timeout(10_000) });
	if (!res.ok) return ids[0];
	const items = ((await res.json()).items ?? []) as { id: string; contentDetails: { duration: string } }[];
	// À durée presque égale, on garde l'ordre de pertinence de YouTube.
	const ranked = items
		.map((v) => ({ id: v.id, gap: Math.abs(isoDuration(v.contentDetails.duration) - durationSec), rank: ids.indexOf(v.id) }))
		.sort((a, b) => (Math.abs(a.gap - b.gap) <= 2 ? a.rank - b.rank : a.gap - b.gap));
	return ranked[0]?.id ?? ids[0];
}
