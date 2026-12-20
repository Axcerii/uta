import { error, redirect } from '@sveltejs/kit';
import { isLevel, isMode } from '$lib/game';
import { requireUser } from '$lib/server/auth';
import { getLines, getSong } from '$lib/server/songs';

export const load = ({ params, url, locals }) => {
	requireUser(locals);
	const song = getSong(Number(params.id));
	if (!song) error(404, 'Chanson introuvable.');
	const mode = url.searchParams.get('mode');
	const level = url.searchParams.get('niveau');
	if (!isMode(mode) || !isLevel(level)) redirect(303, `/chanson/${song.id}`);
	return { song, mode, level, lines: getLines(song.id) };
};
