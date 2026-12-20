import { describe, expect, it } from 'vitest';
import { parseTranslation } from './translate';

describe('parseTranslation', () => {
	it('remet les lignes dans l’ordre', () => {
		const out = parseTranslation(
			JSON.stringify([
				{ i: 1, translation: 'deux', vocab: [] },
				{ i: 0, translation: 'un', vocab: [{ word: '空', reading: 'そら', meaning: 'ciel' }] }
			]),
			3
		);
		expect(out.map((l) => l.translation)).toEqual(['un', 'deux', '']);
		expect(out[0].vocab[0].meaning).toBe('ciel');
	});
	it('ignore les entrées hors limites', () => {
		expect(parseTranslation('[{"i":9,"translation":"x","vocab":[]}]', 1)).toEqual([{ translation: '', vocab: [], reading: '' }]);
	});
	it('refuse une réponse illisible', () => {
		expect(() => parseTranslation('pas du json', 1)).toThrow();
	});
});
