<script lang="ts">
	import Cta from '$lib/components/Cta.svelte';
	import { LEVELS, LEVEL_RULES, MODES, MODE_HELP, MODE_LABELS, MODE_MULTIPLIER, type Level, type Mode } from '$lib/game';

	let { data } = $props();
	let mode = $state<Mode>('kana');
	let level = $state<Level>('facile');
	let start = $state(1);
	let count = $state(0);
	$effect.pre(() => {
		count = data.lineCount;
	});
	const clampedStart = $derived(Math.min(Math.max(1, Math.round(start) || 1), data.lineCount));
	const clampedCount = $derived(Math.min(Math.max(1, Math.round(count) || 1), data.lineCount - clampedStart + 1));
	const full = $derived(clampedStart === 1 && clampedCount === data.lineCount);
	const href = $derived(
		`/chanson/${data.song.id}/jouer?mode=${mode}&niveau=${level}` + (full ? '' : `&debut=${clampedStart}&nombre=${clampedCount}`)
	);

	const DRAGON: Record<Mode, string> = { romaji: 'Guizamark', kana: 'Yinva', kanji: 'Pura' };
</script>

<div class="page">
	<div class="title">
		<h1>{data.song.title}</h1>
		<p class="muted">{data.song.artist}{data.song.album ? ` · ${data.song.album}` : ''} · {data.lineCount} vers</p>
	</div>

	<div class="layout">
		<section class="panel setup">
			<h2 class="section-title"><span>Mode</span> :</h2>
			<div class="choices">
				{#each MODES as m}
					<button class="btn btn-accent" class:active={mode === m} onclick={() => (mode = m)} aria-pressed={mode === m}>
						{MODE_LABELS[m]} <small>×{MODE_MULTIPLIER[m]}</small>
					</button>
				{/each}
			</div>
			<p class="muted">{MODE_HELP[mode]}</p>

			<h2 class="section-title"><span>Difficulté</span> :</h2>
			<div class="choices">
				{#each LEVELS as l}
					<button class="btn" class:active={level === l} onclick={() => (level = l)} aria-pressed={level === l}>
						{LEVEL_RULES[l].label} <small>×{LEVEL_RULES[l].multiplier}</small>
					</button>
				{/each}
			</div>
			<ul class="rules">
				<li class:off={!LEVEL_RULES[level].music || !data.song.youtube_id}>
					Musique du vers {LEVEL_RULES[level].music ? (data.song.youtube_id ? 'jouée à chaque vers' : '(pas de vidéo pour cette chanson)') : 'cachée'}
				</li>
				<li class:off={!LEVEL_RULES[level].voice && mode !== 'romaji'}>
					Voix japonaise {LEVEL_RULES[level].voice || mode === 'romaji' ? 'disponible' : 'coupée'}
				</li>
				<li class:off={!LEVEL_RULES[level].translation || !data.song.translation_lang}>
					Traduction {LEVEL_RULES[level].translation ? (data.song.translation_lang ? 'affichée' : '(pas encore traduite)') : 'cachée'}
				</li>
				<li>Après chaque réponse : correction, lecture, traduction et vocabulaire.</li>
			</ul>

			<h2 class="section-title"><span>Vers</span> :</h2>
			<div class="range">
				<label>À partir du vers <input type="number" min="1" max={data.lineCount} bind:value={start} /></label>
				<label>Nombre de vers <input type="number" min="1" max={data.lineCount} bind:value={count} /></label>
				<div class="presets">
					{#each [5, 10, 15] as n}
						{#if n < data.lineCount}
							<button class="btn btn-small" class:active={clampedCount === n} onclick={() => (count = n)}>{n}</button>
						{/if}
					{/each}
					<button class="btn btn-small" class:active={full} onclick={() => { start = 1; count = data.lineCount; }}>Tout ({data.lineCount})</button>
				</div>
			</div>
			<p class="muted small">
				{#if full}Chanson entière : le score entre au classement.{:else}Vers {clampedStart} à {clampedStart + clampedCount - 1} : un extrait est noté mais n’entre pas au classement.{/if}
			</p>

			<Cta {href} text="Jouer" dragon={DRAGON[mode]} />
		</section>

		<section class="panel">
			<h2 class="section-title"><span>Classement</span> :</h2>
			{#if data.leaderboard.length}
				<table>
					<thead><tr><th>Joueur</th><th>Mode</th><th>Score</th><th>Précision</th></tr></thead>
					<tbody>
						{#each data.leaderboard as row}
							<tr>
								<td>{row.login}</td>
								<td>{MODE_LABELS[row.mode as Mode] ?? row.mode} · {LEVEL_RULES[row.level as Level]?.label ?? row.level}</td>
								<td>{row.best_score}</td>
								<td>{row.best_precision} %</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{:else}
				<p class="muted">Personne n’a encore joué cette chanson.</p>
			{/if}
			<p class="edit"><a class="btn btn-small" href="/chanson/{data.song.id}/modifier">Vidéo, décalage et corrections</a></p>
		</section>
	</div>
</div>

<style>
	.title h1 {
		font-size: 40px;
	}

	.layout {
		display: grid;
		grid-template-columns: 3fr 2fr;
		gap: 1.5rem;
		align-items: start;
	}

	.setup {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}

	.choices {
		display: flex;
		gap: 0.6rem;
		flex-wrap: wrap;
	}

	small {
		opacity: 0.7;
		font-size: 14px;
	}

	.range {
		display: flex;
		gap: 0.8rem;
		align-items: end;
		flex-wrap: wrap;
	}

	.range label {
		width: 160px;
		font-size: 17px;
	}

	.presets {
		display: flex;
		gap: 0.4rem;
		flex-wrap: wrap;
		padding-bottom: 6px;
	}

	.small {
		font-size: 16px;
	}

	.rules {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		font-size: 17px;
		margin-bottom: 0.5rem;
	}

	.rules li::before {
		content: '✓ ';
		color: var(--primary);
	}

	.rules li.off {
		color: var(--muted);
	}

	.rules li.off::before {
		content: '✗ ';
		color: var(--danger);
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 17px;
	}

	th {
		text-align: left;
		color: var(--secondary);
		font-weight: normal;
	}

	td,
	th {
		padding: 0.3rem 0.4rem;
		border-bottom: 1px solid var(--border);
	}

	.edit {
		margin-top: 1rem;
	}

	@media (max-width: 800px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
