import { describe, expect, it } from 'vitest';
import { accuracy, canonical, joinRomaji, kataToHira, levenshtein, tokenRomaji } from './japanese';

describe('canonical', () => {
	it('confond les systèmes de romanisation', () => {
		expect(canonical('shinjitsu')).toBe(canonical('sinzitu'.replace('z', 'j')));
		expect(canonical('tsuki')).toBe(canonical('tuki'));
		expect(canonical('konnichiwa')).toBe(canonical('konnitiwa'));
	});
	it('ignore ponctuation, espaces et majuscules', () => {
		expect(canonical('Kimi no, NA wa!')).toBe(canonical('kiminonawa'));
	});
	it('accepte les voyelles longues écrites de plusieurs façons', () => {
		expect(canonical('Tōkyō')).toBe(canonical('toukyou'));
		expect(canonical('tokyo')).toBe(canonical('toukyou'));
	});
	it('lit les kana comme leur romaji', () => {
		expect(canonical('きみのなは')).toBe(canonical('kiminonaha'));
		expect(canonical('セカイ')).toBe(canonical('sekai'));
	});
});

describe('accuracy', () => {
	it('vaut 1 pour une réponse exacte', () => {
		expect(accuracy('kimi no na wa', 'kimi no na wa')).toBe(1);
	});
	it('baisse avec les fautes', () => {
		const a = accuracy('kimi no na', 'kimi no na wa');
		expect(a).toBeGreaterThan(0.7);
		expect(a).toBeLessThan(1);
		expect(accuracy('', 'kimi')).toBe(0);
	});
	it('prend la meilleure des formes acceptées', () => {
		expect(accuracy('boku ha', 'boku wa', 'boku ha')).toBe(1);
	});
});

describe('outils', () => {
	it('levenshtein', () => {
		expect(levenshtein('kitten', 'sitting')).toBe(3);
	});
	it('katakana vers hiragana', () => {
		expect(kataToHira('カタカナ')).toBe('かたかな');
	});
	it('particules', () => {
		expect(tokenRomaji('は', true)).toBe('wa');
		expect(tokenRomaji('は')).toBe('ha');
		expect(tokenRomaji('を', true)).toBe('o');
	});
	it('recolle les mots', () => {
		const t = (romaji: string) => ({ surface: '', kana: '', romaji, kanji: false });
		expect(joinRomaji([t('boku'), t('wa'), t(','), t('utau')])).toBe('boku wa, utau');
	});
});
