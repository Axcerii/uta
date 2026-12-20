import { describe, expect, it } from 'vitest';
import { markWords } from './correction';

describe('markWords', () => {
	it('repère les mots justes et faux', () => {
		expect(markWords('boku wa sekai o kaeru', 'boku wa sekkai o kaeru')).toEqual([
			{ word: 'boku', ok: true },
			{ word: 'wa', ok: true },
			{ word: 'sekai', ok: false },
			{ word: 'o', ok: true },
			{ word: 'kaeru', ok: true }
		]);
	});
	it('accepte une réponse sans espaces', () => {
		expect(markWords('kimi no na wa', 'kiminonawa').every((w) => w.ok)).toBe(true);
	});
});
