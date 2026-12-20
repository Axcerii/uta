import type { Token } from './japanese';

export type RubyPart = { text: string; rt?: string };

/**
 * Découpe un mot en morceaux avec furigana, sans en mettre sur les kana qui l'entourent :
 * 変える (かえる) → 変[か] + える.
 */
export function rubyParts(token: Token): RubyPart[] {
	if (!token.kanji || !token.kana) return [{ text: token.surface }];
	const toHira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
	const s = [...token.surface];
	const r = [...token.kana];
	let head = 0;
	while (head < s.length && head < r.length && toHira(s[head]) === r[head]) head++;
	let tail = 0;
	while (
		tail < s.length - head &&
		tail < r.length - head &&
		toHira(s[s.length - 1 - tail]) === r[r.length - 1 - tail]
	)
		tail++;
	const parts: RubyPart[] = [];
	if (head) parts.push({ text: s.slice(0, head).join('') });
	const core = s.slice(head, s.length - tail).join('');
	const coreReading = r.slice(head, r.length - tail).join('');
	if (core) parts.push(coreReading ? { text: core, rt: coreReading } : { text: core });
	if (tail) parts.push({ text: s.slice(s.length - tail).join('') });
	return parts;
}
