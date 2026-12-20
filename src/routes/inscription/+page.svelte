<script lang="ts">
	import { enhance } from '$app/forms';
	import Cta from '$lib/components/Cta.svelte';

	let { form } = $props();
</script>

<div class="auth">
	<div class="panel">
		<h1 class="section-title"><span>Inscription</span></h1>
		<p class="muted">Uta est réservé aux amis : demande le code d’invitation à qui t’a envoyé le lien.</p>
		<form method="POST" use:enhance>
			<label>Identifiant <input name="login" autocomplete="username" required value={form?.login ?? ''} /></label>
			<label>Mot de passe <input name="password" type="password" autocomplete="new-password" minlength="8" required /></label>
			<label>Code d’invitation <input name="code" autocomplete="off" required /></label>
			{#if form?.error}<p class="message-error">{form.error}</p>{/if}
			<Cta text="Créer mon compte" dragon="Yinva" />
		</form>
		<p class="muted">Déjà inscrit ? <a href="/connexion">Connexion</a></p>
	</div>
</div>

<style>
	.auth {
		display: flex;
		justify-content: center;
		padding: 3rem 1rem;
	}

	.panel {
		width: min(460px, 100%);
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	a {
		text-decoration: underline;
	}
</style>
