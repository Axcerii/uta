<script lang="ts">
	import Cta from '$lib/components/Cta.svelte';

	let { data } = $props();
	let filter = $state('');

	let shown = $derived(
		data.songs.filter((s) => `${s.title} ${s.artist}`.toLowerCase().includes(filter.trim().toLowerCase()))
	);
</script>

<div class="page">
	<div class="head">
		<h1 class="section-title"><span>Chansons</span> :</h1>
		<div class="actions">
			{#if data.songs.length > 6}
				<input placeholder="Filtrer…" bind:value={filter} aria-label="Filtrer les chansons" />
			{/if}
			<div class="add"><Cta href="/chercher" text="Ajouter une chanson" dragon="Yinva" /></div>
		</div>
	</div>

	{#if !data.songs.length}
		<div class="panel">
			<p>Aucune chanson pour l’instant. Cherche un opening ou un morceau vocaloid : la première personne qui le choisit le prépare pour tout le monde.</p>
		</div>
	{:else}
		<ul class="grid">
			{#each shown as song (song.id)}
				<li>
					<a class="card panel" href="/chanson/{song.id}">
						{#if song.youtube_id}
							<img src="https://i.ytimg.com/vi/{song.youtube_id}/mqdefault.jpg" alt="" loading="lazy" />
						{:else}
							<div class="noimg jp">歌</div>
						{/if}
						<div class="info">
							<strong>{song.title}</strong>
							<span class="muted">{song.artist}</span>
							<span class="meta muted">
								{song.line_count} vers
								{#if !song.translation_lang}· sans traduction{/if}
								{#if !song.youtube_id}· sans musique{/if}
							</span>
							{#if song.my_best != null}
								<span class="best">Record : {song.my_best} pts · {song.my_precision} %</span>
							{/if}
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.actions {
		display: flex;
		gap: 1rem;
		align-items: center;
		flex-wrap: wrap;
	}

	.actions input {
		width: 220px;
	}

	.add {
		width: 260px;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 1rem;
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		height: 100%;
		padding: 0.8rem;
		transition: var(--transition);
	}

	.card:hover {
		border-color: var(--accent);
		transform: translateY(-2px);
	}

	img,
	.noimg {
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: var(--radius);
	}

	.noimg {
		display: grid;
		place-items: center;
		font-size: 48px;
		background: var(--surface-raised);
		color: var(--primary);
	}

	.info {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	.meta {
		font-size: 16px;
	}

	.best {
		color: var(--secondary);
		font-size: 16px;
	}

	@media (max-width: 600px) {
		.add,
		.actions,
		.actions input {
			width: 100%;
		}
	}
</style>
