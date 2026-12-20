import { error } from '@sveltejs/kit';
import { isLevel, isMode, songResult } from '$lib/game';
import { accuracy } from '$lib/japanese';
import { requireUser } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { getLines, getSong, recordScore } from '$lib/server/songs';

// Fin de partie : le serveur recalcule la précision de chaque réponse lui-même avant d'enregistrer.
export const POST = async ({ params, request, locals }) => {
	const user = requireUser(locals);
	const song = getSong(Number(params.id));
	if (!song) error(404, 'Chanson introuvable.');
	const body = (await request.json().catch(() => null)) as { mode?: unknown; level?: unknown; answers?: unknown } | null;
	if (!body || !isMode(body.mode) || !isLevel(body.level) || !Array.isArray(body.answers)) error(400, 'Partie invalide.');
	const answers = body.answers as unknown[];
	const lines = getLines(song.id);
	if (answers.length !== lines.length) error(400, 'Il manque des réponses.');

	const accuracies = lines.map((l, i) => accuracy(String(answers[i] ?? '').slice(0, 500), l.romaji, l.romajiLiteral));
	const result = songResult(accuracies, body.mode, body.level);
	recordScore(user.id, song.id, body.mode, body.level, result.score, result.precision);
	const best = db()
		.prepare('SELECT best_score, best_precision FROM scores WHERE user_id = ? AND song_id = ? AND mode = ? AND level = ?')
		.get(user.id, song.id, body.mode, body.level) as { best_score: number; best_precision: number };
	return Response.json({ ...result, best: best.best_score, bestPrecision: best.best_precision });
};
