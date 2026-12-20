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
	const body = (await request.json().catch(() => null)) as { mode?: unknown; level?: unknown; answers?: unknown; start?: unknown } | null;
	if (!body || !isMode(body.mode) || !isLevel(body.level) || !Array.isArray(body.answers)) error(400, 'Partie invalide.');
	const answers = body.answers as unknown[];
	const all = getLines(song.id);
	const start = Number.isInteger(body.start) ? (body.start as number) : 0;
	if (start < 0 || start >= all.length || !answers.length) error(400, 'Partie invalide.');
	const lines = all.slice(start, start + answers.length);
	if (answers.length !== lines.length) error(400, 'Il manque des réponses.');
	// Un extrait est noté mais n'entre pas au classement : seule la chanson entière compte.
	const full = lines.length === all.length;

	const accuracies = lines.map((l, i) => accuracy(String(answers[i] ?? '').slice(0, 500), l.romaji, l.romajiLiteral));
	const result = songResult(accuracies, body.mode, body.level);
	if (!full) return Response.json({ ...result, ranked: false });
	recordScore(user.id, song.id, body.mode, body.level, result.score, result.precision);
	const best = db()
		.prepare('SELECT best_score, best_precision FROM scores WHERE user_id = ? AND song_id = ? AND mode = ? AND level = ?')
		.get(user.id, song.id, body.mode, body.level) as { best_score: number; best_precision: number };
	return Response.json({ ...result, ranked: true, best: best.best_score, bestPrecision: best.best_precision });
};
