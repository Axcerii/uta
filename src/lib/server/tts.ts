import { env } from '$env/dynamic/private';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { takeQuota } from './db';

// Voix japonaise générée sur le serveur. Chaque vers n'est synthétisé qu'une fois, puis gardé en MP3
// (~15 Ko) à côté de la base.
// - « google » : Google Cloud Text-to-Speech, avec TTS_API_KEY (demande un compte de facturation).
// - « off » (par défaut) : pas de voix serveur, celle du navigateur est utilisée.

export function serverVoiceAvailable(): boolean {
	return (env.TTS_PROVIDER ?? '').toLowerCase() === 'google' && !!env.TTS_API_KEY && env.TTS_DISABLED !== '1';
}

async function googleSynthesize(text: string): Promise<Buffer> {
	const res = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env.TTS_API_KEY ?? '' },
		signal: AbortSignal.timeout(15_000),
		body: JSON.stringify({
			input: { text },
			voice: { languageCode: 'ja-JP', name: env.TTS_VOICE || 'ja-JP-Wavenet-B' },
			audioConfig: { audioEncoding: 'MP3', speakingRate: 0.9 }
		})
	});
	if (!res.ok) {
		const detail = (await res.text().catch(() => '')).match(/"message":\s*"([^"]{0,200})/)?.[1] ?? '';
		console.warn('[voix]', res.status, detail);
		throw new VoiceError(`La synthèse vocale a échoué (${res.status}).`);
	}
	const { audioContent } = (await res.json()) as { audioContent?: string };
	if (!audioContent) throw new VoiceError('Réponse de synthèse vide.');
	return Buffer.from(audioContent, 'base64');
}

function cacheDir(): string {
	return join(dirname(env.DATABASE_PATH || 'data/uta.db'), 'voix');
}

const file = (lineId: number) => join(cacheDir(), `${lineId}.mp3`);

export class VoiceError extends Error {}

/** MP3 du vers, depuis le cache ou synthétisé à la demande. */
export async function lineAudio(lineId: number, text: string): Promise<Buffer> {
	const cached = await readFile(file(lineId)).catch(() => null);
	if (cached) return cached;

	if (!serverVoiceAvailable()) throw new VoiceError('Voix du serveur non configurée.');
	const input = text.slice(0, 300);
	if (!takeQuota('tts', Number(env.TTS_DAILY_CHARS ?? 50_000), input.length)) {
		throw new VoiceError('Limite quotidienne de la voix atteinte.');
	}
	let audio: Buffer;
	try {
		audio = await googleSynthesize(input);
	} catch (e) {
		if (e instanceof VoiceError) throw e;
		console.warn('[voix]', e instanceof Error ? e.message : e);
		throw new VoiceError('La synthèse vocale a échoué.');
	}
	await mkdir(cacheDir(), { recursive: true });
	await writeFile(file(lineId), audio);
	return audio;
}

/** À appeler quand la lecture d'un vers change ou qu'il disparaît. */
export async function forgetAudio(lineIds: number[]) {
	await Promise.all(lineIds.map((id) => rm(file(id), { force: true })));
}
