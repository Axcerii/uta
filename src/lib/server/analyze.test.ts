import { describe, expect, it } from 'vitest';
import { analyzeLine, lineFromKana, splitRuby } from './analyze';

describe('analyzeLine', () => {
	it('lit les kanji et prononce les particules', async () => {
		const line = await analyzeLine('僕は世界を変える');
		expect(line.kana).toBe('ぼくはせかいをかえる');
		expect(line.romaji).toBe('boku wa sekai o kaeru');
		expect(line.romajiLiteral).toBe('boku ha sekai wo kaeru');
		expect(line.tokens.find((t) => t.surface === '世界')?.kanji).toBe(true);
	});
	it('garde les mots latins et la ponctuation', async () => {
		const line = await analyzeLine('LOVEを歌う、ね！');
		expect(line.romaji).toBe('love o utau, ne!');
	});
	it('colle les terminaisons des verbes', async () => {
		expect((await analyzeLine('星を見た')).romaji).toBe('hoshi o mita');
		expect((await analyzeLine('走っている')).romaji).toBe('hashitteiru');
	});
	it('lit les katakana', async () => {
		const line = await analyzeLine('メロディー');
		expect(line.kana).toBe('めろでぃー');
	});
});

describe('lectures dans les paroles', () => {
	it('utilise la lecture entre parenthèses', async () => {
		const line = await analyzeLine('磊々落々(らいらいらくらく)はんせんこっか');
		expect(line.kana).toBe('らいらいらくらくはんせんこっか');
		expect(line.tokens[0]).toMatchObject({ surface: '磊々落々', kana: 'らいらいらくらく', kanji: true });
		expect(splitRuby('運命（さだめ）の日').clean).toBe('運命の日');
	});
});

describe('lineFromKana', () => {
	it('découpe sur les espaces', () => {
		expect(lineFromKana('ぼく は うたう').romaji).toBe('boku wa utau');
	});
});
