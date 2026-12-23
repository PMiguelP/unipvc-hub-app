<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import {
		ArrowLeft,
		CheckCircle2,
		Clock,
		MessageSquare,
		Tag,
		Trash2,
		User
	} from 'lucide-svelte';
	import { Button, ConfirmDialog } from '$lib/components/ui';
	import { queryKeys } from '$lib/query/client';
	import {
		completeMarketplaceItem,
		fetchMarketplaceImageUrl,
		fetchMarketplaceItemById,
		formatListingPrice,
		listingTypeBadgeClass,
		openMarketplaceConversation,
		removeMarketplaceItem
	} from '$lib/services/marketplace';
	import { fetchProfile } from '$lib/services/profile';

	const queryClient = useQueryClient();
	let itemId = $derived(page.params.id ?? '');

	const itemQuery = createQuery(() => ({
		queryKey: queryKeys.marketplace.detail(itemId),
		queryFn: () => fetchMarketplaceItemById(itemId),
		enabled: Boolean(itemId)
	}));

	const profileQuery = createQuery(() => ({
		queryKey: queryKeys.profile.me,
		queryFn: fetchProfile
	}));

	let imageUrls = $state<string[]>([]);
	$effect(() => {
		const paths = itemQuery.data?.images ?? [];
		if (paths.length === 0) {
			imageUrls = [];
			return;
		}
		let cancelled = false;
		const created: string[] = [];
		Promise.all(paths.map((path) => fetchMarketplaceImageUrl(path).catch(() => ''))).then(
			(urls) => {
				if (cancelled) {
					urls.filter(Boolean).forEach((u) => URL.revokeObjectURL(u));
					return;
				}
				const valid = urls.filter(Boolean);
				created.push(...valid);
				imageUrls = valid;
			}
		);

		return () => {
			cancelled = true;
			created.forEach((u) => URL.revokeObjectURL(u));
		};
	});

	let isOwner = $derived(
		Boolean(
			itemQuery.data?.ownerUsername &&
				profileQuery.data?.name &&
				itemQuery.data.ownerUsername === profileQuery.data.name
		)
	);

	let contactError = $state('');

	const openChatMutation = createMutation(() => ({
		mutationFn: () => openMarketplaceConversation(itemId),
		onSuccess: async (conv) => {
			await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.conversations });
			goto(`/marketplace/conversas?id=${conv.id}`);
		},
		onError: (err: Error) => {
			contactError = err.message || 'Não foi possível abrir a conversa.';
		}
	}));

	let actionError = $state('');
	let confirming = $state<'complete' | 'remove' | null>(null);

	function showActionError(err: Error) {
		actionError = err.message || 'Não foi possível atualizar o anúncio.';
	}

	const completeMutation = createMutation(() => ({
		mutationFn: () => completeMarketplaceItem(itemId),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
		},
		onError: showActionError
	}));

	const removeMutation = createMutation(() => ({
		mutationFn: () => removeMarketplaceItem(itemId),
		onSuccess: async () => {
			await goto('/marketplace');
			await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
		},
		onError: showActionError
	}));
</script>

