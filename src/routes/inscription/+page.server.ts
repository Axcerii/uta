import { fail, redirect } from '@sveltejs/kit';
import { hashPassword, inviteCodeMatches, startSession, validLogin } from '$lib/server/auth';
import { clientIp } from '$lib/server/client-ip';
import { db } from '$lib/server/db';
import { RateLimiter } from '$lib/server/ratelimit';

const limiter = new RateLimiter(5, 60 * 60_000);

export const load = ({ locals }) => {
	if (locals.user) redirect(303, '/');
};

export const actions = {
	default: async (event) => {
		const form = await event.request.formData();
		const login = String(form.get('login') ?? '').trim();
		const password = String(form.get('password') ?? '');
		const code = String(form.get('code') ?? '');
		if (!limiter.take(clientIp(event))) return fail(429, { login, error: 'Trop d’essais, réessaie plus tard.' });
		if (!inviteCodeMatches(code)) return fail(400, { login, error: 'Code d’invitation incorrect.' });
		if (!validLogin(login)) return fail(400, { login, error: 'Identifiant : 2 à 32 lettres, chiffres, « . », « _ » ou « - ».' });
		if (password.length < 8 || password.length > 72) return fail(400, { login, error: 'Mot de passe : 8 à 72 caractères.' });

		const exists = db().prepare('SELECT 1 FROM users WHERE login = ?').get(login);
		if (exists) return fail(400, { login, error: 'Cet identifiant est déjà pris.' });

		const hash = await hashPassword(password);
		// Le premier compte créé gère le jeu (suppression de chansons).
		const first = !(db().prepare('SELECT 1 FROM users LIMIT 1').get());
		const { lastInsertRowid } = db()
			.prepare('INSERT INTO users (login, password, is_admin) VALUES (?, ?, ?)')
			.run(login, hash, first ? 1 : 0);
		startSession(event.cookies, { id: Number(lastInsertRowid), password: hash });
		redirect(303, '/');
	}
};
