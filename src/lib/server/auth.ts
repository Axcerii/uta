import { redirect, type Cookies } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import bcrypt from 'bcryptjs';
import { createHmac, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { db } from './db';

const COOKIE = 'uta_session';
const SESSION_DAYS = 30;
const RENEW_AFTER_SECONDS = 24 * 60 * 60;
const BCRYPT_ROUNDS = 12;

export type User = { id: number; login: string; isAdmin: boolean };
type Row = { id: number; login: string; password: string; is_admin: number };

function secret(): string {
	if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
		throw new Error('JWT_SECRET doit faire au moins 32 caractères (voir .env.example).');
	}
	return env.JWT_SECRET;
}

/** Empreinte du mot de passe dans le jeton : le changer coupe toutes les sessions ouvertes. */
function stamp(hash: string): string {
	return createHmac('sha256', secret()).update(hash).digest('base64url').slice(0, 22);
}

export function startSession(cookies: Cookies, user: { id: number; password: string }) {
	const token = jwt.sign({ sub: String(user.id), pwd: stamp(user.password) }, secret(), {
		algorithm: 'HS256',
		expiresIn: `${SESSION_DAYS}d`
	});
	cookies.set(COOKIE, token, {
		httpOnly: true,
		sameSite: 'lax',
		secure: (env.ORIGIN ?? '').startsWith('https://'),
		path: '/',
		maxAge: SESSION_DAYS * 86400
	});
}

export function endSession(cookies: Cookies) {
	cookies.delete(COOKIE, { path: '/' });
}

export function readSession(cookies: Cookies): User | null {
	const token = cookies.get(COOKIE);
	if (!token) return null;
	let payload: { sub?: string; pwd?: string; iat?: number };
	try {
		payload = jwt.verify(token, secret(), { algorithms: ['HS256'] }) as typeof payload;
	} catch {
		return null;
	}
	const row = db().prepare('SELECT * FROM users WHERE id = ?').get(Number(payload.sub)) as Row | undefined;
	if (!row || payload.pwd !== stamp(row.password)) return null;
	if (Date.now() / 1000 - (payload.iat ?? 0) > RENEW_AFTER_SECONDS) startSession(cookies, row);
	return { id: row.id, login: row.login, isAdmin: !!row.is_admin };
}

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

// Login inconnu : on compare quand même contre un hash, pour répondre dans le même temps.
const dummyHash = bcrypt.hash('uta-lastfragment', BCRYPT_ROUNDS);

export async function verifyCredentials(login: string, password: string): Promise<Row | null> {
	const row = db().prepare('SELECT * FROM users WHERE login = ?').get(login) as Row | undefined;
	if (!row) {
		await bcrypt.compare(password, await dummyHash);
		return null;
	}
	return (await bcrypt.compare(password, row.password)) ? row : null;
}

/** Comparaison du code d'invitation en temps constant. */
export function inviteCodeMatches(code: string): boolean {
	const expected = env.INVITE_CODE ?? '';
	if (!expected) return false;
	const a = Buffer.from(createHmac('sha256', 'uta').update(code).digest());
	const b = Buffer.from(createHmac('sha256', 'uta').update(expected).digest());
	return timingSafeEqual(a, b);
}

export function validLogin(login: string): boolean {
	return /^[\p{L}\p{N}_.-]{2,32}$/u.test(login);
}

export function requireUser(locals: App.Locals): User {
	if (!locals.user) redirect(303, '/connexion');
	return locals.user;
}
