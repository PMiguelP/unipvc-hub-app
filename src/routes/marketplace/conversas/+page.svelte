<script lang="ts">
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowLeft, ExternalLink, MessageSquare, Send, User } from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import {
		fetchConversationMessages,
		fetchMarketplaceConversations,
		sendMarketplaceMessage,
		subscribeMarketplaceChat
	} from '$lib/services/marketplace';
	import { fetchProfile } from '$lib/services/profile';
	import type { MarketplaceMessage } from '$lib/types/domain';

	const queryClient = useQueryClient();

	const profileQuery = createQuery(() => ({
		queryKey: queryKeys.profile.me,
		queryFn: fetchProfile
	}));

	const conversationsQuery = createQuery(() => ({
		queryKey: queryKeys.marketplace.conversations,
		queryFn: fetchMarketplaceConversations
	}));

	let selectedId = $state('');
	let liveMessages = $state<MarketplaceMessage[]>([]);
	let draft = $state('');
	let chatError = $state('');

	$effect(() => {
		const list = conversationsQuery.data ?? [];
		if (!selectedId && list.length > 0) {
			selectedId = list[0].id;
		}
	});

	const messagesQuery = createQuery(() => ({
		queryKey: queryKeys.marketplace.messages(selectedId),
		queryFn: () => fetchConversationMessages(selectedId),
		enabled: Boolean(selectedId)
	}));

	$effect(() => {
		if (messagesQuery.data) {
			liveMessages = messagesQuery.data;
		}
	});

	$effect(() => {
		return subscribeMarketplaceChat({
			onMessage: (incoming) => {
				void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.conversations });
				if (incoming.conversationId && incoming.conversationId !== selectedId) return;
				if (!liveMessages.some((m) => m.id === incoming.id)) {
					liveMessages = [...liveMessages, incoming];
				}
			},
			onError: (msg) => {
				chatError = msg;
			}
		});
	});

	let activeConversation = $derived(
		(conversationsQuery.data ?? []).find((c) => c.id === selectedId) ?? null
	);

	const sendMutation = createMutation(() => ({
		mutationFn: (text: string) => sendMarketplaceMessage(selectedId, text),
		onSuccess: () => {
			draft = '';
			chatError = '';
		},
		onError: (err: Error) => {
			chatError = err.message || 'Não foi possível enviar a mensagem.';
		}
	}));

	function handleSend(event: SubmitEvent) {
		event.preventDefault();
		chatError = '';
		const trimmed = draft.trim();
		if (!trimmed || !selectedId) return;
		sendMutation.mutate(trimmed);
	}

	function formatTime(iso: string): string {
		if (!iso) return '';
		const date = new Date(iso);
		if (Number.isNaN(date.getTime())) return '';
		return date.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
	}
</script>

