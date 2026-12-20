<script lang="ts">
	import { enhance } from '$app/forms';
	import YoutubeSegment from '$lib/components/YoutubeSegment.svelte';

	let { data, form } = $props();
	let player = $state<YoutubeSegment>();
	let offset = $state(0);
	let busy = $state(false);
	$effect.pre(() => {
		offset = data.song.offset_ms / 1000;
	});

	const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
	const spaced = (tokens: { kana: string; surface: string }[], kana: string) =>
		tokens.length ? tokens.map((t) => t.kana || t.surface).join(' ') : kana;

	const pending = () => {
		busy = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = false;
		};
	};
</script>

<div class="page">
	<a class="muted" href="/chanson/{data.song.id}">← {data.song.title}</a>
	<h1 class="section-title"><span>Réglages de la chanson</span> :</h1>

	{#if form?.error}<p class="message-error">{form.error}</p>{/if}
	{#if form?.ok}<p class="message-success">{form.ok}</p>{/if}

	<section class="panel block">
		<h2 class="section-title"><span>Musique</span></h2>
		<p class="muted small">
			Le vers est joué depuis la vidéo YouTube. Si la vidéo n’a pas exactement le même début que les paroles (intro
			plus longue, version TV…), règle le décalage : positif si la musique arrive plus tard que le texte.
		</p>
		<form method="POST" action="?/video" use:enhance={pending} class="row">
			<label class="grow">Lien YouTube
				<input name="youtube" value={data.song.youtube_id ? `https://youtu.be/${data.song.youtube_id}` : ''} placeholder="https://www.youtube.com/watch?v=…" />
			</label>
			<label>Décalage (s)
				<input name="offset" type="number" step="0.1" bind:value={offset} />
			</label>
			<button class="btn btn-accent" disabled={busy}>Enregistrer</button>
		</form>
		{#if data.youtubeSearch}
			<form method="POST" action="?/findVideo" use:enhance={pending}>
				<button class="btn btn-small" disabled={busy}>Chercher la vidéo automatiquement</button>
			</form>
		{/if}
		{#if data.song.youtube_id}
			<div class="preview">
				<YoutubeSegment bind:this={player} videoId={data.song.youtube_id} offsetMs={offset * 1000} />
			</div>
			<p class="muted small">Clique sur ▶ à côté d’un vers ci-dessous pour vérifier le calage avec le décalage actuel (avant même d’enregistrer).</p>
		{/if}
	</section>

	<section class="panel block">
		<h2 class="section-title"><span>Traduction</span></h2>
		{#if data.translation}
			<form method="POST" action="?/retranslate" use:enhance={pending}>
				<button class="btn" disabled={busy}>{busy ? 'Traduction…' : data.song.translation_lang ? 'Refaire la traduction par IA' : 'Traduire par IA'}</button>
			</form>
		{:else}
			<p class="muted">La traduction automatique n’est pas configurée sur le serveur (GEMINI_API_KEY). Tu peux traduire les vers à la main ci-dessous.</p>
		{/if}
	</section>

	<section class="panel block">
		<h2 class="section-title"><span>Vers</span></h2>
		<p class="muted small">
			Le dictionnaire se trompe parfois de lecture (surtout les lectures poétiques des chansons). Corrige la lecture en
			kana, mots séparés par des espaces : le romaji attendu est recalculé.
		</p>
		<ol class="lines">
			{#each data.lines as line (line.id)}
				<li>
					<form method="POST" action="?/line" use:enhance={pending}>
						<input type="hidden" name="line" value={line.id} />
						<div class="line-head">
							{#if data.song.youtube_id}
								<button type="button" class="btn btn-small" onclick={() => player?.play(line.startMs, line.endMs)} aria-label="Écouter le vers">▶</button>
							{/if}
							<span class="muted small">{fmt(line.startMs)}</span>
							<span class="jp text">{line.text}</span>
						</div>
						<div class="fields">
							<input class="jp" name="kana" value={spaced(line.tokens, line.kana)} aria-label="Lecture en kana" />
							<input name="translation" value={line.translation} placeholder="Traduction" aria-label="Traduction" />
							<button class="btn btn-small" disabled={busy}>OK</button>
						</div>
						<p class="muted small">{line.romaji}</p>
					</form>
				</li>
			{/each}
		</ol>
	</section>

	{#if data.isAdmin}
		<section class="panel block">
			<h2 class="section-title"><span>Supprimer</span></h2>
			<form method="POST" action="?/delete" onsubmit={(e) => { if (!confirm('Supprimer la chanson et ses scores ?')) e.preventDefault(); }}>
				<button class="btn btn-danger">Supprimer la chanson</button>
			</form>
		</section>
	{/if}
</div>

<style>
	.block {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}

	.small {
		font-size: 15px;
	}

	.row {
		display: flex;
		gap: 0.8rem;
		align-items: end;
		flex-wrap: wrap;
	}

	.row label:not(.grow) {
		width: 140px;
	}

	.grow {
		flex: 1;
		min-width: 240px;
	}

	.row .btn {
		min-height: 48px;
	}

	.preview {
		width: min(400px, 100%);
	}

	.lines {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}

	.lines li {
		border-bottom: 1px solid var(--border);
		padding-bottom: 0.6rem;
	}

	.line-head {
		display: flex;
		gap: 0.6rem;
		align-items: center;
	}

	.text {
		font-size: 22px;
	}

	.fields {
		display: grid;
		grid-template-columns: 1fr 1fr auto;
		gap: 0.5rem;
		margin-top: 0.3rem;
	}

	.fields input {
		height: 40px;
		font-size: 17px;
	}

	@media (max-width: 700px) {
		.fields {
			grid-template-columns: 1fr;
		}
	}
</style>
