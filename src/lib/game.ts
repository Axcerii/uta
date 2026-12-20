// Règles du jeu partagées entre la page de partie et le serveur qui enregistre les scores.

export const MODES = ['romaji', 'kana', 'kanji'] as const;
export type Mode = (typeof MODES)[number];

export const MODE_LABELS: Record<Mode, string> = {
	romaji: 'Romaji',
	kana: 'Kana',
	kanji: 'Kanji'
};

export const MODE_HELP: Record<Mode, string> = {
	romaji: 'La ligne en romaji, avec des mots cachés : retrouve-les à l’oreille et retape toute la ligne.',
	kana: 'La ligne en hiragana et katakana : retranscris-la en romaji.',
	kanji: 'La ligne telle qu’elle est écrite, kanji compris : retranscris-la en romaji.'
};

export const MODE_MULTIPLIER: Record<Mode, number> = { romaji: 1, kana: 2, kanji: 3 };

export const LEVELS = ['facile', 'moyen', 'difficile'] as const;
export type Level = (typeof LEVELS)[number];

export type LevelRules = {
	label: string;
	music: boolean;
	voice: boolean;
	translation: boolean;
	multiplier: number;
};

export const LEVEL_RULES: Record<Level, LevelRules> = {
	facile: { label: 'Facile', music: true, voice: true, translation: true, multiplier: 1 },
	moyen: { label: 'Moyen', music: false, voice: true, translation: true, multiplier: 1.5 },
	difficile: { label: 'Difficile', music: false, voice: false, translation: false, multiplier: 2 }
};

export function isMode(v: unknown): v is Mode {
	return typeof v === 'string' && (MODES as readonly string[]).includes(v);
}

export function isLevel(v: unknown): v is Level {
	return typeof v === 'string' && (LEVELS as readonly string[]).includes(v);
}

/** Points d'une ligne : 100 pour une ligne parfaite, multipliés par le mode et la difficulté. */
export function linePoints(accuracy: number, mode: Mode, level: Level): number {
	const base = Math.round(Math.max(0, Math.min(1, accuracy)) * 100);
	return Math.round(base * MODE_MULTIPLIER[mode] * LEVEL_RULES[level].multiplier);
}

/** Score et précision (en %) d'une partie à partir de la précision de chaque ligne. */
export function songResult(accuracies: number[], mode: Mode, level: Level) {
	const score = accuracies.reduce((sum, a) => sum + linePoints(a, mode, level), 0);
	const precision = accuracies.length
		? Math.round((accuracies.reduce((s, a) => s + Math.max(0, Math.min(1, a)), 0) / accuracies.length) * 1000) / 10
		: 0;
	return { score, precision };
}

/**
 * Mots cachés en mode Romaji : un mot sur trois environ, choisis de façon stable pour une ligne
 * donnée (même ligne, mêmes trous), jamais la ponctuation.
 */
export function hiddenWords(words: string[], seed: number): boolean[] {
	let x = (seed * 2654435761) >>> 0;
	const hidden = words.map((w) => {
		x = (x ^ (x << 13)) >>> 0;
		x = (x ^ (x >>> 17)) >>> 0;
		x = (x ^ (x << 5)) >>> 0;
		return /[a-z]/i.test(w) && x % 3 === 0;
	});
	if (!hidden.some(Boolean)) {
		const i = words.findIndex((w) => /[a-z]/i.test(w));
		if (i >= 0) hidden[i] = true;
	}
	return hidden;
}
