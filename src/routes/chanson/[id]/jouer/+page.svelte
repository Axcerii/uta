<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { bind as bindIme, unbind as unbindIme } from 'wanakana';
	import Cta from '$lib/components/Cta.svelte';
	import Furigana from '$lib/components/Furigana.svelte';
	import YoutubeSegment from '$lib/components/YoutubeSegment.svelte';
	import { markWords } from '$lib/correction';
	import { LEVEL_RULES, MODE_LABELS, hiddenWords, linePoints } from '$lib/game';
	import { accuracy, latinPunctuation } from '$lib/japanese';
	import { hasJapaneseVoice, speak, speechAvailable } from '$lib/speech';

	let { data } = $props();

	const rules = $derived(LEVEL_RULES[data.level]);
	const lines = $derived(data.lines);
	// En Romaji, la voix reste toujours là : c'est un exercice d'écoute.
	const voiceAllowed = $derived(rules.voice || data.mode === 'romaji');
	const musicAllowed = $derived(rules.music && !!data.song.youtube_id);

	let phase = $state<'intro' | 'answer' | 'review' | 'done'>('intro');
	let index = $state(0);
	let answers = $state<string[]>([]);
	let accuracies = $state<number[]>([]);
	let input = $state<HTMLInputElement>();
	let ime = $state(false);
	let player = $state<YoutubeSegment>();
	let result = $state<{ score: number; precision: number; ranked: boolean; best?: number; bestPrecision?: number } | null>(null);
	let voiceMessage = $state('');
	let saveError = $state('');
	let jpVoice = $state(true);

	const line = $derived(lines[index]);
	const total = $derived(accuracies.reduce((s, a) => s + linePoints(a, data.mode, data.level), 0));

	/** Mots du vers en romaji, et ceux cachés en mode Romaji. */
	const words = $derived(line ? line.romaji.split(' ') : []);
	const hidden = $derived(line ? hiddenWords(words, line.id) : []);

	const IME_KEY = $derived(`uta-ime-${data.mode}`);

	onMount(() => {
		const saved = localStorage.getItem(IME_KEY);
		// Pas de clavier kana en mode Romaji : on y tape justement le romaji.
		ime = data.mode !== 'romaji' && (saved ? saved === '1' : data.mode === 'kanji');
		if (speechAvailable()) hasJapaneseVoice().then((ok) => (jpVoice = ok));
	});

	onDestroy(() => {
		if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
		audio?.pause();
	});

	// Clavier romaji → kana : wanakana convertit pendant la frappe.
	$effect(() => {
		if (!input || phase !== 'answer') return;
		const el = input;
		if (ime && data.mode !== 'romaji') bindIme(el, { IMEMode: 'toHiragana' });
		return () => {
			try {
				unbindIme(el);
			} catch {
				/* déjà délié */
			}
		};
	});

	function toggleIme() {
		ime = !ime;
		localStorage.setItem(IME_KEY, ime ? '1' : '0');
		input?.focus();
	}

	function playMusic() {
		if (line && data.song.youtube_id) player?.play(line.startMs, line.endMs);
	}

	let audio: HTMLAudioElement | null = null;

	/** Voix du serveur si elle est configurée, sinon (ou en cas d'échec) celle du navigateur. */
	async function playVoice() {
		if (!line) return;
		if (data.serverVoice) {
			audio?.pause();
			audio = new Audio(`/voix/${line.id}`);
			try {
				await audio.play();
				voiceMessage = '';
				return;
			} catch {
				/* on tente la voix du navigateur */
			}
		}
		const ok = await speak(line.kana || line.text);
		voiceMessage = ok ? '' : 'Aucune voix japonaise sur cet appareil : installe-la (Windows : Paramètres › Heure et langue › Voix › Ajouter des voix › Japonais), puis recharge la page.';
	}

	async function showLine() {
		phase = 'answer';
		await tick();
		if (input) input.value = '';
		input?.focus();
		if (musicAllowed) playMusic();
	}

	function start() {
		index = 0;
		answers = [];
		accuracies = [];
		result = null;
		saveError = '';
		showLine();
	}

	function submit() {
		if (phase !== 'answer' || !line) return;
		const answer = input?.value ?? '';
		answers[index] = answer;
		accuracies[index] = accuracy(answer, line.romaji, line.romajiLiteral);
		phase = 'review';
	}

	async function next() {
		if (index + 1 < lines.length) {
			index++;
			await showLine();
		} else {
			await finish();
		}
	}

	async function finish() {
		phase = 'done';
		player?.stop();
		try {
			const res = await fetch(`/chanson/${data.song.id}/score`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ mode: data.mode, level: data.level, start: data.start, answers: lines.map((_, i) => answers[i] ?? '') })
			});
			if (!res.ok) throw new Error();
			result = await res.json();
		} catch {
			saveError = 'Le score n’a pas pu être enregistré.';
		}
	}

	function onKey(e: KeyboardEvent) {
		if (e.key !== 'Enter' || e.isComposing) return;
		if (phase === 'answer') {
			e.preventDefault();
			submit();
		} else if (phase === 'review') {
			e.preventDefault();
			next();
		}
	}

	const pct = (a: number) => Math.round(a * 100);
