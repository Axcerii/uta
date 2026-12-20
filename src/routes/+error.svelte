<script lang="ts">
	import { page } from '$app/state';
</script>

<div class="page">
	<h1 class="section-title"><span>{page.status}</span></h1>
	<p>{page.error?.message}</p>
	<p><a class="btn" href="/">Retour aux chansons</a></p>
</div>
