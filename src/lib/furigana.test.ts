import { describe, expect, it } from 'vitest';
import { rubyParts } from './furigana';

const t = (surface: string, kana: string) => ({ surface, kana, romaji: '', kanji: true });

describe('rubyParts', () => {
	it('laisse les okurigana sans furigana', () => {
		expect(rubyParts(t('変える', 'かえる'))).toEqual([{ text: '変', rt: 'か' }, { text: 'える' }]);
	});
	it('gère les kana en tête', () => {
		expect(rubyParts(t('お母さん', 'おかあさん'))).toEqual([{ text: 'お' }, { text: '母', rt: 'かあ' }, { text: 'さん' }]);
	});
	it('mot tout en kanji', () => {
		expect(rubyParts(t('世界', 'せかい'))).toEqual([{ text: '世界', rt: 'せかい' }]);
	});
	it('pas de kanji', () => {
		expect(rubyParts({ surface: 'ね', kana: 'ね', romaji: 'ne', kanji: false })).toEqual([{ text: 'ね' }]);
	});
});
