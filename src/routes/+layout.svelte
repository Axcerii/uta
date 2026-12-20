<script lang="ts">
	import '../app.css';
	import Header from '$lib/components/Header.svelte';

	let { data, children } = $props();
</script>

<svelte:head>
	<title>Uta · 歌</title>
</svelte:head>

<Header user={data.user} />
<main>
	{@render children()}
</main>