</script>

<svelte:window onkeydown={onKey} />

<div class="page">
	<div class="top">
		<div>
			<a class="muted back" href="/chanson/{data.song.id}">← {data.song.title}</a>
			<p class="muted small">{data.song.artist} · {MODE_LABELS[data.mode]} · {rules.label}</p>
		</div>
		{#if phase !== 'intro'}
			<div class="stats">
				<span>Vers {Math.min(index + 1, lines.length)} / {lines.length}{data.full ? '' : ` (à partir du ${data.start + 1})`}</span>
				<span class="score">{total} pts</span>
			</div>
		{/if}
	</div>
	{#if phase !== 'intro'}
		<div class="progress"><div style="width: {((index + (phase === 'answer' ? 0 : 1)) / lines.length) * 100}%"></div></div>
	{/if}

	{#if data.song.youtube_id}
		<!-- Toujours monté : il doit être prêt quand on veut rejouer un vers. Visible seulement en Facile. -->
		<div class="video" class:shown={musicAllowed && phase !== 'intro' && phase !== 'done'}>
			<YoutubeSegment bind:this={player} videoId={data.song.youtube_id} offsetMs={data.song.offset_ms} hidden={!musicAllowed} />
		</div>
	{/if}

	{#if phase === 'intro'}
		<div class="panel intro">
			<h1 class="section-title"><span>Prêt ?</span></h1>
			<p>{lines.length} vers à retranscrire en romaji{data.full ? '' : ` (vers ${data.start + 1} à ${data.start + lines.length} sur ${data.total})`}. Valide avec <kbd>Entrée</kbd>, puis <kbd>Entrée</kbd> encore pour passer au suivant.</p>
			{#if !jpVoice && voiceAllowed && !data.serverVoice}
				<p class="muted small">Aucune voix japonaise n’est installée sur cet appareil : la voix lira avec l’accent par défaut. Sur Windows : Paramètres › Heure et langue › Voix › ajouter le japonais.</p>
			{/if}
			<div class="go"><Cta text="Commencer" dragon="Yinva" onClick={start} /></div>
		</div>
	{:else if phase === 'done'}
		<div class="panel done">
			<h1 class="section-title"><span>Résultat</span></h1>
			{#if result}
				<p class="big">{result.score} pts · {result.precision} %</p>
				{#if result.ranked}
					<p class="muted">Record ({MODE_LABELS[data.mode]}, {rules.label}) : {result.best} pts · {result.bestPrecision} %</p>
				{:else}
					<p class="muted">Extrait (vers {data.start + 1} à {data.start + lines.length} sur {data.total}) : noté, mais seule la chanson entière entre au classement.</p>
				{/if}
			{:else if saveError}
				<p class="message-error">{saveError}</p>
			{:else}
				<p class="muted">Enregistrement…</p>
			{/if}
			<ol class="recap">
				{#each lines as l, i}
					<li class:good={accuracies[i] >= 0.9} class:bad={accuracies[i] < 0.6}>
						<span class="jp">{l.text}</span>
						<span>{pct(accuracies[i] ?? 0)} %</span>
					</li>
				{/each}
			</ol>
			<div class="buttons">
				<button class="btn btn-accent" onclick={start}>Rejouer</button>
				<a class="btn" href="/chanson/{data.song.id}">Changer de mode</a>
				<a class="btn" href="/">Autres chansons</a>
			</div>
		</div>
	{:else if line}
		<div class="panel card">
			<div class="prompt">
				{#if data.mode === 'kanji'}
					{#if phase === 'review'}
						<Furigana tokens={line.tokens} text={line.text} />
					{:else}
						<span class="jp">{line.text}</span>
					{/if}
				{:else if data.mode === 'kana'}
					<span class="jp">{line.kana}</span>
				{:else}
					<span class="romaji">
						{#each words as w, i}
							{#if hidden[i] && phase === 'answer'}
								<span class="hole">{'＿'.repeat(Math.max(2, Math.ceil(w.length / 2)))}</span>
							{:else}
								<span class:revealed={hidden[i]}>{w}</span>
							{/if}{' '}
						{/each}
					</span>
				{/if}
			</div>

			{#if (rules.translation || phase === 'review') && line.translation}
				<p class="translation">« {line.translation} »</p>
			{/if}

			<div class="tools">
				{#if data.song.youtube_id && (musicAllowed || phase === 'review')}
					<button class="btn btn-small" onclick={playMusic}>♪ Rejouer le vers</button>
				{/if}
				{#if (data.serverVoice || speechAvailable()) && (voiceAllowed || phase === 'review')}
					<button class="btn btn-small" onclick={playVoice}>🔊 Voix</button>
				{/if}
				{#if phase === 'answer' && data.mode !== 'romaji'}
					<button class="btn btn-small" class:active={ime} onclick={toggleIme} title="Ce que tu tapes en romaji devient des kana">
						あ Clavier kana {ime ? 'activé' : 'désactivé'}
					</button>
				{/if}
			</div>

			{#if voiceMessage}<p class="message-error small center">{voiceMessage}</p>{/if}

			{#if phase === 'answer'}
				<form class="answer" onsubmit={(e) => { e.preventDefault(); submit(); }}>
					<input
						bind:this={input}
						class:jp={ime}
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
						placeholder={ime ? 'Tape en romaji, ça devient des kana…' : 'Tape la ligne en romaji…'}
						aria-label="Ta réponse"
					/>
					<button class="btn btn-accent">Valider</button>
				</form>
				<button class="skip muted" onclick={submit}>Je ne sais pas, passer</button>
			{:else}
				{@const acc = accuracies[index]}
				<div class="review">
					<p class="verdict" class:good={acc >= 0.9} class:bad={acc < 0.6}>
						{acc === 1 ? 'Parfait !' : acc >= 0.9 ? 'Presque !' : acc >= 0.6 ? 'Pas mal.' : 'Raté.'}
						{pct(acc)} % · +{linePoints(acc, data.mode, data.level)} pts
					</p>
					<p class="expected">
						{#each markWords(latinPunctuation(line.romaji), answers[index] ?? '') as w}
							<span class:wrong={!w.ok}>{w.word}</span>{' '}
						{/each}
					</p>
					{#if answers[index]}
						<p class="muted small">Ta réponse : {answers[index]}</p>
					{/if}
					<p class="reading">
						{#if data.mode !== 'kanji'}<Furigana tokens={line.tokens} text={line.text} /><br />{/if}
						<span class="jp muted">{line.kana}</span>
					</p>
					{#if line.vocab.length}
						<ul class="vocab">
							{#each line.vocab as v}
								<li><span class="jp word">{v.word}</span> <span class="jp muted">{v.reading}</span> — {v.meaning}</li>
							{/each}
						</ul>
					{/if}
					<button class="btn btn-accent next" onclick={next}>
						{index + 1 < lines.length ? 'Vers suivant (Entrée)' : 'Voir le résultat'}
					</button>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: end;
		gap: 1rem;
	}

	.back:hover {
		color: var(--accent);
	}

	.small {
		font-size: 16px;
	}

	.stats {
		display: flex;
		gap: 1.5rem;
	}

	.score {
		color: var(--secondary);
	}

	.progress {
		height: 4px;
		background: var(--surface-raised);
		border-radius: 2px;
		overflow: hidden;
		margin-top: -1rem;
	}

	.progress div {
		height: 100%;
		background: var(--accent);
		transition: width 0.3s ease;
	}

	.video {
		display: none;
		width: min(360px, 100%);
		align-self: center;
	}

	.video.shown {
		display: block;
	}

	.intro,
	.done {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		align-items: flex-start;
	}

	.go {
		width: min(300px, 100%);
	}

	kbd {
		border: 1px solid var(--border);
		border-radius: 3px;
		padding: 0 0.3rem;
		font-family: inherit;
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 1.2rem;
		padding: 2rem;
	}

	.prompt {
		font-size: 34px;
		text-align: center;
		line-height: 1.6;
		word-break: break-word;
	}

	.romaji {
		font-size: 28px;
	}

	.hole {
		color: var(--accent);
		letter-spacing: 0.1em;
	}

	.revealed {
		color: var(--accent);
	}

	.translation {
		text-align: center;
		font-family: var(--titleFont);
		font-style: italic;
		font-size: 22px;
		color: var(--primary);
	}

	.tools {
		display: flex;
		gap: 0.6rem;
		justify-content: center;
		flex-wrap: wrap;
	}

	.center {
		text-align: center;
	}

	.answer {
		display: flex;
		gap: 0.8rem;
	}

	.answer input {
		font-size: 22px;
	}

	.answer .btn {
		min-height: 48px;
	}

	.skip {
		align-self: center;
		background: none;
		border: none;
		font-size: 16px;
		text-decoration: underline;
	}

	.review {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}

	.verdict {
		font-size: 24px;
		font-family: var(--titleFont);
	}

	.good {
		color: var(--primary);
	}

	.bad {
		color: #ff9c9c;
	}

	.expected {
		font-size: 24px;
		color: var(--primary);
	}

	.wrong {
		color: #ff9c9c;
		text-decoration: underline wavy;
		text-underline-offset: 4px;
	}

	.reading {
		font-size: 22px;
	}

	.vocab {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		border-top: 1px solid var(--border);
		padding-top: 0.8rem;
		font-size: 18px;
	}

	.word {
		color: var(--secondary);
		font-size: 22px;
	}

	.next {
		align-self: flex-end;
		min-height: 48px;
	}

	.big {
		font-size: 40px;
		font-family: var(--titleFont);
		color: var(--secondary);
	}

	.recap {
		width: 100%;
		max-height: 50vh;
		overflow: auto;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		font-size: 18px;
	}

	.recap li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		border-bottom: 1px solid var(--border);
		padding: 0.2rem 0;
	}

	.buttons {
		display: flex;
		gap: 0.8rem;
		flex-wrap: wrap;
	}

	@media (max-width: 600px) {
		.card {
			padding: 1rem;
		}

		.prompt {
			font-size: 26px;
		}

		.romaji {
			font-size: 22px;
		}

		.answer {
			flex-direction: column;
		}

		.next {
			align-self: stretch;
		}
	}
</style>
