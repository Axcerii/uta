<script lang="ts">
	import { page } from '$app/state';

	let { user }: { user: App.Locals['user'] } = $props();
	let open = $state(false);

	const active = (href: string) => (href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href));
</script>

<header>
	<a href="/" class="logo">
		<span class="kanji jp">歌</span>
		<span class="name">Uta</span>
	</a>
	{#if user}
		<button class="burger" aria-label="Menu" aria-expanded={open} onclick={() => (open = !open)}>☰</button>
		<nav class:open>
			<a href="/" class:active={active('/')} onclick={() => (open = false)}>Chansons</a>
			<a href="/chercher" class:active={active('/chercher')} onclick={() => (open = false)}>Ajouter</a>
			<form method="POST" action="/deconnexion">
				<button>Déconnexion</button>
			</form>
		</nav>
	{/if}
</header>

<style>
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		height: 80px;
		padding: 0 2rem;
		border-bottom: 2px solid var(--primary);
		background-color: var(--background);
		position: relative;
	}

	.logo {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		transition: var(--transition);
	}

	.logo:hover {
		color: var(--accent);
	}

	.kanji {
		font-size: 40px;
		color: var(--primary);
	}

	.name {
		font-family: var(--titleFont);
		font-size: 34px;
	}

	nav {
		display: flex;
		align-items: center;
		gap: 2rem;
	}

	nav a,
	nav button {
		background: none;
		border: none;
		color: var(--foreground);
		font-size: 20px;
		padding: 0.3rem 0;
		border-bottom: 2px solid transparent;
		transition: var(--transition);
	}

	nav a:hover,
	nav button:hover,
	nav a.active {
		border-bottom-color: var(--accent);
		color: var(--accent);
	}

	.burger {
		display: none;
		background: none;
		border: 1px solid var(--primary);
		border-radius: var(--radius);
		color: var(--foreground);
		font-size: 24px;
		width: 44px;
		height: 44px;
	}

	@media (max-width: 600px) {
		header {
			padding: 0 1rem;
		}

		.burger {
			display: block;
		}

		nav {
			display: none;
			position: absolute;
			top: 100%;
			left: 0;
			right: 0;
			flex-direction: column;
			gap: 1rem;
			padding: 1rem;
			background-color: var(--background);
			border-bottom: 2px solid var(--primary);
			z-index: 50;
		}

		nav.open {
			display: flex;
		}
	}
</style>
