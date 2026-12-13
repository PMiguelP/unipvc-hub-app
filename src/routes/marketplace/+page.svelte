<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { ArrowRight, MapPin, MessageSquare, Plus, Search, Tag } from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import {
		fetchMarketplaceItems,
		formatListingPrice,
		LISTING_CATEGORIES,
		LISTING_TYPES,
		listingTypeBadgeClass
	} from '$lib/services/marketplace';
	import type { ListingCategory, ListingKind, ListingType } from '$lib/types/domain';

	let search = $state('');
	let selectedKind = $state<ListingKind | ''>('');
	let selectedCategory = $state<ListingCategory | ''>('');
	let selectedType = $state<ListingType | ''>('');

	const itemsQuery = createQuery(() => ({
		queryKey: queryKeys.marketplace.list({
			search,
			kind: selectedKind,
			category: selectedCategory,
			type: selectedType
		}),
		queryFn: () =>
			fetchMarketplaceItems({
				search,
				kind: selectedKind,
				category: selectedCategory,
				type: selectedType
			})
	}));

	let hasActiveFilters = $derived(
		Boolean(search.trim() || selectedKind || selectedCategory || selectedType)
	);

	function clearFilters() {
		search = '';
		selectedKind = '';
		selectedCategory = '';
		selectedType = '';
	}
</script>

