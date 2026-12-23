<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { ArrowRight, BookOpen, MapPin, ShoppingBag, User } from 'lucide-svelte';
	import { Button } from '$lib/components/ui';
	import { queryKeys } from '$lib/query/client';
	import { fetchOverview } from '$lib/services/overview';
	import { getStoredUser } from '$lib/services/auth';
	import { formatOccupancy, formatRelativeReport } from '$lib/services/spaces';
	import { fetchProfile } from '$lib/services/profile';

	const overviewQuery = createQuery(() => ({
		queryKey: queryKeys.overview,
		queryFn: fetchOverview
	}));

	const profileQuery = createQuery(() => ({
		queryKey: queryKeys.profile.me,
		queryFn: fetchProfile
	}));

	let user = $derived(profileQuery.data ?? getStoredUser());
	let firstName = $derived(user?.name ? user.name.split(' ')[0] : 'estudante');

	const modules = [
		{
			href: '/espacos',
			title: 'Espaços',
			description: 'Encontra um lugar para estudar.',
			icon: MapPin
		},
		{
			href: '/marketplace',
			title: 'Marketplace',
			description: 'Compra, empresta ou doa artigos.',
			icon: ShoppingBag
		},
		{
			href: '/apontamentos',
			title: 'Apontamentos',
			description: 'Consulta materiais de estudo.',
			icon: BookOpen
		}
	];
</script>

<svelte:head>
	<title>Início · UNIPVC Hub</title>
</svelte:head>

<div class="space-y-7">
	<header class="flex items-start justify-between gap-4">
		<div class="space-y-1.5">
			<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
				O TEU CAMPUS &nbsp;/&nbsp; NUM SÓ LUGAR
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-text">Olá, {firstName}.</h1>
			<p class="text-sm text-text-muted">O que queres fazer hoje?</p>
		</div>

		<a
			href="/perfil"
			aria-label="Abrir perfil"
			class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-2 bg-surface text-xs font-bold text-text transition hover:border-yellow"
		>
			{#if user?.initials}
				{user.initials}
			{:else}
				<User class="h-5 w-5 text-text-muted" />
			{/if}
		</a>
	</header>

	{#if overviewQuery.isPending}
		<div class="h-44 animate-pulse rounded-2xl bg-surface"></div>
		<div class="grid grid-cols-3 gap-3">
			<div class="h-24 animate-pulse rounded-2xl bg-surface"></div>
			<div class="h-24 animate-pulse rounded-2xl bg-surface"></div>
			<div class="h-24 animate-pulse rounded-2xl bg-surface"></div>
		</div>
	{:else if overviewQuery.data}
		{@const overview = overviewQuery.data}
		{#if overview.recommendedSpace}
			<section class="rounded-2xl bg-yellow p-6 text-bg-deep shadow-sm">
				<div class="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
					<div class="space-y-1.5">
						<p class="text-[11px] font-bold tracking-[0.14em] text-bg-deep/75 uppercase">
							MELHOR SÍTIO PARA ESTUDAR AGORA
						</p>
						<h2 class="text-2xl font-extrabold tracking-tight">
							{overview.recommendedSpace.name}
						</h2>
						<p class="text-sm font-medium text-bg-deep/80">
							{overview.recommendedSpace.subtitle}
						</p>
						<p class="pt-1 text-sm font-bold">
							{formatOccupancy(overview.recommendedSpace)} · {formatRelativeReport(
								overview.recommendedSpace.lastReportedAt
							)}
						</p>
					</div>

					<a
						href={`/espacos/${overview.recommendedSpace.id}`}
						class="inline-flex items-center justify-center gap-2 rounded-xl bg-bg-deep px-4 py-2.5 text-xs font-semibold text-text transition hover:bg-bg"
					>
						<span>Ver espaço</span>
						<ArrowRight class="h-4 w-4" />
					</a>
				</div>
			</section>
		{:else}
			<section class="space-y-3 rounded-2xl border border-gray-2 bg-surface p-6">
				<div class="space-y-1">
					<h2 class="text-lg font-bold text-text">Ainda não há reportes hoje</h2>
					<p class="text-sm text-text-muted">Estás no campus? Diz como está o teu espaço.</p>
				</div>
				<Button href="/espacos" size="sm">Reportar um espaço</Button>
			</section>
		{/if}

		<section class="space-y-3">
			<h2 class="text-[11px] font-bold tracking-[0.16em] text-text-muted uppercase">PANORAMA</h2>
			<div class="grid grid-cols-3 gap-3">
				<div class="rounded-2xl border border-gray-2 bg-surface px-3 py-4 sm:px-4">
					<p class="text-2xl font-bold text-text">{overview.stats.averageOccupancy}</p>
					<p class="mt-1 text-xs text-text-muted">Ocupação</p>
				</div>
				<div class="rounded-2xl border border-gray-2 bg-surface px-3 py-4 sm:px-4">
					<p class="text-2xl font-bold text-text">{overview.stats.marketplaceItems}</p>
					<p class="mt-1 text-xs text-text-muted">Artigos</p>
				</div>
				<div class="rounded-2xl border border-gray-2 bg-surface px-3 py-4 sm:px-4">
					<p class="text-2xl font-bold text-text">{overview.stats.noteResources}</p>
					<p class="mt-1 text-xs text-text-muted">Apontamentos</p>
				</div>
			</div>
		</section>
	{/if}

	<section class="space-y-3">
		<h2 class="text-base font-semibold text-text">Explora o campus</h2>
		<div class="grid gap-3 md:grid-cols-3">
			{#each modules as mod}
				<a
					href={mod.href}
					class="group flex items-center justify-between gap-4 rounded-2xl border border-gray-2 bg-surface p-4 transition hover:border-yellow md:flex-col md:items-start md:p-5"
				>
					<div class="flex items-center gap-3.5 md:flex-col md:items-start">
						<div
							class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-bg text-yellow transition group-hover:bg-yellow group-hover:text-bg-deep"
						>
							<mod.icon class="h-5 w-5" />
						</div>
						<div>
							<h3 class="text-sm font-semibold text-text">{mod.title}</h3>
							<p class="mt-0.5 text-xs text-text-muted">{mod.description}</p>
						</div>
					</div>
					<ArrowRight
						class="h-4 w-4 shrink-0 text-text-muted transition group-hover:translate-x-0.5 group-hover:text-yellow md:self-end"
					/>
				</a>
			{/each}
		</div>
	</section>
</div>
