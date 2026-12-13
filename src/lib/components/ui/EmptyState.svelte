<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description?: string;
		tone?: 'default' | 'danger';
		icon?: Snippet;
		actions?: Snippet;
	}

	let { title, description, tone = 'default', icon, actions }: Props = $props();
</script>

<div
	class="rounded-2xl border bg-surface p-7 text-center {tone === 'danger'
		? 'border-danger/35'
		: 'border-gray-2'}"
>
	{#if icon}
		<div
			class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-bg text-yellow"
		>
			{@render icon()}
		</div>
	{/if}
	<p class="text-sm font-semibold text-text">{title}</p>
	{#if description}
		<p class="mx-auto mt-1 max-w-sm text-xs text-text-muted">{description}</p>
	{/if}
	{#if actions}
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			{@render actions()}
		</div>
	{/if}
</div>
