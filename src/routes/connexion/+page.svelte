<script lang="ts">
	import { enhance } from '$app/forms';
	import Cta from '$lib/components/Cta.svelte';

	let { form } = $props();
</script>

<div class="auth">
	<div class="panel">
		<h1 class="section-title"><span>Connexion</span></h1>
		<p class="muted">Apprendre les kana et les kanji, une chanson à la fois.</p>
		<form method="POST" use:enhance>
			<label>Identifiant <input name="login" autocomplete="username" required value={form?.login ?? ''} /></label>
			<label>Mot de passe <input name="password" type="password" autocomplete="current-password" required /></label>
			{#if form?.error}<p class="message-error">{form.error}</p>{/if}
			<Cta text="Se connecter" dragon="Guizamark" />
		</form>
		<p class="muted">Pas encore de compte ? <a href="/inscription">Inscription avec un code d’invitation</a></p>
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
