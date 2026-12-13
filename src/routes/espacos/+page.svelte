<script lang="ts">
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowRight, Search, Volume2, Wifi, Zap } from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import {
		fetchSpaces,
		formatRelativeReport,
		QUICK_OCCUPANCY_REACTIONS,
		statusColorClass,
		subscribeSpacesRealtime,
		updateSpaceConditions,
		type QuickReaction,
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

	$effect(() => {
		return subscribeSpacesRealtime({
			onConditionsChanged: (event) => {
				void queryClient.invalidateQueries({ queryKey: queryKeys.spaces.all });
				flashSpace(event.spaceId);
			},
			onDayChanged: () => {
				void queryClient.invalidateQueries({ queryKey: queryKeys.spaces.all });
			}
		});
	});

	const quickReportMutation = createMutation(() => ({
		mutationFn: ({ spaceId, reaction }: { spaceId: string; reaction: QuickReaction }) =>
			updateSpaceConditions({ spaceId, ...reaction.payload }),
		onSuccess: (event) => {
			quickError = '';
			void queryClient.invalidateQueries({ queryKey: queryKeys.spaces.all });
			flashSpace(event.spaceId);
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

	const blocks: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

	const spacesQuery = createQuery(() => ({
		queryKey: queryKeys.spaces.list({
			search,
			filter: `${activeFilter}:${selectedBlock}`
		}),
		queryFn: () => fetchSpaces({ search, filter: activeFilter, block: selectedBlock })
	}));

	let averageOccupancy = $derived.by(() => {
		const list = spacesQuery.data ?? [];
		if (list.length === 0) return 0;
		const sum = list.reduce((acc, item) => acc + item.occupancy, 0);
		return Math.round(sum / list.length);
	});

	function toggleBlock(block: string) {
		selectedBlock = selectedBlock === block ? '' : block;
	}
</script>

<svelte:head>
	<title>Espaços · UniPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<header class="flex items-start justify-between gap-4">
		<div class="space-y-1.5">
			<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
				ESPAÇOS &nbsp;/&nbsp; AO VIVO
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-text">Encontra o teu lugar.</h1>
			<p class="text-sm text-text-muted">Consulta e reporta o movimento em 1 toque.</p>
		</div>

		<span
			class="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-[11px] font-semibold text-success"
		>
			<span class="h-2 w-2 animate-pulse rounded-full bg-success"></span>
			AO VIVO
		</span>
	</header>

	<div class="relative">
		<Search class="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-text-muted" />
		<input
			type="search"
			bind:value={search}
			placeholder="Pesquisar espaços..."
			aria-label="Pesquisar espaços"
			class="w-full rounded-xl border border-gray-2 bg-surface py-3 pr-4 pl-11 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
		/>
	</div>

	<div class="flex flex-wrap gap-2">
		{#each filters as f}
			<button
				type="button"
				onclick={() => (activeFilter = f.id)}
				class="cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition {activeFilter === f.id
					? 'border-yellow bg-yellow text-bg-deep'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				{f.label}
			</button>
		{/each}
	</div>

	<section class="grid gap-4 rounded-2xl border border-gray-2 bg-surface p-5 sm:grid-cols-2 sm:items-center">
		<div class="space-y-1">
			<p class="text-[11px] font-bold tracking-[0.14em] text-text-muted uppercase">VISÃO GERAL</p>
			<div class="flex items-baseline gap-2">
				<span class="text-4xl font-extrabold text-text">{averageOccupancy}%</span>
				<span class="text-xs text-text-muted">ocupação média</span>
			</div>
		</div>

		<div class="space-y-2">
			<div class="flex items-center justify-between">
				<span class="text-xs font-medium text-text-muted">Planta rápida</span>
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
						class="cursor-pointer rounded-xl border py-3 text-xs font-bold transition {selectedBlock === block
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
			<span class="text-xs text-text-muted">
				{spacesQuery.data?.length ?? 0} {(spacesQuery.data?.length ?? 0) === 1 ? 'espaço' : 'espaços'}
			</span>
		</div>

		{#if spacesQuery.isPending}
			<div class="space-y-3">
				<div class="h-28 animate-pulse rounded-2xl bg-surface"></div>
				<div class="h-28 animate-pulse rounded-2xl bg-surface"></div>
			</div>
		{:else if spacesQuery.data && spacesQuery.data.length > 0}
			<div class="grid gap-3 md:grid-cols-2">
				{#each spacesQuery.data as space}
					{@const tone = statusColorClass(space.status)}
					<div
						class="rounded-2xl border bg-surface p-5 transition duration-300 {flashedSpaceId === space.id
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
								<span class="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold {tone.badge}">
									{space.status}
								</span>
							</div>

							<div class="mt-4 space-y-2">
								<div class="flex items-center justify-between text-xs">
									<span class="font-semibold {tone.text}">{space.occupancy}% ocupado</span>
									<span class="inline-flex items-center gap-1 text-text-muted group-hover:text-text">
										Bloco {space.block}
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

						<div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-1 pt-3">
							<span class="inline-flex items-center gap-1 text-[10px] text-text-muted">
								<Zap class="h-3 w-3 text-yellow" />
								{formatRelativeReport(space.lastReportedAt)}
							</span>

							<div class="flex flex-wrap gap-1">
								{#each QUICK_OCCUPANCY_REACTIONS as reaction}
									<button
										type="button"
										disabled={quickReportMutation.isPending}
										onclick={() => quickReportMutation.mutate({ spaceId: space.id, reaction })}
										class="cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold transition disabled:opacity-60 {space.rawStatus !== 'closed' && space.rawOccupancy === reaction.payload.occupancy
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
			<div class="rounded-2xl border border-gray-2 bg-surface p-8 text-center">
				<p class="text-sm font-medium text-text">Nenhum espaço encontrado.</p>
				<p class="mt-1 text-xs text-text-muted">Tenta ajustar a pesquisa ou os filtros.</p>
			</div>
		{/if}
	</section>
</div>
