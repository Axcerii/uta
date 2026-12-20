// Voix japonaise de synthèse du navigateur (gratuite, sans serveur).

let voice: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
	if (voice !== undefined && voice !== null) return voice;
	const voices = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja'));
	// Les voix « naturelles » / Google sonnent mieux que les voix système de base.
	voice = voices.find((v) => /natural|google|online/i.test(v.name)) ?? voices[0] ?? null;
	return voice;
}

export function speechAvailable(): boolean {
	return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** Vrai si une voix japonaise est installée (sinon le navigateur lit avec sa voix par défaut). */
export function hasJapaneseVoice(): boolean {
	return speechAvailable() && !!pickVoice();
}

export function speak(text: string, rate = 0.85) {
	if (!speechAvailable()) return;
	speechSynthesis.cancel();
	const u = new SpeechSynthesisUtterance(text);
	u.lang = 'ja-JP';
	u.rate = rate;
	const v = pickVoice();
	if (v) u.voice = v;
	speechSynthesis.speak(u);
}

if (speechAvailable()) speechSynthesis.addEventListener?.('voiceschanged', () => (voice = undefined));
