import { fail, redirect } from '@sveltejs/kit';
import { startSession, verifyCredentials } from '$lib/server/auth';
import { clientIp } from '$lib/server/client-ip';
import { RateLimiter } from '$lib/server/ratelimit';

const limiter = new RateLimiter(10, 15 * 60_000);

export const load = ({ locals }) => {
	if (locals.user) redirect(303, '/');
};

export const actions = {
	default: async (event) => {
		const form = await event.request.formData();
		const login = String(form.get('login') ?? '').trim();
		const password = String(form.get('password') ?? '');
		if (!limiter.take(clientIp(event))) {
			return fail(429, { login, error: 'Trop de tentatives, réessaie dans quelques minutes.' });
		}
		const user = await verifyCredentials(login, password);
		if (!user) return fail(400, { login, error: 'Identifiant ou mot de passe incorrect.' });
		startSession(event.cookies, user);
		redirect(303, '/');
	}
};
