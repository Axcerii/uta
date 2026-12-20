import { canonical } from './japanese';

/**
 * Pour la correction : chaque mot attendu est-il dans la réponse, dans l'ordre ?
 * Recherche gloutonne dans la forme canonique de la réponse.
 */
export function markWords(expected: string, answer: string): { word: string; ok: boolean }[] {
	const a = canonical(answer);
	let pos = 0;
	return expected
		.split(/\s+/)
		.filter(Boolean)
		.map((word) => {
			const c = canonical(word);
			if (!c) return { word, ok: true };
			const found = a.indexOf(c, pos);
			// Un mot trouvé trop loin est sans doute un homonyme plus loin dans la ligne.
			if (found >= 0 && found - pos <= Math.max(4, c.length * 2)) {
				pos = found + c.length;
				return { word, ok: true };
			}
			// Mot raté : on avance d'autant pour rester aligné sur la suite de la réponse.
			pos = Math.min(a.length, pos + Math.max(0, c.length - 1));
			return { word, ok: false };
		});
}
