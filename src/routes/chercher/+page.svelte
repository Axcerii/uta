<script lang="ts">
	import { enhance } from '$app/forms';
	import { navigating } from '$app/state';

	let { data, form } = $props();
	let pending = $state<number | null>(null);

	const fmt = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');
</script>

<div class="page">
	<h1 class="section-title"><span>Ajouter une chanson</span> :</h1>

	<form class="search" method="GET">
		<input name="q" value={data.q} placeholder="Titre, artiste… (ex. Gurenge LiSA, Senbonzakura)" aria-label="Recherche" />
		<button class="btn" disabled={!!navigating.to}>Chercher</button>
	</form>
	<p class="muted small">
		Les paroles horodatées viennent de LRCLIB : seules les chansons dont les paroles sont en japonais et calées
		vers par vers apparaissent. Choisir une chanson la prépare pour tout le monde
		{#if data.translation}(lectures, traduction, vocabulaire{data.youtube ? ', vidéo' : ''}){/if} : compte quelques
		secondes.
		{#if !data.translation}<br />La traduction automatique n’est pas encore configurée sur le serveur.{/if}
	</p>

	{#if data.error}<p class="message-error">{data.error}</p>{/if}
	{#if form?.error}<p class="message-error">{form.error}</p>{/if}

	{#if data.q && !data.results.length && !data.error}
		<p>Rien trouvé avec des paroles japonaises horodatées. Essaie le titre en japonais ou en romaji, ou le nom de l’artiste.</p>
	{/if}

	<ul class="results">
		{#each data.results as r (r.id)}
			<li class="panel">
				<div class="info">
					<strong>{r.trackName}</strong>
					<span class="muted">{r.artistName}{r.albumName ? ` · ${r.albumName}` : ''} · {fmt(r.duration)}</span>
				</div>
				{#if r.songId}
					<a class="btn" href="/chanson/{r.songId}">Déjà prête, jouer</a>
				{:else}
					<form
						method="POST"
						use:enhance={() => {
							pending = r.id;
							return async ({ update }) => {
								await update();
								pending = null;
							};
						}}
					>
						<input type="hidden" name="lrclib_id" value={r.id} />
						<button class="btn btn-accent" disabled={pending !== null}>
							{pending === r.id ? 'Préparation…' : 'Choisir'}
						</button>
					</form>
				{/if}
			</li>
		{/each}
	</ul>
</div>

<style>
	.search {
		display: flex;
		gap: 1rem;
	}

	.search .btn {
		min-height: 48px;
	}

	.small {
		font-size: 16px;
	}

	.results {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}

	li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		padding: 0.8rem 1.2rem;
	}

	.info {
		display: flex;
		flex-direction: column;
	}

	@media (max-width: 600px) {
		li {
			flex-direction: column;
			align-items: stretch;
		}
	}
</style>
