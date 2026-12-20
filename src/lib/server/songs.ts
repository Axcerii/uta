import { parseLrc } from '$lib/lrc';
import type { Token } from '$lib/japanese';
import { containsKanji, hasJapanese } from '$lib/japanese';
import { analyzeLine, lineFromKana, splitRuby, type AnalyzedLine } from './analyze';
import type { TimedLine } from '$lib/lrc';
import { db } from './db';
import { getTrack } from './lrclib';
import { translateLines, translationLang, type VocabEntry } from './translate';
import { findVideo } from './youtube';
import { forgetAudio } from './tts';

// Traitement d'une chanson : paroles LRCLIB → lectures (kuromoji) → traduction (Gemini) → vidéo
// (YouTube), le tout gardé en base. Les joueurs suivants la trouvent prête.

export type SongRow = {
	id: number;
	lrclib_id: number | null;
	title: string;
	artist: string;
	album: string | null;
	duration: number | null;
	youtube_id: string | null;
	offset_ms: number;
	translation_lang: string | null;
	added_by: number | null;
	created_at: number;
};

export type LineRow = {
	id: number;
	song_id: number;
	idx: number;
	start_ms: number;
	end_ms: number;
	text: string;
	kana: string;
	romaji: string;
	romaji_literal: string;
	tokens: string | null;
	translation: string | null;
	vocab: string | null;
};

export type Line = {
	id: number;
	idx: number;
	startMs: number;
	endMs: number;
	text: string;
	kana: string;
	romaji: string;
	romajiLiteral: string;
	tokens: Token[];
	translation: string;
	vocab: VocabEntry[];
};

export function toLine(r: LineRow): Line {
	return {
		id: r.id,
		idx: r.idx,
		startMs: r.start_ms,
		endMs: r.end_ms,
		text: r.text,
		kana: r.kana,
		romaji: r.romaji,
		romajiLiteral: r.romaji_literal,
		tokens: r.tokens ? JSON.parse(r.tokens) : [],
		translation: r.translation ?? '',
		vocab: r.vocab ? JSON.parse(r.vocab) : []
	};
}

export function getSong(id: number): SongRow | undefined {
	return db().prepare('SELECT * FROM songs WHERE id = ?').get(id) as SongRow | undefined;
}

export function getLines(songId: number): Line[] {
	return (db().prepare('SELECT * FROM lines WHERE song_id = ? ORDER BY idx').all(songId) as LineRow[]).map(toLine);
}

export function songByLrclib(lrclibId: number): SongRow | undefined {
	return db().prepare('SELECT * FROM songs WHERE lrclib_id = ?').get(lrclibId) as SongRow | undefined;
}

/** Les chansons déjà traitées, avec le meilleur score du joueur. */
export function listSongs(userId: number) {
	return db()
		.prepare(
			`SELECT s.id, s.title, s.artist, s.youtube_id, s.translation_lang,
				(SELECT COUNT(*) FROM lines l WHERE l.song_id = s.id) AS line_count,
				(SELECT MAX(best_score) FROM scores sc WHERE sc.song_id = s.id AND sc.user_id = ?) AS my_best,
				(SELECT MAX(best_precision) FROM scores sc WHERE sc.song_id = s.id AND sc.user_id = ?) AS my_precision,
				(SELECT COUNT(DISTINCT user_id) FROM scores sc WHERE sc.song_id = s.id) AS players
			FROM songs s ORDER BY s.created_at DESC`
		)
		.all(userId, userId) as {
		id: number;
		title: string;
		artist: string;
		youtube_id: string | null;
		translation_lang: string | null;
		line_count: number;
		my_best: number | null;
		my_precision: number | null;
		players: number;
	}[];
}

export class SongError extends Error {}

// Deux joueurs qui choisissent la même chanson au même moment ne la traitent qu'une fois.
const inProgress = new Map<number, Promise<number>>();

export function importFromLrclib(lrclibId: number, userId: number): Promise<number> {
	const existing = songByLrclib(lrclibId);
	if (existing) return Promise.resolve(existing.id);
	let job = inProgress.get(lrclibId);
	if (!job) {
		job = runImport(lrclibId, userId).finally(() => inProgress.delete(lrclibId));
		inProgress.set(lrclibId, job);
	}
	return job;
}

