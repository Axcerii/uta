import { env } from '$env/dynamic/private';
import { takeQuota } from './db';

// Traduction des paroles et vocabulaire par l'API Gemini (offre gratuite de Google AI Studio).
// Un seul appel par chanson, et un plafond d'appels par jour (GEMINI_DAILY_LIMIT) pour ne rien payer.

export type VocabEntry = { word: string; reading: string; meaning: string };
export type LineTranslation = { translation: string; vocab: VocabEntry[]; reading: string };

const LANG_NAMES: Record<string, string> = { fr: 'français', en: 'anglais' };

export function translationAvailable(): boolean {
	return !!env.GEMINI_API_KEY;
}

export function translationLang(): string {
	return env.TRANSLATION_LANG || 'fr';
}

export class QuotaError extends Error {}

export async function translateLines(
	song: { title: string; artist: string },
	lines: { text: string; kana: string }[]
): Promise<LineTranslation[] | null> {
	const apiKey = env.GEMINI_API_KEY;
	if (!apiKey || !lines.length) return null;
	if (!takeQuota('gemini', Number(env.GEMINI_DAILY_LIMIT ?? 40))) {
		throw new QuotaError('Limite quotidienne de traductions atteinte, réessaie demain.');
	}
	const lang = LANG_NAMES[translationLang()] ?? 'français';
	// Le modèle configuré, puis des alias stables si Google l'a retiré.
	const models = [...new Set([env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite'])];

	const prompt = [
		`Tu aides des francophones à apprendre le japonais avec la chanson « ${song.title} » de ${song.artist}.`,
		`Pour chaque ligne numérotée ci-dessous, donne :`,
		`- "translation" : une traduction naturelle en ${lang}, fidèle au sens, en tenant compte des lignes voisines ;`,
		`- "vocab" : les mots utiles à apprendre de la ligne (noms, verbes, adjectifs, expressions ; pas les particules seules),`,
		`  chacun avec "word" (tel qu'écrit dans la ligne), "reading" (en hiragana) et "meaning" (sens court en ${lang}). 0 à 5 mots.`,
		`- "reading" : toute la ligne lue en hiragana, mots séparés par des espaces, en suivant la lecture chantée`,
		`  (les mots en alphabet latin restent tels quels).`,
		`Réponds avec exactement ${lines.length} entrées, dans l'ordre, avec le champ "i" égal au numéro de la ligne.`,
		'',
		...lines.map((l, i) => `${i}. ${l.text}  （${l.kana}）`)
	].join('\n');

	const request = (model: string) => fetch(
		`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
			signal: AbortSignal.timeout(90_000),
			body: JSON.stringify({
				contents: [{ role: 'user', parts: [{ text: prompt }] }],
				generationConfig: {
					temperature: 0.3,
					responseMimeType: 'application/json',
					responseSchema: {
						type: 'ARRAY',
						items: {
							type: 'OBJECT',
							properties: {
								i: { type: 'INTEGER' },
								translation: { type: 'STRING' },
								reading: { type: 'STRING' },
								vocab: {
									type: 'ARRAY',
									items: {
										type: 'OBJECT',
										properties: {
											word: { type: 'STRING' },
											reading: { type: 'STRING' },
											meaning: { type: 'STRING' }
										},
										required: ['word', 'reading', 'meaning']
									}
								}
							},
							required: ['i', 'translation', 'reading', 'vocab']
						}
					}
				}
			})
		}
	);
	let res: Response | null = null;
	for (const model of models) {
		res = await request(model);
		if (res.status !== 404) break;
	}
	if (!res || !res.ok) {
		const detail = res ? ((await res.text().catch(() => '')).match(/"message":\s*"([^"]{0,200})/)?.[1] ?? '') : '';
		throw new Error(`Gemini a répondu ${res?.status ?? '?'}${detail ? ` : ${detail}` : ''}`);
	}
	const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
	const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
	return parseTranslation(text, lines.length);
}

/** Remet la réponse de l'IA dans l'ordre des lignes, en ignorant ce qui est mal formé. */
export function parseTranslation(text: string, count: number): LineTranslation[] {
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		throw new Error('Réponse de traduction illisible');
	}
	const out: LineTranslation[] = Array.from({ length: count }, () => ({ translation: '', vocab: [], reading: '' }));
	if (!Array.isArray(data)) return out;
	data.forEach((entry, pos) => {
		if (!entry || typeof entry !== 'object') return;
		const e = entry as Record<string, unknown>;
		const i = Number.isInteger(e.i) ? (e.i as number) : pos;
		if (i < 0 || i >= count) return;
		const vocab = Array.isArray(e.vocab)
			? e.vocab
					.filter((v): v is VocabEntry => !!v && typeof v.word === 'string' && typeof v.meaning === 'string')
					.slice(0, 6)
					.map((v) => ({ word: v.word.slice(0, 40), reading: String(v.reading ?? '').slice(0, 60), meaning: v.meaning.slice(0, 120) }))
			: [];
		out[i] = {
			translation: typeof e.translation === 'string' ? e.translation.slice(0, 500) : '',
			vocab,
			reading: typeof e.reading === 'string' ? e.reading.slice(0, 400) : ''
		};
	});
	return out;
}
