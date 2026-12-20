import { describe, expect, it } from 'vitest';
import { isoDuration, parseYoutubeId } from './youtube';

describe('parseYoutubeId', () => {
	it('lit les différentes formes de liens', () => {
		expect(parseYoutubeId('https://www.youtube.com/watch?v=MpYy6wpqhpo&t=3')).toBe('MpYy6wpqhpo');
		expect(parseYoutubeId('https://youtu.be/MpYy6wpqhpo')).toBe('MpYy6wpqhpo');
		expect(parseYoutubeId('https://music.youtube.com/watch?v=MpYy6wpqhpo')).toBe('MpYy6wpqhpo');
		expect(parseYoutubeId('https://www.youtube.com/shorts/MpYy6wpqhpo')).toBe('MpYy6wpqhpo');
		expect(parseYoutubeId('MpYy6wpqhpo')).toBe('MpYy6wpqhpo');
	});
	it('refuse le reste', () => {
		expect(parseYoutubeId('https://evil.com/watch?v=MpYy6wpqhpo')).toBeNull();
		expect(parseYoutubeId('bonjour')).toBeNull();
	});
});

describe('isoDuration', () => {
	it('convertit', () => {
		expect(isoDuration('PT3M41S')).toBe(221);
		expect(isoDuration('PT1H2S')).toBe(3602);
	});
});
