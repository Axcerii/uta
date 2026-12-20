import { error, redirect } from '@sveltejs/kit';
import { isLevel, isMode } from '$lib/game';
import { requireUser } from '$lib/server/auth';
import { getLines, getSong } from '$lib/server/songs';
import { serverVoiceAvailable } from '$lib/server/tts';

export const load = ({ params, url, locals }) => {
	requireUser(locals);
	const song = getSong(Number(params.id));
	if (!song) error(404, 'Chanson introuvable.');
	const mode = url.searchParams.get('mode');
	const level = url.searchParams.get('niveau');
	if (!isMode(mode) || !isLevel(level)) redirect(303, `/chanson/${song.id}`);
	const all = getLines(song.id);
	// Extrait : vers de départ (compté à partir de 1) et nombre de vers, toute la chanson par défaut.
	const start = Math.min(Math.max(1, Number(url.searchParams.get('debut')) || 1), all.length) - 1;
	const count = Math.max(1, Number(url.searchParams.get('nombre')) || all.length);
	const lines = all.slice(start, start + count);
	return { song, mode, level, lines, start, total: all.length, full: lines.length === all.length, serverVoice: serverVoiceAvailable() };
};
