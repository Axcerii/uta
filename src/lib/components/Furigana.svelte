<script lang="ts">
	import { rubyParts } from '$lib/furigana';
	import type { Token } from '$lib/japanese';

	// Ligne japonaise avec ses lectures au-dessus des kanji.
	let { tokens, text }: { tokens: Token[]; text: string } = $props();
</script>

<span class="jp line">
	{#if tokens.length}
		{#each tokens as token}
			{#each rubyParts(token) as part}
				{#if part.rt}<ruby>{part.text}<rt>{part.rt}</rt></ruby>{:else}{part.text}{/if}
			{/each}
		{/each}
	{:else}
		{text}
	{/if}
</span>

<style>
	.line {
		line-height: 2.2;
	}

	rt {
		font-size: 0.5em;
		color: var(--secondary);
	}
</style>
