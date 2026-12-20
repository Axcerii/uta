import { describe, expect, it } from 'vitest';
import { parseLrc } from './lrc';

describe('parseLrc', () => {
	it('lit les temps et calcule la fin de chaque ligne', () => {
		const lines = parseLrc('[00:01.50] 強くなれる理由を知った\n[00:04.20] 僕を連れて進め\n[00:07.00]\n', 10);
		expect(lines).toEqual([
			{ startMs: 1500, endMs: 4200, text: '強くなれる理由を知った' },
			{ startMs: 4200, endMs: 7000, text: '僕を連れて進め' }
		]);
	});
	it('ignore les lignes sans japonais et les métadonnées', () => {
		const lines = parseLrc('[ar:LiSA]\n[00:01.00] Tsuyoku nareru\n[00:02.00] 強く\n[00:02.00] Strong\n', null);
		expect(lines.map((l) => l.text)).toEqual(['強く']);
	});
	it('gère plusieurs temps sur une ligne', () => {
		const lines = parseLrc('[00:01.00][00:10.00] 紅蓮華\n[00:05.00] 他\n', 20);
		expect(lines.map((l) => l.startMs)).toEqual([1000, 5000, 10000]);
	});
	it('coupe les lignes trop longues', () => {
		const [line] = parseLrc('[00:00.00] 歌\n[01:00.00] 次\n', 90);
		expect(line.endMs).toBe(12000);
	});
});
