<script lang="ts">
	import { ImageOff } from 'lucide-svelte';
	import { fetchMarketplaceImageUrl } from '$lib/services/marketplace';

	interface Props {
		path: string;
		alt: string;
		class?: string;
	}

	let { path, alt, class: className = '' }: Props = $props();

	let container: HTMLDivElement;
	let url = $state('');
	let failed = $state(false);

	// As fotos precisam do token, por isso são pedidas pela app e só quando ficam visíveis.
	$effect(() => {
		const imagePath = path;
		let cancelled = false;
		let objectUrl = '';
		const observer = new IntersectionObserver(
			async ([entry]) => {
				if (!entry.isIntersecting) return;
				observer.disconnect();
				try {
					objectUrl = await fetchMarketplaceImageUrl(imagePath);
					if (cancelled) URL.revokeObjectURL(objectUrl);
					else url = objectUrl;
				} catch {
					failed = true;
				}
			},
			{ rootMargin: '200px' }
		);
		observer.observe(container);

		return () => {
			cancelled = true;
			observer.disconnect();
			URL.revokeObjectURL(objectUrl);
			url = '';
			failed = false;
		};
	});
</script>

<div bind:this={container} class="flex items-center justify-center overflow-hidden bg-bg {className}">
	{#if url}
		<img src={url} {alt} class="h-full w-full object-cover" />
	{:else if failed}
		<ImageOff class="h-6 w-6 text-gray-3" aria-label="Fotografia indisponível" />
	{:else}
		<div class="h-full w-full animate-pulse bg-gray-1"></div>
	{/if}
</div>
