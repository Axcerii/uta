import { error } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { RateLimiter } from '$lib/server/ratelimit';
import { lineAudio, VoiceError } from '$lib/server/tts';

const limiter = new RateLimiter(120, 60_000);

// MP3 d'un vers, lu par la voix japonaise du serveur.
export const GET = async ({ params, locals }) => {
	const user = requireUser(locals);
	const line = db().prepare('SELECT id, kana, text FROM lines WHERE id = ?').get(Number(params.line)) as
		| { id: number; kana: string; text: string }
		| undefined;
	if (!line) error(404, 'Vers introuvable.');
	if (!limiter.take(String(user.id))) error(429, 'Trop de demandes.');
	try {
		// La lecture en kana : c'est elle que le joueur doit retrouver, et la voix ne se trompe pas de kanji.
		const audio = await lineAudio(line.id, line.kana || line.text);
		return new Response(new Uint8Array(audio), {
			headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' }
		});
	} catch (e) {
		error(e instanceof VoiceError ? 503 : 500, e instanceof VoiceError ? e.message : 'Voix indisponible.');
	}
};
