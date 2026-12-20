import type { RequestEvent } from '@sveltejs/kit';

export function clientIp(event: RequestEvent): string {
	try {
		return event.getClientAddress();
	} catch {
		return 'inconnu';
	}
}
