<script lang="ts">
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowRight, MapPin, Volume2, Wifi, Zap } from 'lucide-svelte';
	import { Badge, Button, EmptyState, PageHeader, SearchInput } from '$lib/components/ui';
	import { queryKeys } from '$lib/query/client';
	import {
		averageOccupancy,
		fetchSpaces,
		filterSpaces,
		formatOccupancy,
		formatRelativeReport,
		QUICK_OCCUPANCY_REACTIONS,
		statusColorClass,
		subscribeSpacesRealtime,
		updateCachedSpace,
		updateSpaceConditions,
		type QuickReaction,
		type SpaceConditionsEvent,
		type SpaceFilter
	} from '$lib/services/spaces';

	const queryClient = useQueryClient();
	let search = $state('');
	let activeFilter = $state<SpaceFilter>('todos');
	let selectedBlock = $state<string>('');
	let flashedSpaceId = $state('');
	let quickError = $state('');

	function flashSpace(id: string) {
		flashedSpaceId = id;
		setTimeout(() => {
			if (flashedSpaceId === id) flashedSpaceId = '';
		}, 1500);
	}

	function applyConditions(event: SpaceConditionsEvent) {
		updateCachedSpace(queryClient, event);
		flashSpace(event.spaceId);
	}

	$effect(() => {
		return subscribeSpacesRealtime({
			onConditionsChanged: applyConditions,
			onReload: () => {
				void queryClient.invalidateQueries({ queryKey: queryKeys.spaces.all });
			}
		});
	});

	const quickReportMutation = createMutation(() => ({
		mutationFn: ({ spaceId, reaction }: { spaceId: string; reaction: QuickReaction }) =>
			updateSpaceConditions({ spaceId, ...reaction.payload }),
		onSuccess: (event) => {
			quickError = '';
			applyConditions(event);
		},
		onError: (err: Error) => {
			quickError = err.message || 'Não foi possível enviar o reporte.';
		}
	}));

	const filters: { id: SpaceFilter; label: string }[] = [
		{ id: 'todos', label: 'Todos' },
		{ id: 'livres', label: 'Livres' },
		{ id: 'silencio', label: 'Silêncio' },
		{ id: 'wifi', label: 'Wi-Fi' }
	];

	const blocks = ['A', 'B', 'C', 'D'];

	const spacesQuery = createQuery(() => ({
		queryKey: queryKeys.spaces.list,
		queryFn: fetchSpaces
	}));

	let spaces = $derived(
		filterSpaces(spacesQuery.data ?? [], { search, filter: activeFilter, block: selectedBlock })
	);

	function toggleBlock(block: string) {
		selectedBlock = selectedBlock === block ? '' : block;
	}
</script>

