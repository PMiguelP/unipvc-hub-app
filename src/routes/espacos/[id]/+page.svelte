<script lang="ts">
	import { page } from '$app/state';
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowLeft, ArrowRight, Layers, Radio, Volume2, Wifi } from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import {
		applySpaceConditions,
		fetchSpaceById,
		statusColorClass,
		subscribeSpacesRealtime,
		updateSpaceConditions
	} from '$lib/services/spaces';
	import type { ApiNoiseLevel, ApiSpaceStatus, ApiWifiQuality, Space } from '$lib/types/domain';

	const queryClient = useQueryClient();
	let spaceId = $derived(page.params.id ?? '');

	const spaceQuery = createQuery(() => ({
		queryKey: queryKeys.spaces.detail(spaceId),
		queryFn: () => fetchSpaceById(spaceId),
		enabled: Boolean(spaceId)
	}));

	let reportOccupancy = $state(50);
	let reportNoise = $state<ApiNoiseLevel>('low');
	let reportWifi = $state<ApiWifiQuality>('good');
	let reportStatus = $state<ApiSpaceStatus>('open');
	let reportHydratedFor = $state('');
	let reportMessage = $state('');

	$effect(() => {
		const data = spaceQuery.data;
		if (!data || reportHydratedFor === data.id) return;
		reportOccupancy = data.rawOccupancy ?? data.occupancy;
		reportNoise = data.rawNoise ?? 'low';
		reportWifi = data.rawWifi ?? 'good';
		reportStatus = data.rawStatus ?? 'open';
		reportHydratedFor = data.id;
	});

	$effect(() => {
		const id = spaceId;
		if (!id) return;
		return subscribeSpacesRealtime({
			onConditionsChanged: (event) => {
				if (event.spaceId !== id) return;
				queryClient.setQueryData<Space>(queryKeys.spaces.detail(id), (current) =>
					current ? applySpaceConditions(current, event) : current
				);
				void queryClient.invalidateQueries({ queryKey: queryKeys.spaces.all });
			},
			onDayChanged: () => {
				void queryClient.invalidateQueries({ queryKey: queryKeys.spaces.detail(id) });
			}
		});
	});

	const reportMutation = createMutation(() => ({
		mutationFn: updateSpaceConditions,
		onSuccess: (event) => {
			queryClient.setQueryData<Space>(queryKeys.spaces.detail(spaceId), (current) =>
				current ? applySpaceConditions(current, event) : current
			);
			void queryClient.invalidateQueries({ queryKey: queryKeys.spaces.all });
			reportMessage = 'Condições atualizadas em tempo real.';
		}
	}));

	function submitConditions(event: SubmitEvent) {
		event.preventDefault();
		reportMessage = '';
		reportMutation.mutate({
			spaceId,
			occupancy: Math.round(reportOccupancy),
			noise: reportNoise,
			wifi: reportWifi,
			status: reportStatus
		});
	}

	const areas: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
</script>