async function runImport(lrclibId: number, userId: number): Promise<number> {
	const track = await getTrack(lrclibId).catch(() => null);
	if (!track?.syncedLyrics) throw new SongError('Paroles horodatées introuvables pour cette chanson.');
	const timed = parseLrc(track.syncedLyrics, track.duration);
	if (timed.length < 3) throw new SongError('Pas assez de lignes en japonais dans ces paroles.');
	if (timed.length > 200) throw new SongError('Paroles trop longues (plus de 200 lignes).');

	const analyzed: (TimedLine & AnalyzedLine)[] = [];
	for (const line of timed) analyzed.push({ ...line, ...(await analyzeLine(line.text)), text: splitRuby(line.text).clean });

	// La traduction et la vidéo sont des bonus : un échec ne bloque pas la chanson.
	const [translations, youtubeId] = await Promise.all([
		translateLines({ title: track.trackName, artist: track.artistName }, analyzed).catch((e) => {
			console.warn('[traduction]', e instanceof Error ? e.message : e);
			return null;
		}),
		findVideo(track.trackName, track.artistName, track.duration).catch(() => null)
	]);

	if (translations) analyzed.forEach((l, i) => Object.assign(l, fillReading(l, translations[i]?.reading)));

	const tx = db().transaction(() => {
		const again = songByLrclib(lrclibId);
		if (again) return again.id;
		const { lastInsertRowid } = db()
			.prepare(
				`INSERT INTO songs (lrclib_id, title, artist, album, duration, youtube_id, translation_lang, added_by)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
			)
			.run(
				lrclibId,
				track.trackName,
				track.artistName,
				track.albumName,
				track.duration,
				youtubeId,
				translations ? translationLang() : null,
				userId
			);
		const songId = Number(lastInsertRowid);
		const insert = db().prepare(
			`INSERT INTO lines (song_id, idx, start_ms, end_ms, text, kana, romaji, romaji_literal, tokens, translation, vocab)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		);
		analyzed.forEach((l, i) =>
			insert.run(
				songId,
				i,
				l.startMs,
				l.endMs,
				l.text,
				l.kana,
				l.romaji,
				l.romajiLiteral,
				JSON.stringify(l.tokens),
				translations?.[i]?.translation || null,
				translations?.[i]?.vocab.length ? JSON.stringify(translations[i].vocab) : null
			)
		);
		return songId;
	});
	return tx();
}

/**
 * Mot inconnu du dictionnaire (kanji restés dans la lecture) : on prend la lecture donnée par l'IA
 * pour toute la ligne, si elle est bien en kana.
 */
function fillReading<T extends AnalyzedLine>(line: T, reading: string | undefined): Partial<AnalyzedLine> {
	if (!reading || !containsKanji(line.kana) || containsKanji(reading) || !hasJapanese(reading)) return {};
	const read = lineFromKana(reading);
	// On garde les furigana des mots que le dictionnaire connaissait.
	return { kana: read.kana, romaji: read.romaji, romajiLiteral: read.romajiLiteral };
}

/** Relance la traduction d'une chanson (après coup, ou si elle avait échoué). */
export async function retranslate(songId: number) {
	const song = getSong(songId);
	if (!song) throw new SongError('Chanson introuvable.');
	const lines = getLines(songId);
	const translations = await translateLines(song, lines);
	if (!translations) throw new SongError('La traduction n’est pas configurée (GEMINI_API_KEY).');
	const update = db().prepare('UPDATE lines SET translation = ?, vocab = ? WHERE id = ?');
	const fixReading = db().prepare('UPDATE lines SET kana = ?, romaji = ?, romaji_literal = ? WHERE id = ?');
	db().transaction(() => {
		lines.forEach((l, i) => {
			update.run(translations[i].translation || null, translations[i].vocab.length ? JSON.stringify(translations[i].vocab) : null, l.id);
			const read = fillReading(l, translations[i].reading);
			if (read.kana) {
				fixReading.run(read.kana, read.romaji, read.romajiLiteral, l.id);
				void forgetAudio([l.id]);
			}
		});
		db().prepare('UPDATE songs SET translation_lang = ? WHERE id = ?').run(translationLang(), songId);
	})();
}

/** Correction à la main de la lecture d'une ligne (en kana, mots séparés par des espaces). */
export function correctLineReading(lineId: number, kana: string) {
	void forgetAudio([lineId]);
	const line = lineFromKana(kana);
	db()
		.prepare('UPDATE lines SET kana = ?, romaji = ?, romaji_literal = ?, tokens = NULL WHERE id = ?')
		.run(line.kana, line.romaji, line.romajiLiteral, lineId);
}

export function recordScore(userId: number, songId: number, mode: string, level: string, score: number, precision: number) {
	db()
		.prepare(
			`INSERT INTO scores (user_id, song_id, mode, level, best_score, best_precision)
			VALUES (?, ?, ?, ?, ?, ?)
			ON CONFLICT (user_id, song_id, mode, level) DO UPDATE SET
				best_score = MAX(best_score, excluded.best_score),
				best_precision = MAX(best_precision, excluded.best_precision),
				plays = plays + 1,
				updated_at = unixepoch()`
		)
		.run(userId, songId, mode, level, score, precision);
}

export function leaderboard(songId: number) {
	return db()
		.prepare(
			`SELECT u.login, sc.mode, sc.level, sc.best_score, sc.best_precision, sc.plays
			FROM scores sc JOIN users u ON u.id = sc.user_id
			WHERE sc.song_id = ? ORDER BY sc.best_score DESC LIMIT 50`
		)
		.all(songId) as { login: string; mode: string; level: string; best_score: number; best_precision: number; plays: number }[];
}