<svelte:head>
	<title>Espaços · UNIPVC Hub</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="ESPAÇOS / AO VIVO"
		title="Encontra o teu lugar."
		subtitle="Consulta e reporta o movimento em 1 toque."
	>
		{#snippet actions()}
			<Badge tone="live">AO VIVO</Badge>
		{/snippet}
	</PageHeader>

	<SearchInput bind:value={search} placeholder="Pesquisar espaços..." ariaLabel="Pesquisar espaços" />

	<div class="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
		{#each filters as f}
			<button
				type="button"
				onclick={() => (activeFilter = f.id)}
				class="min-h-9 shrink-0 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition active:scale-95 {activeFilter === f.id
					? 'border-yellow bg-yellow text-bg-deep'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				{f.label}
			</button>
		{/each}
	</div>

	<section class="grid gap-4 rounded-2xl border border-gray-2 bg-surface p-4 sm:grid-cols-2 sm:items-center sm:p-5">
		<div class="space-y-1">
			<p class="text-[11px] font-bold tracking-[0.14em] text-text-muted uppercase">VISÃO GERAL</p>
			<div class="flex items-baseline gap-2">
				<span class="text-4xl font-extrabold tabular-nums text-text">{averageOccupancy(spaces)}</span>
				<span class="text-xs text-text-muted">ocupação média</span>
			</div>
		</div>

		<div class="space-y-2">
			<div class="flex items-center justify-between">
				<span class="text-xs font-medium text-text-muted">Filtrar por bloco</span>
				{#if selectedBlock}
					<button
						type="button"
						onclick={() => (selectedBlock = '')}
						class="cursor-pointer text-[11px] font-semibold text-yellow hover:underline"
					>
						Limpar bloco {selectedBlock}
					</button>
				{/if}
			</div>
			<div class="grid grid-cols-4 gap-2">
				{#each blocks as block}
					<button
						type="button"
						onclick={() => toggleBlock(block)}
						class="min-h-11 cursor-pointer rounded-xl border text-xs font-bold transition active:scale-95 {selectedBlock === block
							? 'border-yellow bg-yellow text-bg-deep'
							: 'border-gray-2 bg-bg text-text hover:border-yellow/60'}"
					>
						{block}
					</button>
				{/each}
			</div>
		</div>
	</section>

	{#if quickError}
		<p class="rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-xs text-danger" role="alert">
			{quickError}
		</p>
	{/if}

	<section class="space-y-3">
		<div class="flex items-center justify-between">
			<h2 class="text-base font-semibold text-text">Espaços disponíveis</h2>
			<span class="text-xs text-text-muted tabular-nums">
				{spaces.length} {spaces.length === 1 ? 'espaço' : 'espaços'}
			</span>
		</div>

		{#if spacesQuery.isPending}
			<div class="grid gap-3 md:grid-cols-2">
				<div class="h-44 animate-pulse rounded-2xl bg-surface"></div>
				<div class="h-44 animate-pulse rounded-2xl bg-surface"></div>
			</div>
		{:else if spacesQuery.error}
			<EmptyState title="Não foi possível carregar os espaços." tone="danger">
				{#snippet actions()}
					<Button size="sm" onclick={() => spacesQuery.refetch()}>Tentar novamente</Button>
				{/snippet}
			</EmptyState>
		{:else if spaces.length > 0}
			<div class="grid gap-3 md:grid-cols-2">
				{#each spaces as space}
					{@const tone = statusColorClass(space.status)}
					<div
						class="rounded-2xl border bg-surface p-4 transition duration-300 sm:p-5 {flashedSpaceId === space.id
							? 'border-yellow ring-2 ring-yellow/30'
							: 'border-gray-2 hover:border-yellow/70'}"
					>
						<a href={`/espacos/${space.id}`} class="group block">
							<div class="flex items-start justify-between gap-3">
								<div>
									<h3 class="text-base font-semibold text-text group-hover:text-yellow">
										{space.name}
									</h3>
									<p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
										<span class="inline-flex items-center gap-1">
											<Volume2 class="h-3.5 w-3.5" />
											Ruído {space.noise.toLowerCase()}
										</span>
										<span class="inline-flex items-center gap-1">
											<Wifi class="h-3.5 w-3.5" />
											Wi-Fi {space.wifi.toLowerCase()}
										</span>
									</p>
								</div>
								<span class="shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold {tone.badge}">
									{space.status}
								</span>
							</div>

							<div class="mt-4 space-y-2">
								<div class="flex items-center justify-between text-xs">
									<span class="font-semibold tabular-nums {tone.text}">{formatOccupancy(space)}</span>
									<span class="inline-flex items-center gap-1 text-text-muted group-hover:text-text">
										{space.block ? `Bloco ${space.block}` : (space.building ?? 'Ver espaço')}
										<ArrowRight class="h-3.5 w-3.5" />
									</span>
								</div>
								<div class="h-1.5 w-full overflow-hidden rounded-full bg-bg">
									<div
										class="h-full rounded-full transition-all duration-300 {tone.bar}"
										style={`width: ${space.occupancy}%`}
									></div>
								</div>
							</div>
						</a>

						<div class="mt-4 space-y-2 border-t border-gray-1 pt-3">
							<span class="inline-flex items-center gap-1 text-[11px] text-text-muted">
								<Zap class="h-3 w-3 text-yellow" />
								{space.lastReportedAt
									? formatRelativeReport(space.lastReportedAt)
									: 'Como está agora?'}
							</span>

							<div class="grid grid-cols-4 gap-1.5">
								{#each QUICK_OCCUPANCY_REACTIONS as reaction}
									<button
										type="button"
										disabled={quickReportMutation.isPending}
										onclick={() => quickReportMutation.mutate({ spaceId: space.id, reaction })}
										class="min-h-8 cursor-pointer rounded-lg border px-1.5 py-1 text-[11px] font-semibold transition active:scale-95 disabled:opacity-60 {space.rawStatus !== 'closed' && space.rawOccupancy === reaction.payload.occupancy
											? 'border-yellow bg-yellow text-bg-deep'
											: 'border-gray-2 bg-bg text-text-muted hover:border-yellow hover:text-text'}"
									>
										{reaction.label}
									</button>
								{/each}
							</div>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<EmptyState
				title="Nenhum espaço encontrado."
				description="Tenta ajustar a pesquisa ou os filtros."
			>
				{#snippet icon()}
					<MapPin class="h-5 w-5" />
				{/snippet}
			</EmptyState>
		{/if}
	</section>
</div>
