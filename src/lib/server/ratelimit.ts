/** Limiteur de tentatives en mémoire, par clé (adresse IP, identifiant…). */
export class RateLimiter {
	private hits = new Map<string, number[]>();

	constructor(
		private readonly max: number,
		private readonly windowMs: number
	) {}

	take(key: string): boolean {
		const now = Date.now();
		const kept = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
		if (kept.length >= this.max) {
			this.hits.set(key, kept);
			return false;
		}
		kept.push(now);
		this.hits.set(key, kept);
		if (this.hits.size > 10_000) this.hits.clear();
		return true;
	}

	reset(key: string) {
		this.hits.delete(key);
	}
}
