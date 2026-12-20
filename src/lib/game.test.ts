import { describe, expect, it } from 'vitest';
import { hiddenWords, linePoints, songResult } from './game';

describe('score', () => {
	it('multiplie par le mode et la difficulté', () => {
		expect(linePoints(1, 'romaji', 'facile')).toBe(100);
		expect(linePoints(1, 'kanji', 'difficile')).toBe(600);
		expect(linePoints(0.5, 'kana', 'moyen')).toBe(150);
	});
	it('calcule la précision moyenne', () => {
		expect(songResult([1, 0.5], 'romaji', 'facile')).toEqual({ score: 150, precision: 75 });
		expect(songResult([], 'romaji', 'facile')).toEqual({ score: 0, precision: 0 });
	});
});

describe('mots cachés', () => {
	it('cache toujours au moins un mot, jamais la ponctuation', () => {
		const words = ['kimi', 'no', ',', 'na'];
		for (let seed = 0; seed < 50; seed++) {
			const h = hiddenWords(words, seed);
			expect(h.some(Boolean)).toBe(true);
			expect(h[2]).toBe(false);
		}
	});
	it('est stable', () => {
		expect(hiddenWords(['a', 'b', 'c', 'd'], 7)).toEqual(hiddenWords(['a', 'b', 'c', 'd'], 7));
	});
});
