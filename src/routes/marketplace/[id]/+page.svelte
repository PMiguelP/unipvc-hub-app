<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import {
		ArrowLeft,
		CheckCircle2,
		Clock,
		MessageSquare,
		Send,
		Tag,
		Trash2,
		User
	} from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import {
		completeMarketplaceItem,
		fetchConversationMessages,
		fetchMarketplaceImageUrl,
		fetchMarketplaceItemById,
		formatListingPrice,
		listingTypeBadgeClass,
		openMarketplaceConversation,
		removeMarketplaceItem,
		sendMarketplaceMessage,
		subscribeMarketplaceChat
	} from '$lib/services/marketplace';
	import { fetchProfile } from '$lib/services/profile';
	import type { MarketplaceMessage } from '$lib/types/domain';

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
		Promise.all(paths.map((path) => fetchMarketplaceImageUrl(path).catch(() => '')))
			.then((urls) => {
				if (cancelled) {
					urls.filter(Boolean).forEach((u) => URL.revokeObjectURL(u));
					return;
				}
				const valid = urls.filter(Boolean);
				created.push(...valid);
				imageUrls = valid;
			});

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

	let conversationId = $state('');
	let messages = $state<MarketplaceMessage[]>([]);
	let message = $state('');
	let contactError = $state('');

	$effect(() => {
		if (!conversationId) return;
		return subscribeMarketplaceChat({
			onMessage: (incoming) => {
				if (incoming.conversationId && incoming.conversationId !== conversationId) return;
				if (!messages.some((m) => m.id === incoming.id)) {
					messages = [...messages, incoming];
				}
			},
			onError: (errMsg) => {
				contactError = errMsg;
			}
		});
	});

	const openChatMutation = createMutation(() => ({
		mutationFn: async () => {
			const conv = await openMarketplaceConversation(itemId);
			const existing = await fetchConversationMessages(conv.id);
			return { convId: conv.id, existing: existing.data };
		},
		onSuccess: ({ convId, existing }) => {
			conversationId = convId;
			messages = existing;
			contactError = '';
		},
		onError: (err: Error) => {
			contactError = err.message || 'Não foi possível abrir a conversa.';
		}
	}));

	const sendMutation = createMutation(() => ({
		mutationFn: async (text: string) => {
			let convId = conversationId;
			if (!convId) {
				const conv = await openMarketplaceConversation(itemId);
				convId = conv.id;
				conversationId = convId;
				const existing = await fetchConversationMessages(convId);
				messages = existing.data;
			}
			await sendMarketplaceMessage(convId, text);
			return text;
		},
		onSuccess: () => {
			message = '';
			contactError = '';
		},
		onError: (err: Error) => {
			contactError = err.message || 'Não foi possível enviar a mensagem.';
		}
	}));

	const completeMutation = createMutation(() => ({
		mutationFn: () => completeMarketplaceItem(itemId),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.detail(itemId) });
		}
	}));

	const removeMutation = createMutation(() => ({
		mutationFn: () => removeMarketplaceItem(itemId),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
			goto('/marketplace');
		}
	}));

	function handleContactSubmit(event: SubmitEvent) {
		event.preventDefault();
		contactError = '';
		const trimmed = message.trim();
		if (!trimmed) {
			contactError = 'Escreve uma mensagem breve antes de enviar.';
			return;
		}
		sendMutation.mutate(trimmed);
	}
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

		<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-6">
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
				<span class="text-2xl font-extrabold text-yellow">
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
					<button
						type="button"
						onclick={() => completeMutation.mutate()}
						disabled={completeMutation.isPending}
						class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-2 text-xs font-semibold text-success transition hover:bg-success/20 disabled:opacity-60"
					>
						<CheckCircle2 class="h-4 w-4" />
						<span>Marcar como concluído</span>
					</button>
					<button
						type="button"
						onclick={() => removeMutation.mutate()}
						disabled={removeMutation.isPending}
						class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 px-4 py-2 text-xs font-semibold text-danger transition hover:bg-danger/20 disabled:opacity-60"
					>
						<Trash2 class="h-4 w-4" />
						<span>Remover anúncio</span>
					</button>
				</div>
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

		{#if !isOwner}
			<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-6">
				<div class="flex items-center justify-between gap-2">
					<div>
						<h2 class="text-base font-semibold text-text">Conversa direta</h2>
						<p class="mt-0.5 text-xs text-text-muted">
							Combina a entrega diretamente no campus com {item.ownerUsername ?? 'quem publicou'}.
						</p>
					</div>
					{#if !conversationId}
						<button
							type="button"
							onclick={() => openChatMutation.mutate()}
							disabled={openChatMutation.isPending}
							class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-gray-2 bg-bg px-3 py-1.5 text-xs font-semibold text-text transition hover:border-yellow"
						>
							<MessageSquare class="h-3.5 w-3.5 text-yellow" />
							<span>{openChatMutation.isPending ? 'A abrir...' : 'Ver histórico'}</span>
						</button>
					{/if}
				</div>

				{#if messages.length > 0}
					<div class="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-gray-2 bg-bg p-3">
						{#each messages as msg}
							{@const isMe = profileQuery.data?.id === msg.senderId}
							<div class="flex {isMe ? 'justify-end' : 'justify-start'}">
								<div
									class="max-w-[80%] rounded-xl px-3.5 py-2 text-xs {isMe
										? 'bg-yellow text-bg-deep font-medium'
										: 'border border-gray-2 bg-surface text-text'}"
								>
									<p>{msg.text}</p>
								</div>
							</div>
						{/each}
					</div>
				{/if}

				<form class="space-y-3" onsubmit={handleContactSubmit}>
					<div class="space-y-1.5">
						<label for="contact-message" class="block text-xs font-medium text-text-muted">
							Mensagem
						</label>
						<textarea
							id="contact-message"
							rows="3"
							maxlength="500"
							bind:value={message}
							placeholder="Olá! Ainda tens este artigo disponível? Podemos encontrar-nos no campus?"
							class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
						></textarea>
					</div>

					{#if contactError}
						<p class="text-xs font-medium text-danger" role="alert">{contactError}</p>
					{/if}

					<button
						type="submit"
						disabled={sendMutation.isPending}
						class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-yellow px-4 py-3 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
					>
						<Send class="h-4 w-4" />
						<span>{sendMutation.isPending ? 'A enviar...' : 'Enviar mensagem'}</span>
					</button>
				</form>
			</section>
		{/if}
	{/if}
</div>