<svelte:head>
	<title>Marketplace · UniPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
		<div class="space-y-1.5">
			<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
				MARKETPLACE &nbsp;/&nbsp; CAMPUS
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-text">Compra, troca ou doa.</h1>
			<p class="text-sm text-text-muted">Artigos partilhados por estudantes do campus.</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<a
				href="/marketplace/conversas"
				class="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-2 bg-surface px-4 py-2.5 text-xs font-semibold text-text transition hover:border-yellow hover:text-yellow"
			>
				<MessageSquare class="h-4 w-4 text-yellow" />
				<span>Mensagens</span>
			</a>
			<a
				href="/marketplace/novo"
				class="inline-flex items-center justify-center gap-2 rounded-xl bg-yellow px-4 py-2.5 text-xs font-semibold text-bg-deep transition hover:bg-amber"
			>
				<Plus class="h-4 w-4" />
				<span>Publicar artigo</span>
			</a>
		</div>
	</header>

	<div class="relative">
		<Search
			class="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-text-muted"
		/>
		<input
			type="search"
			bind:value={search}
			placeholder="Pesquisar livros, material, tecnologia..."
			aria-label="Pesquisar artigos no marketplace"
			class="w-full rounded-xl border border-gray-2 bg-surface py-3 pr-4 pl-11 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
		/>
	</div>

	<div class="space-y-3">
		<div class="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
			<button
				type="button"
				onclick={() => (selectedCategory = '')}
				class="cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition {selectedCategory === ''
					? 'border-yellow bg-yellow text-bg-deep'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Todas
			</button>
			{#each LISTING_CATEGORIES as category}
				<button
					type="button"
					onclick={() =>
						(selectedCategory = selectedCategory === category ? '' : category)}
					class="cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition {selectedCategory === category
						? 'border-yellow bg-yellow text-bg-deep'
						: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
				>
					{category}
				</button>
			{/each}
		</div>

		<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por modalidade">
			<button
				type="button"
				onclick={() => (selectedKind = '')}
				class="cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition {selectedKind === ''
					? 'border-gray-3 bg-bg text-text'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Ofertas e pedidos
			</button>
			<button
				type="button"
				onclick={() => (selectedKind = selectedKind === 'offer' ? '' : 'offer')}
				class="cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition {selectedKind === 'offer'
					? 'border-yellow bg-yellow/15 text-yellow'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Ofertas
			</button>
			<button
				type="button"
				onclick={() => (selectedKind = selectedKind === 'request' ? '' : 'request')}
				class="cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition {selectedKind === 'request'
					? 'border-info bg-info/15 text-info'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Pedidos
			</button>
			<span class="mx-1 h-4 w-px bg-gray-2"></span>
			<button
				type="button"
				onclick={() => (selectedType = '')}
				class="cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition {selectedType === ''
					? 'border-gray-3 bg-bg text-text'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Todos os tipos
			</button>
			{#each LISTING_TYPES as type}
				<button
					type="button"
					onclick={() => (selectedType = selectedType === type ? '' : type)}
					class="cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition {selectedType === type
						? listingTypeBadgeClass(type)
						: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
				>
					{type}
				</button>
			{/each}
		</div>
	</div>

	<section class="space-y-3">
		<div class="flex items-center justify-between">
			<h2 class="text-base font-semibold text-text">Artigos disponíveis</h2>
			<div class="flex items-center gap-3">
				{#if hasActiveFilters}
					<button
						type="button"
						onclick={clearFilters}
						class="cursor-pointer text-xs font-semibold text-yellow hover:underline"
					>
						Limpar filtros
					</button>
				{/if}
				<span class="text-xs text-text-muted">
					{itemsQuery.data?.length ?? 0}
					{(itemsQuery.data?.length ?? 0) === 1 ? 'artigo' : 'artigos'}
				</span>
			</div>
		</div>

		{#if itemsQuery.isPending}
			<div class="grid gap-3 md:grid-cols-2">
				<div class="h-44 animate-pulse rounded-2xl bg-surface"></div>
				<div class="h-44 animate-pulse rounded-2xl bg-surface"></div>
				<div class="h-44 animate-pulse rounded-2xl bg-surface"></div>
				<div class="h-44 animate-pulse rounded-2xl bg-surface"></div>
			</div>
		{:else if itemsQuery.error}
			<div class="rounded-2xl border border-danger/30 bg-surface p-6 text-center">
				<p class="text-sm font-medium text-text">Não foi possível carregar os artigos.</p>
				<button
					type="button"
					onclick={() => itemsQuery.refetch()}
					class="mt-3 cursor-pointer rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep"
				>
					Tentar novamente
				</button>
			</div>
		{:else if itemsQuery.data && itemsQuery.data.length > 0}
			<div class="grid gap-3 md:grid-cols-2">
				{#each itemsQuery.data as item}
					<a
						href={`/marketplace/${item.id}`}
						class="group flex flex-col justify-between gap-4 rounded-2xl border border-gray-2 bg-surface p-5 transition hover:border-yellow"
					>
						<div class="space-y-3">
							<div class="flex items-center justify-between gap-2">
								<span
									class="rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide {listingTypeBadgeClass(
										item.type
									)}"
								>
									{item.type}
								</span>
								<span class="text-[11px] font-medium text-text-muted">
									{item.category}
								</span>
							</div>

							<div>
								<h3
									class="text-base font-semibold text-text transition group-hover:text-yellow"
								>
									{item.title}
								</h3>
								<p class="mt-1 line-clamp-2 text-xs text-text-muted">
									{item.subtitle}
								</p>
							</div>
						</div>

						<div class="space-y-3 border-t border-gray-1 pt-3">
							<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
								{#if item.condition}
									<span class="inline-flex items-center gap-1">
										<Tag class="h-3.5 w-3.5 text-yellow" />
										{item.condition}
									</span>
								{/if}
								<span class="inline-flex items-center gap-1">
									<MapPin class="h-3.5 w-3.5 text-yellow" />
									{item.meetupLocation}
								</span>
							</div>

							<div class="flex items-center justify-between">
								<span class="text-lg font-extrabold text-text">
									{formatListingPrice(item)}
								</span>
								<span
									class="inline-flex items-center gap-1 text-xs font-semibold text-text-muted transition group-hover:text-yellow"
								>
									Ver artigo
									<ArrowRight class="h-3.5 w-3.5" />
								</span>
							</div>
						</div>
					</a>
				{/each}
			</div>
		{:else}
			<div class="rounded-2xl border border-gray-2 bg-surface p-8 text-center">
				<p class="text-sm font-medium text-text">Nenhum artigo encontrado.</p>
				<p class="mt-1 text-xs text-text-muted">
					Tenta ajustar a pesquisa ou publica um novo anúncio.
				</p>
				<div class="mt-4 flex flex-wrap justify-center gap-2">
					{#if hasActiveFilters}
						<button
							type="button"
							onclick={clearFilters}
							class="cursor-pointer rounded-xl border border-gray-2 bg-bg px-4 py-2 text-xs font-semibold text-text transition hover:border-yellow"
						>
							Limpar filtros
						</button>
					{/if}
					<a
						href="/marketplace/novo"
						class="inline-flex items-center gap-1.5 rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep transition hover:bg-amber"
					>
						<Plus class="h-3.5 w-3.5" />
						Publicar artigo
					</a>
				</div>
			</div>
		{/if}
	</section>
</div>
