import type { Handle } from '@sveltejs/kit';
import { readSession } from '$lib/server/auth';

const UNSAFE = ['POST', 'PUT', 'PATCH', 'DELETE'];
const PUBLIC = ['/connexion', '/inscription', '/sante'];

export const handle: Handle = async ({ event, resolve }) => {
	if (event.url.pathname.startsWith('//')) return new Response('Page introuvable.', { status: 404 });

	// SvelteKit ne vérifie l'origine que des formulaires : on l'étend aux requêtes JSON.
	const origin = event.request.headers.get('origin');
	if (origin && origin !== event.url.origin && UNSAFE.includes(event.request.method)) {
		return new Response('Requête d’une autre origine refusée.', { status: 403 });
	}

	event.locals.user = readSession(event.cookies);

	// Jeu privé : tout demande d'être connecté, sauf la connexion et l'inscription.
	if (!event.locals.user && !PUBLIC.some((p) => event.url.pathname.startsWith(p))) {
		if (event.request.method !== 'GET') return new Response('Connexion requise.', { status: 401 });
		return new Response(null, { status: 303, headers: { location: '/connexion' } });
	}

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	return response;
};
