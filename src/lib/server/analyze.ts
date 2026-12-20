import kuromoji from 'kuromoji';
import { toRomaji } from 'wanakana';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { containsKanji, joinRomaji, kataToHira, latinPunctuation, tokenRomaji, type Token } from '$lib/japanese';

// Découpe une ligne en mots et donne la lecture de chacun (dictionnaire IPADIC de kuromoji,
// installé avec le paquet : aucune API, rien à payer).

type Tokenizer = kuromoji.Tokenizer<kuromoji.IpadicFeatures>;
let tokenizer: Promise<Tokenizer> | null = null;

function getTokenizer(): Promise<Tokenizer> {
	if (!tokenizer) {
		const dicPath = join(dirname(createRequire(import.meta.url).resolve('kuromoji')), '..', 'dict');
		tokenizer = new Promise((resolve, reject) =>
			kuromoji.builder({ dicPath }).build((err, t) => (err ? reject(err) : resolve(t)))
		);
		tokenizer.catch(() => (tokenizer = null));
	}
	return tokenizer;
}

export type AnalyzedLine = {
	tokens: Token[];
	kana: string;
	/** Romaji tel qu'on le prononce (は particule = wa). */
	romaji: string;
	/** Romaji lettre à lettre (は = ha), accepté aussi comme réponse. */
	romajiLiteral: string;
};

export function buildLine(tokens: Token[], literal: Token[]): AnalyzedLine {
	return {
		tokens,
		kana: tokens.map((t) => t.kana || t.surface).join(''),
		romaji: joinRomaji(tokens),
		romajiLiteral: joinRomaji(literal)
	};
}

/**
 * Lectures données dans les paroles elles-mêmes : 磊々落々(らいらいらくらく) ou 運命（さだめ）.
 * Renvoie le texte sans les parenthèses et les morceaux, lus ou à analyser.
 */
export function splitRuby(text: string): { clean: string; parts: { text: string; reading?: string }[] } {
	const RUBY = /([\p{Script=Han}々〆ヶ]+)[（(]([\p{Script=Hiragana}\p{Script=Katakana}ー]+)[）)]/gu;
	const parts: { text: string; reading?: string }[] = [];
	let last = 0;
	for (const m of text.matchAll(RUBY)) {
		if (m.index > last) parts.push({ text: text.slice(last, m.index) });
		parts.push({ text: m[1], reading: kataToHira(m[2]) });
		last = m.index + m[0].length;
	}
	if (last < text.length) parts.push({ text: text.slice(last) });
	return { clean: parts.map((p) => p.text).join(''), parts };
}

export async function analyzeLine(text: string): Promise<AnalyzedLine> {
	const t = await getTokenizer();
	const tokens: Token[] = [];
	const literal: Token[] = [];
	let groupStart = -1;
	let groupKana = '';
	for (const part of splitRuby(text.normalize('NFKC')).parts) {
		if (part.reading) {
			const romaji = toRomaji(part.reading);
			groupStart = tokens.length;
			groupKana = part.reading;
			tokens.push({ surface: part.text, kana: part.reading, romaji, kanji: true });
			literal.push({ surface: part.text, kana: part.reading, romaji, kanji: false });
			continue;
		}
	for (const w of t.tokenize(part.text)) {
		const surface = w.surface_form;
		const isSymbol = w.pos === '記号' || !/[\p{L}\p{N}]/u.test(surface);
		if (isSymbol) {
			const romaji = latinPunctuation(surface).trim();
			tokens.push({ surface, kana: '', romaji, kanji: false });
			literal.push({ surface, kana: '', romaji, kanji: false });
			groupStart = -1;
			continue;
		}
		// Mot latin (« LOVE ») ou inconnu du dictionnaire : on le garde tel quel.
		const reading = w.reading && w.reading !== '*' ? kataToHira(w.reading) : null;
		const latin = /^[\p{Script=Latin}\p{N}'’]+$/u.test(surface);
		const kana = reading ?? (latin ? '' : kataToHira(surface));
		const particle = w.pos === '助詞';
		// Auxiliaires, て/で de liaison et verbes non autonomes (〜ている) font corps avec le mot d'avant.
		const prev = tokens[tokens.length - 1];
		const glue =
			groupStart >= 0 &&
			!!prev?.kana &&
			(w.pos === '助動詞' ||
				(particle && w.pos_detail_1 === '接続助詞' && /^[てでばたり]$/.test(surface)) ||
				(w.pos === '動詞' && (w.pos_detail_1 === '非自立' || w.pos_detail_1 === '接尾')));
		const romaji = latin ? surface.toLowerCase() : tokenRomaji(kana);
		if (glue && !latin) {
			// Le romaji du groupe se calcule d'un bloc, sinon le っ final se perd (走っ + て → hashitte).
			groupKana += kana;
			tokens[groupStart].romaji = literal[groupStart].romaji = toRomaji(groupKana);
			tokens.push({ surface, kana, romaji: '', kanji: containsKanji(surface), glue });
			literal.push({ surface, kana, romaji: '', kanji: false, glue });
			continue;
		}
		groupStart = tokens.length;
		groupKana = kana;
		tokens.push({ surface, kana, romaji: latin ? romaji : tokenRomaji(kana, particle), kanji: containsKanji(surface) });
		literal.push({ surface, kana, romaji, kanji: false });
	}
	}
	return buildLine(tokens, literal);
}

/** Relit une ligne dont la lecture a été corrigée à la main (saisie en kana ou en romaji). */
export function lineFromKana(kana: string): AnalyzedLine {
	const words = kana.trim().split(/\s+/).filter(Boolean);
	const tokens: Token[] = words.map((w) => ({ surface: w, kana: kataToHira(w), romaji: tokenRomaji(kataToHira(w), true), kanji: false }));
	const literal: Token[] = words.map((w) => ({ surface: w, kana: kataToHira(w), romaji: tokenRomaji(kataToHira(w)), kanji: false }));
	return { tokens: [], kana: words.join(''), romaji: joinRomaji(tokens), romajiLiteral: joinRomaji(literal) };
}
