// Voix japonaise de synthèse du navigateur (gratuite, sans serveur).

export function speechAvailable(): boolean {
	return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function japaneseVoices(): SpeechSynthesisVoice[] {
	return speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja'));
}

/** Les voix arrivent après le chargement de la page (Chrome) : on les attend un peu. */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
	if (speechSynthesis.getVoices().length) return Promise.resolve(japaneseVoices());
	return new Promise((resolve) => {
		const done = () => resolve(japaneseVoices());
		speechSynthesis.addEventListener('voiceschanged', done, { once: true });
		setTimeout(done, 1500);
	});
}

/** Vrai si une voix japonaise est installée sur l'appareil. */
export async function hasJapaneseVoice(): Promise<boolean> {
	return speechAvailable() && (await loadVoices()).length > 0;
}

/**
 * Lit le texte en japonais. Faux si aucune voix japonaise n'existe : le navigateur resterait muet
 * (ou lirait avec un accent incompréhensible), autant le dire.
 */
export async function speak(text: string, rate = 0.85): Promise<boolean> {
	if (!speechAvailable()) return false;
	const voices = await loadVoices();
	if (!voices.length) return false;
	// Les voix « naturelles » / Google sonnent mieux que les voix système de base.
	const voice = voices.find((v) => /natural|google|online/i.test(v.name)) ?? voices[0];
	if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
	const u = new SpeechSynthesisUtterance(text);
	u.lang = voice.lang;
	u.voice = voice;
	u.rate = rate;
	// Chrome perd parfois une phrase lancée juste après cancel() : un court délai l'évite.
	setTimeout(() => {
		speechSynthesis.resume();
		speechSynthesis.speak(u);
	}, 60);
	return true;
}
