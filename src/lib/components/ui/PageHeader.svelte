<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ArrowLeft } from 'lucide-svelte';
	import Button from './Button.svelte';

	interface Props {
		eyebrow: string;
		title: string;
		subtitle?: string;
		backHref?: string;
		backLabel?: string;
		actions?: Snippet;
	}

	let { eyebrow, title, subtitle, backHref, backLabel = 'Voltar', actions }: Props = $props();
</script>

<header class="space-y-3">
	{#if backHref}
		<div class="flex items-center justify-between gap-3">
			<div class="flex items-center gap-3">
				<Button href={backHref} variant="secondary" size="icon" aria-label={backLabel}>
					<ArrowLeft class="h-4 w-4" />
				</Button>
				<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">{eyebrow}</p>
			</div>
			{#if actions}
				<div class="flex shrink-0 items-center gap-2">
					{@render actions()}
				</div>
			{/if}
		</div>
		<div class="space-y-1">
			<h1 class="text-2xl font-bold tracking-tight text-text sm:text-3xl">{title}</h1>
			{#if subtitle}
				<p class="text-sm text-text-muted">{subtitle}</p>
			{/if}
		</div>
	{:else}
		<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
			<div class="space-y-1">
				<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">{eyebrow}</p>
				<h1 class="text-2xl font-bold tracking-tight text-text sm:text-3xl">{title}</h1>
				{#if subtitle}
					<p class="text-sm text-text-muted">{subtitle}</p>
				{/if}
			</div>
			{#if actions}
				<div class="flex flex-wrap items-center gap-2">
					{@render actions()}
				</div>
			{/if}
		</div>
	{/if}
</header>
