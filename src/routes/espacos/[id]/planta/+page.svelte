<script lang="ts">
	import { page } from '$app/state';
	import { createQuery } from '@tanstack/svelte-query';
	import { ArrowLeft } from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import { fetchSpaceById } from '$lib/services/spaces';

	let spaceId = $derived(page.params.id ?? '');
	let selectedTableId = $state<string | null>(null);

	const spaceQuery = createQuery(() => ({
		queryKey: queryKeys.spaces.detail(spaceId),
		queryFn: () => fetchSpaceById(spaceId),
		enabled: Boolean(spaceId)
	}));

	let tables = $derived(spaceQuery.data?.tables ?? []);
	let occupiedCount = $derived(tables.filter((t) => t.occupied).length);
	let freeCount = $derived(tables.length - occupiedCount);
	let selectedTable = $derived(tables.find((t) => t.id === selectedTableId) ?? null);
</script>

<svelte:head>
	<title>Planta · {spaceQuery.data?.name ?? 'Espaço'} · UNIPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex items-center gap-3">
		<a
			href={`/espacos/${spaceId}`}
			aria-label="Voltar aos detalhes do espaço"
			class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-2 bg-surface text-text transition hover:border-yellow"
		>
			<ArrowLeft class="h-4 w-4" />
		</a>
		<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">PLANTA DO ESPAÇO</p>
	</div>

	{#if spaceQuery.isPending}
		<div class="h-80 animate-pulse rounded-2xl bg-surface"></div>
	{:else if spaceQuery.data}
		{@const space = spaceQuery.data}

		<header class="space-y-1">
			<h1 class="text-3xl font-bold tracking-tight text-text">{space.name}</h1>
			<p class="text-sm text-text-muted">{space.floor} &nbsp;·&nbsp; Vista isométrica</p>
		</header>

		<p class="rounded-xl border border-amber/30 bg-amber/10 px-4 py-3 text-sm text-amber">
			{space.rawOccupancy != null
				? 'As mesas são uma estimativa a partir da ocupação reportada. Não mostram os lugares reais.'
				: 'Ainda não há ocupação reportada hoje, por isso não é possível estimar as mesas.'}
		</p>

		{#if space.rawOccupancy != null}
		<section class="overflow-hidden rounded-2xl border border-gray-2 bg-surface p-6">
			<div class="flex min-h-[280px] items-center justify-center py-6">
				<div
					class="grid w-full max-w-sm grid-cols-3 gap-4 rounded-2xl border border-gray-2 bg-bg p-6 shadow-2xl"
					style="transform: perspective(900px) rotateX(46deg) rotateZ(-26deg);"
				>
					{#each tables as table}
						<button
							type="button"
							onclick={() => (selectedTableId = table.id)}
							class="flex h-20 cursor-pointer flex-col items-center justify-center rounded-xl border-2 text-sm font-extrabold shadow-lg transition hover:-translate-y-1 {table.occupied
								? 'border-amber bg-amber/20 text-amber'
								: 'border-yellow bg-yellow text-bg-deep'} {selectedTableId === table.id
								? 'ring-2 ring-text ring-offset-2 ring-offset-bg'
								: ''}"
						>
							<span>{table.code}</span>
							<span class="text-[10px] font-semibold uppercase">
								{table.occupied ? 'Ocup.' : 'Livre'}
							</span>
						</button>
					{/each}
				</div>
			</div>

			{#if selectedTable}
				<div class="mt-2 rounded-xl border border-gray-2 bg-bg px-4 py-3 text-center text-xs text-text">
					Mesa <span class="font-bold">{selectedTable.code}</span> —
					<span class={selectedTable.occupied ? 'font-semibold text-amber' : 'font-semibold text-success'}>
						{selectedTable.occupied ? 'Provavelmente ocupada' : 'Provavelmente livre'}
					</span>
				</div>
			{/if}
		</section>

		<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-5">
			<div class="space-y-1">
				<h2 class="text-base font-semibold text-text">Ocupação estimada</h2>
				<p class="text-xs text-text-muted">
					Cerca de {occupiedCount} de {tables.length} mesas ocupadas
				</p>
			</div>

			<div class="grid grid-cols-2 gap-3">
				<div class="flex items-center gap-2.5 rounded-xl border border-gray-2 bg-bg px-3.5 py-3">
					<span class="h-3 w-3 rounded-full bg-yellow"></span>
					<span class="text-xs font-medium text-text">
						Livre &nbsp;·&nbsp; {freeCount} {freeCount === 1 ? 'mesa' : 'mesas'}
					</span>
				</div>
				<div class="flex items-center gap-2.5 rounded-xl border border-gray-2 bg-bg px-3.5 py-3">
					<span class="h-3 w-3 rounded-full bg-amber"></span>
					<span class="text-xs font-medium text-text">
						Ocupada &nbsp;·&nbsp; {occupiedCount} {occupiedCount === 1 ? 'mesa' : 'mesas'}
					</span>
				</div>
			</div>
		</section>
		{/if}

		<a
			href={`/espacos/${space.id}`}
			class="block w-full rounded-xl bg-yellow px-4 py-3.5 text-center text-sm font-semibold text-bg-deep transition hover:bg-amber"
		>
			Ver detalhes do espaço
		</a>
	{/if}
</div>
