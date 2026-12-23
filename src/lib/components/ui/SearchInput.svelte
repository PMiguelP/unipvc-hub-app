<script lang="ts">
	import { Search, X } from 'lucide-svelte';

	interface Props {
		value: string;
		placeholder?: string;
		ariaLabel?: string;
	}

	let { value = $bindable(''), placeholder = 'Pesquisar...', ariaLabel = 'Pesquisar' }: Props =
		$props();
</script>

<div class="relative">
	<Search
		class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
	/>
	<input
		type="search"
		bind:value
		{placeholder}
		aria-label={ariaLabel}
		class="min-h-11 w-full rounded-xl border border-gray-2 bg-surface py-2.5 pr-10 pl-10 text-sm text-text transition placeholder:text-gray-3 focus:border-yellow focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
	/>
	{#if value}
		<button
			type="button"
			onclick={() => (value = '')}
			aria-label="Limpar pesquisa"
			class="absolute top-1/2 right-2.5 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-text-muted transition hover:bg-bg hover:text-text"
		>
			<X class="h-3.5 w-3.5" />
		</button>
	{/if}
</div>
