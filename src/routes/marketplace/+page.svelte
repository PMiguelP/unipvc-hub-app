<script lang="ts">
	import { createInfiniteQuery } from '@tanstack/svelte-query';
	import { ArrowRight, MessageSquare, Plus, ShoppingBag, Tag, User } from 'lucide-svelte';
	import ListingImage from '$lib/components/ListingImage.svelte';
	import { Button, EmptyState, PageHeader, SearchInput } from '$lib/components/ui';
	import { queryKeys } from '$lib/query/client';
	import {
		fetchMarketplaceItems,
		formatListingPrice,
		LISTING_CATEGORIES,
		LISTING_TYPES,
		listingKindBadgeClass,
		listingKindLabel,
		listingTypeBadgeClass,
		listingTypeLabel
	} from '$lib/services/marketplace';
	import type { ListingCategory, ListingKind, ListingType } from '$lib/types/domain';

	let search = $state('');
	let selectedKind = $state<ListingKind | ''>('');
	let selectedCategory = $state<ListingCategory | ''>('');
	let selectedType = $state<ListingType | ''>('');

	const itemsQuery = createInfiniteQuery(() => ({
		queryKey: queryKeys.marketplace.list({
			search,
			kind: selectedKind,
			category: selectedCategory,
			type: selectedType
		}),
		initialPageParam: 1,
		queryFn: ({ pageParam }) =>
			fetchMarketplaceItems({
				page: pageParam,
				limit: 20,
				search,
				kind: selectedKind,
				category: selectedCategory,
				type: selectedType
			}),
		getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined)
	}));

	let items = $derived(itemsQuery.data?.pages.flatMap((p) => p.data) ?? []);
	let totalItems = $derived(itemsQuery.data?.pages[0]?.meta.total ?? items.length);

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
	<title>Marketplace · UNIPVC Hub</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="MARKETPLACE / CAMPUS"
		title="Compra, empresta ou doa."
		subtitle="Artigos partilhados por estudantes do campus."
	>
		{#snippet actions()}
			<Button href="/marketplace/conversas" variant="secondary" size="sm">
				<MessageSquare class="h-4 w-4 text-yellow" />
				<span>Mensagens</span>
			</Button>
			<Button href="/marketplace/novo" variant="primary" size="sm">
				<Plus class="h-4 w-4" />
				<span>Publicar</span>
			</Button>
		{/snippet}
	</PageHeader>

	<SearchInput
		bind:value={search}
		placeholder="Pesquisar livros, material, tecnologia..."
		ariaLabel="Pesquisar artigos no marketplace"
	/>

	<div class="space-y-2.5">
		<div
			class="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
			role="group"
			aria-label="Filtrar por categoria"
		>
			<button
				type="button"
				onclick={() => (selectedCategory = '')}
				class="min-h-9 shrink-0 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition active:scale-95 {selectedCategory === ''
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
					class="min-h-9 shrink-0 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition active:scale-95 {selectedCategory === category
						? 'border-yellow bg-yellow text-bg-deep'
						: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
				>
					{category}
				</button>
			{/each}
		</div>

		<div
			class="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
			role="group"
			aria-label="Filtrar por modalidade"
		>
			<button
				type="button"
				onclick={() => (selectedKind = '')}
				class="min-h-8 shrink-0 cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition active:scale-95 {selectedKind === ''
					? 'border-gray-3 bg-bg text-text'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Ofertas e pedidos
			</button>
			<button
				type="button"
				onclick={() => (selectedKind = selectedKind === 'offer' ? '' : 'offer')}
				class="min-h-8 shrink-0 cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition active:scale-95 {selectedKind === 'offer'
					? 'border-yellow bg-yellow/15 text-yellow'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Ofertas
			</button>
			<button
				type="button"
				onclick={() => (selectedKind = selectedKind === 'request' ? '' : 'request')}
				class="min-h-8 shrink-0 cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition active:scale-95 {selectedKind === 'request'
					? 'border-info bg-info/15 text-info'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Pedidos
			</button>
			<span class="mx-0.5 h-4 w-px shrink-0 bg-gray-2"></span>
			{#each LISTING_TYPES as type}
				<button
					type="button"
					onclick={() => (selectedType = selectedType === type ? '' : type)}
					class="min-h-8 shrink-0 cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-semibold transition active:scale-95 {selectedType === type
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
				<span class="text-xs text-text-muted tabular-nums">
					{totalItems}
					{totalItems === 1 ? 'artigo' : 'artigos'}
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
			<EmptyState title="Não foi possível carregar os artigos." tone="danger">
				{#snippet actions()}
					<Button size="sm" onclick={() => itemsQuery.refetch()}>Tentar novamente</Button>
				{/snippet}
			</EmptyState>
		{:else if items.length > 0}
			<div class="grid gap-3 md:grid-cols-2">
				{#each items as item}
					<a
						href={`/marketplace/${item.id}`}
						class="group flex flex-col gap-4 overflow-hidden rounded-2xl border border-gray-2 bg-surface p-4 transition active:scale-[0.99] hover:border-yellow sm:p-5"
					>
						{#if item.images.length > 0}
							<ListingImage
								path={item.images[0]}
								alt={item.title}
								class="-mx-4 -mt-4 h-44 sm:-mx-5 sm:-mt-5"
							/>
						{/if}
						<div class="space-y-3">
							<div class="flex items-center justify-between gap-2">
								<div class="flex flex-wrap gap-1.5">
									<span
										class="rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide {listingKindBadgeClass(
											item.kind
										)}"
									>
										{listingKindLabel(item.kind)}
									</span>
									<span
										class="rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide {listingTypeBadgeClass(
											item.type
										)}"
									>
										{listingTypeLabel(item.type, item.kind)}
									</span>
								</div>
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
									{item.description}
								</p>
							</div>
						</div>

						<div class="mt-auto space-y-3 border-t border-gray-1 pt-3">
							<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
								{#if item.condition}
									<span class="inline-flex items-center gap-1">
										<Tag class="h-3.5 w-3.5 text-yellow" />
										{item.condition}
									</span>
								{/if}
								<span class="inline-flex items-center gap-1">
									<User class="h-3.5 w-3.5 text-yellow" />
									{item.meetupLocation}
								</span>
							</div>

							<div class="flex items-center justify-between">
								<span class="text-lg font-extrabold tabular-nums text-text">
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

			{#if itemsQuery.hasNextPage}
				<div class="flex justify-center pt-2">
					<Button
						variant="secondary"
						size="sm"
						disabled={itemsQuery.isFetchingNextPage}
						onclick={() => itemsQuery.fetchNextPage()}
					>
						{itemsQuery.isFetchingNextPage ? 'A carregar...' : 'Carregar mais'}
					</Button>
				</div>
			{/if}
		{:else}
			<EmptyState
				title="Nenhum artigo encontrado."
				description="Tenta ajustar a pesquisa ou publica um novo anúncio."
			>
				{#snippet icon()}
					<ShoppingBag class="h-5 w-5" />
				{/snippet}
				{#snippet actions()}
					{#if hasActiveFilters}
						<Button variant="secondary" size="sm" onclick={clearFilters}>Limpar filtros</Button>
					{/if}
					<Button href="/marketplace/novo" size="sm">
						<Plus class="h-3.5 w-3.5" />
						<span>Publicar artigo</span>
					</Button>
				{/snippet}
			</EmptyState>
		{/if}
	</section>
</div>
