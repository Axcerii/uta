import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { env } from '$env/dynamic/private';

// Une seule base SQLite, un seul fichier : rien à installer sur le serveur, une sauvegarde = une copie.

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
	id INTEGER PRIMARY KEY,
	login TEXT NOT NULL UNIQUE COLLATE NOCASE,
	password TEXT NOT NULL,
	is_admin INTEGER NOT NULL DEFAULT 0,
	created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS songs (
	id INTEGER PRIMARY KEY,
	lrclib_id INTEGER UNIQUE,
	title TEXT NOT NULL,
	artist TEXT NOT NULL,
	album TEXT,
	duration REAL,
	youtube_id TEXT,
	offset_ms INTEGER NOT NULL DEFAULT 0,
	translation_lang TEXT,
	added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
	created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS lines (
	id INTEGER PRIMARY KEY,
	song_id INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
	idx INTEGER NOT NULL,
	start_ms INTEGER NOT NULL,
	end_ms INTEGER NOT NULL,
	text TEXT NOT NULL,
	kana TEXT NOT NULL,
	romaji TEXT NOT NULL,
	romaji_literal TEXT NOT NULL,
	tokens TEXT,
	translation TEXT,
	vocab TEXT,
	UNIQUE (song_id, idx)
);

CREATE TABLE IF NOT EXISTS scores (
	user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	song_id INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
	mode TEXT NOT NULL,
	level TEXT NOT NULL,
	best_score INTEGER NOT NULL,
	best_precision REAL NOT NULL,
	plays INTEGER NOT NULL DEFAULT 1,
	updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
	PRIMARY KEY (user_id, song_id, mode, level)
);

-- Compteurs d'appels aux services limités (traduction IA, recherche YouTube), par jour.
CREATE TABLE IF NOT EXISTS quotas (
	name TEXT NOT NULL,
	day TEXT NOT NULL,
	count INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (name, day)
);
`;

let instance: Database.Database | null = null;

export function db(): Database.Database {
	if (instance) return instance;
	const file = env.DATABASE_PATH || 'data/uta.db';
	if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
	instance = new Database(file);
	instance.pragma('journal_mode = WAL');
	instance.pragma('foreign_keys = ON');
	instance.pragma('busy_timeout = 5000');
	instance.exec(SCHEMA);
	return instance;
}

/** Compte `amount` (appels, caractères…) pour le service `name` aujourd'hui ; faux si la limite du jour serait dépassée. */
export function takeQuota(name: string, limit: number, amount = 1): boolean {
	if (limit <= 0) return true;
	const day = new Date().toISOString().slice(0, 10);
	const row = db().prepare('SELECT count FROM quotas WHERE name = ? AND day = ?').get(name, day) as
		| { count: number }
		| undefined;
	if ((row?.count ?? 0) + amount > limit) return false;
	db()
		.prepare(
			'INSERT INTO quotas (name, day, count) VALUES (?, ?, ?) ON CONFLICT(name, day) DO UPDATE SET count = count + excluded.count'
		)
		.run(name, day, amount);
	// Le ménage des vieux jours se fait au passage.
	db().prepare("DELETE FROM quotas WHERE day < date('now', '-7 days')").run();
	return true;
}
