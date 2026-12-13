<script lang="ts">
	import type { Snippet } from 'svelte';

	type Tone = 'default' | 'yellow' | 'success' | 'amber' | 'info' | 'danger' | 'live';

	interface Props {
		tone?: Tone;
		class?: string;
		children: Snippet;
	}

	let { tone = 'default', class: className = '', children }: Props = $props();

	const tones: Record<Tone, string> = {
		default: 'border-gray-2 bg-bg text-text-muted',
		yellow: 'border-yellow/30 bg-yellow/15 text-yellow',
		success: 'border-success/30 bg-success/15 text-success',
		amber: 'border-amber/30 bg-amber/15 text-amber',
		info: 'border-info/30 bg-info/15 text-info',
		danger: 'border-danger/30 bg-danger/15 text-danger',
		live: 'border-success/30 bg-success/10 text-success'
	};
</script>

<span
	class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide {tones[tone]} {className}"
>
	{#if tone === 'live'}
		<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-success"></span>
	{/if}
	{@render children()}
</span>