<svelte:head>
	<title>{spaceQuery.data?.name ?? 'Detalhes do espaço'} · UniPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex items-center gap-3">
		<a
			href="/espacos"
			aria-label="Voltar aos espaços"
			class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-2 bg-surface text-text transition hover:border-yellow"
		>
			<ArrowLeft class="h-4 w-4" />
		</a>
		<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
			DETALHES DO ESPAÇO
		</p>
	</div>

	{#if spaceQuery.isPending}
		<div class="h-40 animate-pulse rounded-2xl bg-surface"></div>
		<div class="grid grid-cols-2 gap-3">
			<div class="h-24 animate-pulse rounded-2xl bg-surface"></div>
			<div class="h-24 animate-pulse rounded-2xl bg-surface"></div>
		</div>
	{:else if spaceQuery.error}
		<div class="rounded-2xl border border-danger/30 bg-surface p-6 text-center">
			<p class="text-sm font-semibold text-text">Espaço não encontrado.</p>
			<a
				href="/espacos"
				class="mt-4 inline-flex items-center gap-2 rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep"
			>
				Ver todos os espaços
			</a>
		</div>
	{:else if spaceQuery.data}
		{@const space = spaceQuery.data}
		{@const tone = statusColorClass(space.status)}

		<header class="space-y-1">
			<h1 class="text-3xl font-bold tracking-tight text-text">{space.name}</h1>
			<p class="text-sm text-text-muted">Dados de ocupação e condições atuais.</p>
		</header>

		<section class="rounded-2xl border border-gray-2 bg-surface p-6">
			<div class="flex items-start justify-between gap-4">
				<div>
					<p class="text-[11px] font-bold tracking-[0.14em] text-text-muted uppercase">
						OCUPAÇÃO ATUAL
					</p>
					<p class="mt-2 text-5xl font-extrabold text-text">{space.occupancy}%</p>
					<p class="mt-1 text-xs text-text-muted">dos lugares ocupados</p>
				</div>
				<span class="rounded-full border px-3 py-1 text-xs font-semibold {tone.badge}">
					{space.status}
				</span>
			</div>

			<div class="mt-5 h-2 w-full overflow-hidden rounded-full bg-bg">
				<div
					class="h-full rounded-full transition-all {tone.bar}"
					style={`width: ${space.occupancy}%`}
				></div>
			</div>
		</section>

		<section class="space-y-3">
			<h2 class="text-[11px] font-bold tracking-[0.16em] text-text-muted uppercase">CONDIÇÕES</h2>
			<div class="grid grid-cols-2 gap-3">
				<div class="rounded-2xl border border-gray-2 bg-surface p-4">
					<div class="flex items-center gap-2 text-xs text-text-muted">
						<Volume2 class="h-4 w-4 text-yellow" />
						<span>Ruído</span>
					</div>
					<p class="mt-2 text-lg font-bold text-text">{space.noise}</p>
				</div>

				<div class="rounded-2xl border border-gray-2 bg-surface p-4">
					<div class="flex items-center gap-2 text-xs text-text-muted">
						<Wifi class="h-4 w-4 text-yellow" />
						<span>Wi-Fi</span>
					</div>
					<p class="mt-2 text-lg font-bold text-text">{space.wifi}</p>
				</div>
			</div>
		</section>

		<form
			onsubmit={submitConditions}
			class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-5"
		>
			<div class="flex items-center justify-between gap-2">
				<div class="flex items-center gap-2">
					<Radio class="h-4 w-4 text-yellow" />
					<h2 class="text-sm font-semibold text-text">Reportar condições atuais</h2>
				</div>
				<span class="text-xs font-semibold text-yellow">{reportOccupancy}%</span>
			</div>

			<div class="space-y-1.5">
				<label for="space-occupancy" class="text-xs text-text-muted">Ocupação estimada</label>
				<input
					id="space-occupancy"
					type="range"
					min="0"
					max="100"
					step="5"
					bind:value={reportOccupancy}
					class="w-full accent-yellow"
				/>
			</div>

			<div class="grid gap-3 sm:grid-cols-3">
				<label class="space-y-1 text-xs text-text-muted">
					<span>Ruído</span>
					<select
						bind:value={reportNoise}
						class="w-full rounded-xl border border-gray-2 bg-bg px-3 py-2 text-sm text-text focus:border-yellow focus:outline-none"
					>
						<option value="low">Baixo</option>
						<option value="medium">Médio</option>
						<option value="high">Alto</option>
					</select>
				</label>

				<label class="space-y-1 text-xs text-text-muted">
					<span>Wi-Fi</span>
					<select
						bind:value={reportWifi}
						class="w-full rounded-xl border border-gray-2 bg-bg px-3 py-2 text-sm text-text focus:border-yellow focus:outline-none"
					>
						<option value="poor">Fraco</option>
						<option value="medium">Médio</option>
						<option value="good">Bom</option>
						<option value="excellent">Excelente</option>
					</select>
				</label>

				<label class="space-y-1 text-xs text-text-muted">
					<span>Estado</span>
					<select
						bind:value={reportStatus}
						class="w-full rounded-xl border border-gray-2 bg-bg px-3 py-2 text-sm text-text focus:border-yellow focus:outline-none"
					>
						<option value="open">Aberto</option>
						<option value="closed">Fechado</option>
					</select>
				</label>
			</div>

			{#if reportMutation.error}
				<p class="text-xs text-danger">{reportMutation.error.message}</p>
			{:else if reportMessage}
				<p class="text-xs text-success">{reportMessage}</p>
			{/if}

			<button
				type="submit"
				disabled={reportMutation.isPending}
				class="w-full cursor-pointer rounded-xl bg-yellow px-4 py-2.5 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:opacity-60"
			>
				{reportMutation.isPending ? 'A atualizar...' : 'Atualizar condições'}
			</button>
		</form>

		<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-5">
			<div class="flex items-center justify-between">
				<div>
					<h2 class="text-sm font-semibold text-text">Planta esquemática</h2>
					<p class="text-[11px] font-semibold tracking-[0.12em] text-text-muted uppercase">
						LEGENDA &nbsp;·&nbsp; ÁREAS
					</p>
				</div>
				<span class="rounded-lg border border-gray-2 bg-bg px-2.5 py-1 text-xs text-text-muted">
					{space.floor}
				</span>
			</div>

			<div class="grid grid-cols-2 gap-3 rounded-xl border border-gray-2 bg-bg p-4 sm:grid-cols-4">
				{#each areas as area}
					{@const active = space.block === area}
					<div
						class="flex h-20 flex-col items-center justify-center rounded-xl border text-sm font-bold transition {active
							? `${tone.badge} border-2`
							: 'border-gray-2 bg-surface/60 text-text-muted'}"
					>
						<span>Área {area}</span>
						{#if active}
							<span class="mt-0.5 text-[10px] font-medium uppercase">Atual</span>
						{/if}
					</div>
				{/each}
			</div>

			<div class="flex items-center justify-between text-xs text-text-muted">
				<span class="rounded-md border border-gray-2 bg-bg px-2.5 py-1">Entrada</span>
				<a
					href={`/espacos/${space.id}/planta`}
					class="inline-flex items-center gap-1.5 font-semibold text-yellow transition hover:text-amber"
				>
					<Layers class="h-4 w-4" />
					<span>Abrir planta isométrica</span>
					<ArrowRight class="h-3.5 w-3.5" />
				</a>
			</div>
		</section>

		<div class="flex flex-col gap-3 sm:flex-row">
			<a
				href={`/espacos/${space.id}/planta`}
				class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-yellow px-4 py-3.5 text-sm font-semibold text-bg-deep transition hover:bg-amber"
			>
				<Layers class="h-4 w-4" />
				<span>Ver vista isométrica</span>
			</a>
			<a
				href="/espacos"
				class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-2 bg-surface px-4 py-3.5 text-sm font-semibold text-text transition hover:border-yellow"
			>
				<span>Ver todos os espaços</span>
				<ArrowRight class="h-4 w-4" />
			</a>
		</div>
	{/if}
</div>