<svelte:head>
	<title>Mensagens · Marketplace · UniPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<a
				href="/marketplace"
				aria-label="Voltar ao marketplace"
				class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-2 bg-surface text-text transition hover:border-yellow"
			>
				<ArrowLeft class="h-4 w-4" />
			</a>
			<div>
				<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
					MARKETPLACE &nbsp;/&nbsp; LIVE CHAT
				</p>
				<h1 class="text-2xl font-bold tracking-tight text-text">Mensagens</h1>
			</div>
		</div>
	</div>

	{#if conversationsQuery.isPending}
		<div class="grid gap-4 md:grid-cols-3">
			<div class="h-80 animate-pulse rounded-2xl bg-surface"></div>
			<div class="h-80 animate-pulse rounded-2xl bg-surface md:col-span-2"></div>
		</div>
	{:else if conversationsQuery.error}
		<div class="rounded-2xl border border-danger/30 bg-surface p-6 text-center">
			<p class="text-sm font-medium text-text">Não foi possível carregar as conversas.</p>
			<button
				type="button"
				onclick={() => conversationsQuery.refetch()}
				class="mt-3 cursor-pointer rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep"
			>
				Tentar novamente
			</button>
		</div>
	{:else if !conversationsQuery.data || conversationsQuery.data.length === 0}
		<div class="rounded-2xl border border-gray-2 bg-surface p-10 text-center">
			<MessageSquare class="mx-auto h-8 w-8 text-yellow" />
			<p class="mt-3 text-sm font-semibold text-text">Ainda não tens conversas.</p>
			<p class="mt-1 text-xs text-text-muted">
				Abre um artigo no marketplace e envia uma mensagem para começar a conversar ao vivo.
			</p>
			<a
				href="/marketplace"
				class="mt-4 inline-flex items-center gap-2 rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep transition hover:bg-amber"
			>
				Explorar marketplace
			</a>
		</div>
	{:else}
		<div class="grid gap-4 md:grid-cols-3">
			<aside class="space-y-2 rounded-2xl border border-gray-2 bg-surface p-3">
				<p class="px-2 py-1 text-[11px] font-bold tracking-[0.14em] text-text-muted uppercase">
					Conversas ({conversationsQuery.data.length})
				</p>
				<div class="space-y-1.5">
					{#each conversationsQuery.data as conv}
						{@const active = conv.id === selectedId}
						<button
							type="button"
							onclick={() => {
								selectedId = conv.id;
								chatError = '';
							}}
							class="w-full cursor-pointer rounded-xl border p-3 text-left transition {active
								? 'border-yellow bg-yellow/10'
								: 'border-transparent bg-bg hover:border-gray-2'}"
						>
							<div class="flex items-center justify-between gap-2">
								<span class="inline-flex items-center gap-1.5 truncate text-xs font-bold text-text">
									<User class="h-3.5 w-3.5 shrink-0 text-yellow" />
									{conv.otherUsername}
								</span>
								<span class="shrink-0 text-[10px] text-text-muted">
									{formatTime(conv.updatedAt)}
								</span>
							</div>
							<p class="mt-1 truncate text-[11px] text-text-muted">
								{conv.listing ? conv.listing.title : 'Artigo removido'}
							</p>
						</button>
					{/each}
				</div>
			</aside>

			<section class="flex h-[520px] flex-col rounded-2xl border border-gray-2 bg-surface md:col-span-2">
				{#if activeConversation}
					<header class="flex items-center justify-between gap-3 border-b border-gray-1 px-5 py-3.5">
						<div class="min-w-0">
							<p class="truncate text-sm font-bold text-text">{activeConversation.otherUsername}</p>
							{#if activeConversation.listing}
								<p class="truncate text-xs text-text-muted">{activeConversation.listing.title}</p>
							{/if}
						</div>
						{#if activeConversation.listing}
							<a
								href={`/marketplace/${activeConversation.listing.id}`}
								class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-gray-2 bg-bg px-2.5 py-1.5 text-[11px] font-semibold text-text transition hover:border-yellow hover:text-yellow"
							>
								<span>Ver artigo</span>
								<ExternalLink class="h-3 w-3" />
							</a>
						{/if}
					</header>

					<div class="flex-1 space-y-2.5 overflow-y-auto p-4">
						{#if messagesQuery.isPending}
							<div class="space-y-2">
								<div class="h-10 w-2/3 animate-pulse rounded-xl bg-bg"></div>
								<div class="ml-auto h-10 w-1/2 animate-pulse rounded-xl bg-bg"></div>
							</div>
						{:else if liveMessages.length === 0}
							<p class="py-12 text-center text-xs text-text-muted">
								Sem mensagens nesta conversa. Envia a primeira abaixo.
							</p>
						{:else}
							{#each liveMessages as msg}
								{@const isMe = profileQuery.data?.id === msg.senderId}
								<div class="flex {isMe ? 'justify-end' : 'justify-start'}">
									<div
										class="max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs {isMe
											? 'bg-yellow font-medium text-bg-deep'
											: 'border border-gray-2 bg-bg text-text'}"
									>
										<p class="whitespace-pre-wrap break-words">{msg.text}</p>
										{#if msg.createdAt}
											<p
												class="mt-1 text-right text-[10px] {isMe
													? 'text-bg-deep/70'
													: 'text-text-muted'}"
											>
												{formatTime(msg.createdAt)}
											</p>
										{/if}
									</div>
								</div>
							{/each}
						{/if}
					</div>

					<form onsubmit={handleSend} class="space-y-2 border-t border-gray-1 p-3.5">
						{#if chatError}
							<p class="px-1 text-xs text-danger" role="alert">{chatError}</p>
						{/if}
						<div class="flex items-center gap-2">
							<input
								type="text"
								maxlength="500"
								bind:value={draft}
								placeholder="Escreve uma mensagem..."
								aria-label="Mensagem"
								class="flex-1 rounded-xl border border-gray-2 bg-bg px-4 py-2.5 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
							/>
							<button
								type="submit"
								disabled={sendMutation.isPending || !draft.trim()}
								aria-label="Enviar mensagem"
								class="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-yellow text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-50"
							>
								<Send class="h-4 w-4" />
							</button>
						</div>
					</form>
				{/if}
			</section>
		</div>
	{/if}
</div>
