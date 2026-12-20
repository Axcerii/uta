import { hasJapanese } from './japanese';

export type TimedLine = { startMs: number; endMs: number; text: string };

const TIME = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

/** Durée maximale d'une ligne : au-delà, c'est un pont instrumental, pas la ligne qui dure. */
const MAX_LINE_MS = 12_000;

/**
 * Lit des paroles au format LRC (« [01:02.34] texte »). Ne garde que les lignes en japonais :
 * les LRC mêlent souvent une ligne de traduction ou de romaji sous chaque vers.
 * La fin d'une ligne est le début de la suivante (lignes vides comprises : elles marquent les silences).
 */
export function parseLrc(lrc: string, durationSec?: number | null): TimedLine[] {
	const stamped: { ms: number; text: string }[] = [];
	for (const raw of lrc.split(/\r?\n/)) {
		const times: number[] = [];
		let last = 0;
		TIME.lastIndex = 0;
		let m: RegExpExecArray | null;
		while ((m = TIME.exec(raw)) && m.index === last) {
			const frac = m[3] ? Number(m[3].padEnd(3, '0')) : 0;
			times.push(Number(m[1]) * 60_000 + Number(m[2]) * 1000 + frac);
			last = TIME.lastIndex;
		}
		if (!times.length) continue;
		const text = raw.slice(last).trim();
		for (const ms of times) stamped.push({ ms, text });
	}
	stamped.sort((a, b) => a.ms - b.ms);

	const out: TimedLine[] = [];
	const end = durationSec ? durationSec * 1000 : Infinity;
	for (let i = 0; i < stamped.length; i++) {
		const { ms, text } = stamped[i];
		if (!text || !hasJapanese(text)) continue;
		// Une même minute peut porter le japonais puis sa traduction : on ne garde que la première ligne japonaise.
		if (out.length && out[out.length - 1].startMs === ms) continue;
		const next = stamped.slice(i + 1).find((s) => s.ms > ms)?.ms ?? Math.min(end, ms + MAX_LINE_MS);
		out.push({ startMs: ms, endMs: Math.min(next, ms + MAX_LINE_MS), text });
	}
	return out;
}
