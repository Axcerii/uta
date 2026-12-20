import { toHiragana, toRomaji, isKana, isKanji } from 'wanakana';

/** Un mot d'une ligne : ce qui est écrit, sa lecture en hiragana et sa lecture en romaji. */
export type Token = {
	surface: string;
	/** Lecture en hiragana ; vide pour la ponctuation. */
	kana: string;
	romaji: string;
	/** Vrai si le mot contient au moins un kanji (il reçoit des furigana). */
	kanji: boolean;
	/** Collé au mot précédent en romaji (terminaisons : 見た → mita, 食べて → tabete). */
	glue?: boolean;
};

const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff66-\uff9f]/;

/** Vrai si le texte contient au moins un kana ou un kanji. */
export function hasJapanese(text: string): boolean {
	return JAPANESE.test(text);
}

export function containsKanji(text: string): boolean {
	return [...text].some((c) => isKanji(c));
}

/** Katakana → hiragana, le reste tel quel. */
export function kataToHira(text: string): string {
	return text.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/**
 * Forme de comparaison d'une ligne en romaji : on repasse par les kana pour que « si » et « shi »,
 * « tu » et « tsu », « nn » et « n » se valent, puis on gomme ce qui ne s'entend pas (ponctuation,
 * espaces) et les voyelles longues, qu'on écrit de mille façons (ou, oo, ō, ô).
 */
export function canonical(text: string): string {
	let s = text.normalize('NFKC').toLowerCase();
	s = s.replace(/[āâ]/g, 'aa').replace(/[īî]/g, 'ii').replace(/[ūû]/g, 'uu').replace(/[ēê]/g, 'ee').replace(/[ōô]/g, 'ou');
	// La ponctuation tombe avant la conversion : toHiragana la traduirait en ponctuation japonaise.
	s = s.replace(/[^\p{L}\p{N}ー]+/gu, '');
	s = toRomaji(toHiragana(kataToHira(s)));
	s = s.replace(/[^a-z0-9]/g, '');
	s = s.replace(/ou/g, 'o').replace(/oo+/g, 'o').replace(/uu+/g, 'u').replace(/aa+/g, 'a').replace(/ii+/g, 'i').replace(/ee+/g, 'e');
	return s;
}

/** Distance d'édition (insertions, suppressions, substitutions). */
export function levenshtein(a: string, b: string): number {
	if (a === b) return 0;
	if (!a.length) return b.length;
	if (!b.length) return a.length;
	let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const cur = [i];
		for (let j = 1; j <= b.length; j++) {
			cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		}
		prev = cur;
	}
	return prev[b.length];
}

/** Précision d'une réponse, de 0 à 1, contre une ou plusieurs formes acceptées. */
export function accuracy(answer: string, ...targets: string[]): number {
	const a = canonical(answer);
	let best = 0;
	for (const target of targets) {
		const t = canonical(target);
		if (!t.length) return 1;
		best = Math.max(best, 1 - levenshtein(a, t) / Math.max(t.length, a.length));
	}
	return Math.max(0, best);
}

/** Romaji d'un mot en kana. Les particules は, へ, を se disent « wa », « e », « o ». */
export function tokenRomaji(kana: string, particle = false): string {
	if (particle) {
		if (kana === 'は') return 'wa';
		if (kana === 'へ') return 'e';
		if (kana === 'を') return 'o';
	}
	return toRomaji(kana);
}

/** Recolle les romaji des mots : un espace entre deux mots, rien avant la ponctuation. */
export function joinRomaji(tokens: Token[]): string {
	let out = '';
	for (const t of tokens) {
		if (!t.romaji) continue;
		const punct = !/[\p{L}\p{N}]/u.test(t.romaji);
		out += punct || !out || t.glue ? t.romaji : ' ' + t.romaji;
	}
	return out.replace(/\s+/g, ' ').trim();
}

/** Ponctuation japonaise remise en ponctuation latine pour l'affichage en romaji. */
export function latinPunctuation(text: string): string {
	return text
		.replace(/[、，]/g, ',')
		.replace(/[。．]/g, '.')
		.replace(/！/g, '!')
		.replace(/？/g, '?')
		.replace(/[「『（(]/g, '"')
		.replace(/[」』）)]/g, '"')
		.replace(/[・～〜]/g, ' ')
		.replace(/\u3000/g, ' ');
}

export { isKana, isKanji, toHiragana, toRomaji };
