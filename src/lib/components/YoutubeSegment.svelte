<script lang="ts" module>
	// Charge une seule fois l'API du lecteur YouTube.
	let apiReady: Promise<void> | null = null;

	function loadApi(): Promise<void> {
		if (apiReady) return apiReady;
		apiReady = new Promise((resolve) => {
			const w = window as unknown as { YT?: { Player: unknown }; onYouTubeIframeAPIReady?: () => void };
			if (w.YT?.Player) return resolve();
			const previous = w.onYouTubeIframeAPIReady;
			w.onYouTubeIframeAPIReady = () => {
				previous?.();
				resolve();
			};
			const s = document.createElement('script');
			s.src = 'https://www.youtube.com/iframe_api';
			document.head.append(s);
		});
		return apiReady;
	}
</script>

<script lang="ts">
	import { onDestroy, onMount } from 'svelte';

	// Lecteur YouTube qui ne joue qu'un passage de la chanson (un vers), avec le décalage de la chanson.
	let {
		videoId,
		offsetMs = 0,
		hidden = false
	}: { videoId: string; offsetMs?: number; hidden?: boolean } = $props();

	type Player = {
		seekTo(s: number, allow: boolean): void;
		playVideo(): void;
		pauseVideo(): void;
		getCurrentTime(): number;
		destroy(): void;
	};

	let host: HTMLDivElement;
	let player: Player | null = null;
	let ready = $state(false);
	let failed = $state(false);
	let stopAt = 0;
	let timer: ReturnType<typeof setInterval> | undefined;
	let queued: [number, number] | null = null;

	onMount(async () => {
		await loadApi();
		const YT = (window as unknown as { YT: { Player: new (el: HTMLElement, opts: unknown) => Player } }).YT;
		player = new YT.Player(host, {
			videoId,
			host: 'https://www.youtube-nocookie.com',
			playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 0, disablekb: 1, fs: 0 },
			events: {
				onReady: () => {
					ready = true;
					if (queued) play(...queued);
				},
				onError: () => (failed = true)
			}
		});
	});

	onDestroy(() => {
		clearInterval(timer);
		player?.destroy();
	});

	/** Joue de `startMs` à `endMs` (temps des paroles). */
	export function play(startMs: number, endMs: number) {
		if (!player || !ready) {
			queued = [startMs, endMs];
			return;
		}
		queued = null;
		clearInterval(timer);
		stopAt = (endMs + offsetMs) / 1000;
		player.seekTo(Math.max(0, (startMs + offsetMs) / 1000), true);
		player.playVideo();
		timer = setInterval(() => {
			if (player && player.getCurrentTime() >= stopAt) {
				player.pauseVideo();
				clearInterval(timer);
			}
		}, 100);
	}

	export function stop() {
		clearInterval(timer);
		player?.pauseVideo();
	}

	export function isReady() {
		return ready;
	}
</script>

<div class="yt" class:hidden>
	<div bind:this={host}></div>
</div>
{#if failed}<p class="message-error small">La vidéo ne peut pas être lue ici (retirée ou intégration refusée).</p>{/if}

<style>
	.yt {
		width: 100%;
		aspect-ratio: 16 / 9;
		border-radius: var(--radius);
		overflow: hidden;
		border: 1px solid var(--border);
	}

	.yt :global(iframe) {
		width: 100%;
		height: 100%;
	}

	/* Caché mais toujours joué : on garde une taille non nulle pour que le navigateur ne le mette pas en pause. */
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
		pointer-events: none;
	}

	.small {
		font-size: 15px;
	}
</style>
