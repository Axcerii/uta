import { error, fail, redirect } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { correctLineReading, getLines, getSong, retranslate, SongError } from '$lib/server/songs';
import { QuotaError, translationAvailable } from '$lib/server/translate';
import { forgetAudio } from '$lib/server/tts';
import { findVideo, parseYoutubeId, youtubeSearchAvailable } from '$lib/server/youtube';

function song(params: { id: string }) {
	const s = getSong(Number(params.id));
	if (!s) error(404, 'Chanson introuvable.');
	return s;
}

export const load = ({ params, locals }) => {
	const user = requireUser(locals);
	const s = song(params);
	return {
		song: s,
		lines: getLines(s.id),
		isAdmin: user.isAdmin,
		translation: translationAvailable(),
		youtubeSearch: youtubeSearchAvailable()
	};
};

export const actions = {
	video: async ({ params, request, locals }) => {
		requireUser(locals);
		const s = song(params);
		const form = await request.formData();
		const raw = String(form.get('youtube') ?? '').trim();
		const offset = Math.round(Number(form.get('offset') ?? 0) * 1000);
		if (!Number.isFinite(offset) || Math.abs(offset) > 120_000) return fail(400, { error: 'Décalage invalide (± 120 s).' });
		const id = raw ? parseYoutubeId(raw) : null;
		if (raw && !id) return fail(400, { error: 'Lien YouTube non reconnu.' });
		db().prepare('UPDATE songs SET youtube_id = ?, offset_ms = ? WHERE id = ?').run(id, offset, s.id);
		return { ok: 'Vidéo enregistrée.' };
	},
	findVideo: async ({ params, locals }) => {
		requireUser(locals);
		const s = song(params);
		const id = await findVideo(s.title, s.artist, s.duration).catch(() => null);
		if (!id) return fail(400, { error: 'Aucune vidéo trouvée (ou limite du jour atteinte).' });
		db().prepare('UPDATE songs SET youtube_id = ? WHERE id = ?').run(id, s.id);
		return { ok: 'Vidéo trouvée.' };
	},
	retranslate: async ({ params, locals }) => {
		requireUser(locals);
		const s = song(params);
		try {
			await retranslate(s.id);
		} catch (e) {
			if (e instanceof SongError || e instanceof QuotaError) return fail(400, { error: e.message });
			console.error('[traduction]', e);
			return fail(500, { error: 'La traduction a échoué.' });
		}
		return { ok: 'Chanson retraduite.' };
	},
	line: async ({ params, request, locals }) => {
		requireUser(locals);
		const s = song(params);
		const form = await request.formData();
		const lineId = Number(form.get('line'));
		const kana = String(form.get('kana') ?? '').trim().slice(0, 300);
		const translation = String(form.get('translation') ?? '').trim().slice(0, 500);
		const line = getLines(s.id).find((l) => l.id === lineId);
		if (!line) return fail(400, { error: 'Ligne introuvable.' });
		if (kana && kana.replace(/\s+/g, '') !== line.kana) correctLineReading(line.id, kana);
		db().prepare('UPDATE lines SET translation = ? WHERE id = ?').run(translation || null, line.id);
		return { ok: `Vers ${line.idx + 1} corrigé.` };
	},
	delete: async ({ params, locals }) => {
		const user = requireUser(locals);
		if (!user.isAdmin) error(403, 'Réservé à l’admin.');
		const s = song(params);
		const ids = getLines(s.id).map((l) => l.id);
		db().prepare('DELETE FROM songs WHERE id = ?').run(s.id);
		await forgetAudio(ids);
		redirect(303, '/');
	}
};
