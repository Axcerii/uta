import { fail, redirect } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { searchTracks, type LrclibTrack } from '$lib/server/lrclib';
import { RateLimiter } from '$lib/server/ratelimit';
import { importFromLrclib, SongError } from '$lib/server/songs';
import { QuotaError, translationAvailable } from '$lib/server/translate';
import { youtubeSearchAvailable } from '$lib/server/youtube';

const searches = new RateLimiter(30, 60_000);
const imports = new RateLimiter(10, 60 * 60_000);

export const load = async ({ url, locals }) => {
	const user = requireUser(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 120);
	let results: (Pick<LrclibTrack, 'id' | 'trackName' | 'artistName' | 'albumName' | 'duration'> & {
		songId: number | null;
		lines: number;
	})[] = [];
	let error = '';
	if (q) {
		if (!searches.take(String(user.id))) error = 'Trop de recherches, souffle une minute.';
		else {
			try {
				const found = await searchTracks(q);
				const known = db().prepare('SELECT id FROM songs WHERE lrclib_id = ?');
				results = found.slice(0, 30).map((t) => ({
					id: t.id,
					trackName: t.trackName,
					artistName: t.artistName,
					albumName: t.albumName,
					duration: t.duration,
					lines: (t.syncedLyrics ?? '').split('\n').filter((l) => l.trim()).length,
					songId: (known.get(t.id) as { id: number } | undefined)?.id ?? null
				}));
			} catch {
				error = 'La base de paroles ne répond pas, réessaie dans un instant.';
			}
		}
	}
	return { q, results, error, translation: translationAvailable(), youtube: youtubeSearchAvailable() };
};

export const actions = {
	default: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = Number((await request.formData()).get('lrclib_id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Chanson invalide.' });
		if (!imports.take(String(user.id))) return fail(429, { error: 'Tu as ajouté beaucoup de chansons, attends un peu.' });
		let songId: number;
		try {
			songId = await importFromLrclib(id, user.id);
		} catch (e) {
			if (e instanceof SongError || e instanceof QuotaError) return fail(400, { error: e.message });
			console.error('[import]', e);
			return fail(500, { error: 'La préparation de la chanson a échoué.' });
		}
		redirect(303, `/chanson/${songId}`);
	}
};
