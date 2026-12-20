import { error } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { getSong, leaderboard } from '$lib/server/songs';

export const load = ({ params, locals }) => {
	requireUser(locals);
	const song = getSong(Number(params.id));
	if (!song) error(404, 'Chanson introuvable.');
	const lineCount = (db().prepare('SELECT COUNT(*) AS n FROM lines WHERE song_id = ?').get(song.id) as { n: number }).n;
	return { song, lineCount, leaderboard: leaderboard(song.id) };
};