<svelte:head>
	<title>{itemQuery.data?.title ?? 'Detalhes do artigo'} · UniPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex items-center gap-3">
		<a
			href="/marketplace"
			aria-label="Voltar ao marketplace"
			class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-2 bg-surface text-text transition hover:border-yellow"
		>
			<ArrowLeft class="h-4 w-4" />
		</a>
		<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
			DETALHES DO ARTIGO
		</p>
	</div>

	{#if itemQuery.isPending}
		<div class="h-44 animate-pulse rounded-2xl bg-surface"></div>
		<div class="grid gap-3 sm:grid-cols-3">
			<div class="h-24 animate-pulse rounded-2xl bg-surface"></div>
			<div class="h-24 animate-pulse rounded-2xl bg-surface"></div>
			<div class="h-24 animate-pulse rounded-2xl bg-surface"></div>
		</div>
	{:else if itemQuery.error}
		<div class="rounded-2xl border border-danger/30 bg-surface p-6 text-center">
			<p class="text-sm font-semibold text-text">Artigo não encontrado.</p>
			<a
				href="/marketplace"
				class="mt-4 inline-flex items-center gap-2 rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep"
			>
				Voltar ao marketplace
			</a>
		</div>
	{:else if itemQuery.data}
		{@const item = itemQuery.data}

		{#if imageUrls.length > 0}
			<div class="grid gap-3 {imageUrls.length > 1 ? 'sm:grid-cols-3' : ''}">
				{#each imageUrls as url, idx}
					<img
						src={url}
						alt={`${item.title} — foto ${idx + 1}`}
						class="h-56 w-full rounded-2xl border border-gray-2 object-cover"
					/>
				{/each}
			</div>
		{/if}

		<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-5 sm:p-6">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex flex-wrap items-center gap-2">
					<span
						class="rounded-full border px-3 py-0.5 text-[11px] font-bold tracking-wide {listingTypeBadgeClass(
							item.type
						)}"
					>
						{item.type}
					</span>
					<span class="rounded-full border border-gray-2 bg-bg px-3 py-0.5 text-[11px] font-medium text-text-muted">
						{item.kind === 'request' ? 'Pedido' : 'Oferta'}
					</span>
					<span class="rounded-full border border-gray-2 bg-bg px-3 py-0.5 text-[11px] font-medium text-text-muted">
						{item.category}
					</span>
				</div>
				<span class="text-2xl font-extrabold tabular-nums text-yellow">
					{formatListingPrice(item)}
				</span>
			</div>

			<header class="space-y-1.5">
				<h1 class="text-2xl font-bold tracking-tight text-text sm:text-3xl">
					{item.title}
				</h1>
				<p class="text-sm text-text-muted">{item.subtitle}</p>
			</header>

			<div class="border-t border-gray-1 pt-4">
				<h2 class="text-[11px] font-bold tracking-[0.14em] text-text-muted uppercase">
					DESCRIÇÃO
				</h2>
				<p class="mt-2 text-sm leading-relaxed text-text/90">
					{item.description}
				</p>
			</div>

			{#if isOwner && item.status === 'active'}
				<div class="flex flex-wrap gap-2 border-t border-gray-1 pt-4">
					<Button
						variant="success"
						size="sm"
						disabled={completeMutation.isPending}
						onclick={() => (confirming = 'complete')}
					>
						<CheckCircle2 class="h-4 w-4" />
						<span>Marcar como concluído</span>
					</Button>
					<Button
						variant="danger"
						size="sm"
						disabled={removeMutation.isPending}
						onclick={() => (confirming = 'remove')}
					>
						<Trash2 class="h-4 w-4" />
						<span>Remover anúncio</span>
					</Button>
				</div>
				{#if actionError}
					<p class="text-xs font-medium text-danger" role="alert">{actionError}</p>
				{/if}
			{/if}
		</section>

		<section class="space-y-3">
			<h2 class="text-[11px] font-bold tracking-[0.16em] text-text-muted uppercase">
				INFORMAÇÕES
			</h2>
			<div class="grid gap-3 sm:grid-cols-3">
				{#if item.condition}
					<div class="rounded-2xl border border-gray-2 bg-surface p-4">
						<div class="flex items-center gap-2 text-xs text-text-muted">
							<Tag class="h-4 w-4 text-yellow" />
							<span>Estado</span>
						</div>
						<p class="mt-2 text-sm font-bold text-text">{item.condition}</p>
					</div>
				{/if}

				<div class="rounded-2xl border border-gray-2 bg-surface p-4">
					<div class="flex items-center gap-2 text-xs text-text-muted">
						<Clock class="h-4 w-4 text-yellow" />
						<span>Disponibilidade</span>
					</div>
					<p class="mt-2 text-sm font-bold text-text">{item.availability}</p>
				</div>

				<div class="rounded-2xl border border-gray-2 bg-surface p-4">
					<div class="flex items-center gap-2 text-xs text-text-muted">
						<User class="h-4 w-4 text-yellow" />
						<span>Publicado por</span>
					</div>
					<p class="mt-2 text-sm font-bold text-text">{item.ownerUsername ?? 'Estudante IPVC'}</p>
				</div>
			</div>
		</section>

		{#if !isOwner && item.status === 'active'}
			<section
				class="flex flex-col gap-4 rounded-2xl border border-gray-2 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
			>
				<div>
					<h2 class="text-base font-semibold text-text">
						Falar com {item.ownerUsername ?? 'o estudante'}
					</h2>
					<p class="mt-0.5 text-xs text-text-muted">
						Abre o chat em tempo real para combinar a entrega no campus.
					</p>
					{#if contactError}
						<p class="mt-2 text-xs font-medium text-danger" role="alert">{contactError}</p>
					{/if}
				</div>

				<Button
					class="w-full shrink-0 sm:w-auto"
					disabled={openChatMutation.isPending}
					onclick={() => openChatMutation.mutate()}
				>
					<MessageSquare class="h-4 w-4" />
					<span>{openChatMutation.isPending ? 'A abrir chat...' : 'Iniciar conversa'}</span>
				</Button>
			</section>
		{/if}
	{/if}
</div>

{#if confirming === 'complete'}
	<ConfirmDialog
		title="Marcar como concluído?"
		description="O anúncio deixa de aparecer no marketplace e não pode voltar a ficar ativo."
		confirmLabel="Concluir"
		onconfirm={() => completeMutation.mutate()}
		oncancel={() => (confirming = null)}
	/>
{:else if confirming === 'remove'}
	<ConfirmDialog
		title="Remover este anúncio?"
		description="Esta ação não pode ser desfeita."
		confirmLabel="Remover"
		onconfirm={() => removeMutation.mutate()}
		oncancel={() => (confirming = null)}
	/>
{/if}
