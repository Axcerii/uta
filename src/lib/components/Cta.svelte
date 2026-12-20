<script lang="ts">
	// Bouton principal de Last Fragment : fond d'un dragon, son logo en filigrane.
	const DARK = ['Shizari', 'Pestia', 'Chronos', 'Goliath', 'Drii'];

	let {
		dragon = 'Guizamark',
		text,
		href,
		onClick,
		disabled = false
	}: { dragon?: string; text: string; href?: string; onClick?: () => void; disabled?: boolean } = $props();

	let dark = $derived(DARK.includes(dragon));
	let style = $derived(`--c: var(--${dragon}); --ink: ${dark ? '#fff' : '#1b1b1b'}`);
</script>

{#if href}
	<a class="cta" class:dark {href} {style}>
		<img src="/dragons/{dragon}.svg" alt="" />
		{text}
	</a>
{:else}
	<button class="cta" class:dark type={onClick ? 'button' : 'submit'} {style} onclick={onClick} {disabled}>
		<img src="/dragons/{dragon}.svg" alt="" />
		{text}
	</button>
{/if}

<style>
	.cta {
		font-size: 20px;
		width: 100%;
		border-radius: var(--radius);
		height: 48px;
		border: 1px solid var(--Yinva);
		background-color: var(--c);
		color: var(--ink);
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		position: relative;
		font-family: var(--textFont);
		overflow: hidden;
		transition: all ease-in-out 200ms;
	}

	.cta:hover {
		opacity: 0.8;
	}

	.cta:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	img {
		position: absolute;
		opacity: 0.3;
		height: 100%;
		width: auto;
		top: 0;
		right: 20%;
	}

	.dark img {
		filter: invert(1);
	}
</style>
