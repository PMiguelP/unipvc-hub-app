<script lang="ts">
	import {
		createInfiniteQuery,
		createMutation,
		createQuery,
		useQueryClient
	} from '@tanstack/svelte-query';
	import { ArrowLeft, ExternalLink, MessageSquare, Send, User } from 'lucide-svelte';
	import { Badge, Button, EmptyState, PageHeader } from '$lib/components/ui';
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

	const conversationsQuery = createInfiniteQuery(() => ({
		queryKey: queryKeys.marketplace.conversations,
		initialPageParam: 1,
		queryFn: ({ pageParam }) => fetchMarketplaceConversations(pageParam, 20),
		getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined)
	}));

	let conversations = $derived(conversationsQuery.data?.pages.flatMap((p) => p.data) ?? []);
	let totalConversations = $derived(
		conversationsQuery.data?.pages[0]?.meta.total ?? conversations.length
	);

	let selectedId = $state('');
	let mobileShowThread = $state(false);
	let liveMessages = $state<MarketplaceMessage[]>([]);
	let draft = $state('');
	let chatError = $state('');

	$effect(() => {
		if (!selectedId && conversations.length > 0) {
			selectedId = conversations[0].id;
		}
	});

	const messagesQuery = createInfiniteQuery(() => ({
		queryKey: queryKeys.marketplace.messages(selectedId),
		initialPageParam: 1,
		queryFn: ({ pageParam }) => fetchConversationMessages(selectedId, pageParam, 30),
		getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
		enabled: Boolean(selectedId)
	}));

	$effect(() => {
		const pages = messagesQuery.data?.pages;
		if (!pages) return;
		const loaded = pages.flatMap((p) => p.data);
		const seen = new Set(loaded.map((m) => m.id));
		const socketOnly = liveMessages.filter((m) => !seen.has(m.id));
		liveMessages = [...loaded, ...socketOnly];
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

	let activeConversation = $derived(conversations.find((c) => c.id === selectedId) ?? null);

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

	function selectConversation(id: string) {
		if (selectedId !== id) {
			liveMessages = [];
		}
		selectedId = id;
		chatError = '';
		mobileShowThread = true;
	}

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

<div class="space-y-5">
	<PageHeader
		eyebrow="MARKETPLACE / LIVE CHAT"
		title="Mensagens"
		backHref="/marketplace"
		backLabel="Voltar ao marketplace"
	>
		{#snippet actions()}
			<Badge tone="live">AO VIVO</Badge>
		{/snippet}
	</PageHeader>

	{#if conversationsQuery.isPending}
		<div class="grid gap-4 md:grid-cols-3">
			<div class="h-72 animate-pulse rounded-2xl bg-surface"></div>
			<div class="hidden h-72 animate-pulse rounded-2xl bg-surface md:col-span-2 md:block"></div>
		</div>
	{:else if conversationsQuery.error}
		<EmptyState title="Não foi possível carregar as conversas." tone="danger">
			{#snippet actions()}
				<Button size="sm" onclick={() => conversationsQuery.refetch()}>Tentar novamente</Button>
			{/snippet}
		</EmptyState>
	{:else if conversations.length === 0}
		<EmptyState
			title="Ainda não tens conversas."
			description="Abre um artigo no marketplace e envia uma mensagem para começar a conversar ao vivo."
		>
			{#snippet icon()}
				<MessageSquare class="h-5 w-5" />
			{/snippet}
			{#snippet actions()}
				<Button href="/marketplace" size="sm">Explorar marketplace</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<div class="grid gap-4 md:grid-cols-3">
			<aside
				class="space-y-2 rounded-2xl border border-gray-2 bg-surface p-3 {mobileShowThread
					? 'hidden md:block'
					: 'block'}"
			>
				<p class="px-2 py-1 text-[11px] font-bold tracking-[0.14em] text-text-muted uppercase">
					Conversas ({totalConversations})
				</p>
				<div class="space-y-1.5">
					{#each conversations as conv}
						{@const active = conv.id === selectedId}
						<button
							type="button"
							onclick={() => selectConversation(conv.id)}
							class="min-h-14 w-full cursor-pointer rounded-xl border p-3 text-left transition active:scale-[0.99] {active
								? 'border-yellow bg-yellow/10'
								: 'border-transparent bg-bg hover:border-gray-2'}"
						>
							<div class="flex items-center justify-between gap-2">
								<span class="inline-flex items-center gap-1.5 truncate text-xs font-bold text-text">
									<User class="h-3.5 w-3.5 shrink-0 text-yellow" />
									{conv.otherUsername}
								</span>
								<span class="shrink-0 text-[10px] text-text-muted tabular-nums">
									{formatTime(conv.updatedAt)}
								</span>
							</div>
							<p class="mt-1 truncate text-[11px] text-text-muted">
								{conv.listing ? conv.listing.title : 'Artigo removido'}
							</p>
						</button>
					{/each}
				</div>
				{#if conversationsQuery.hasNextPage}
					<Button
						variant="secondary"
						size="sm"
						class="w-full"
						disabled={conversationsQuery.isFetchingNextPage}
						onclick={() => conversationsQuery.fetchNextPage()}
					>
						{conversationsQuery.isFetchingNextPage ? 'A carregar...' : 'Carregar mais'}
					</Button>
				{/if}
			</aside>

			<section
				class="h-[calc(100dvh-16rem)] min-h-[420px] flex-col rounded-2xl border border-gray-2 bg-surface md:col-span-2 md:h-[520px] {mobileShowThread
					? 'flex'
					: 'hidden md:flex'}"
			>
				{#if activeConversation}
					<header class="flex items-center justify-between gap-2 border-b border-gray-1 px-4 py-3">
						<div class="flex min-w-0 items-center gap-2.5">
							<button
								type="button"
								onclick={() => (mobileShowThread = false)}
								aria-label="Voltar à lista de conversas"
								class="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-gray-2 bg-bg text-text md:hidden"
							>
								<ArrowLeft class="h-4 w-4" />
							</button>
							<div class="min-w-0">
								<p class="truncate text-sm font-bold text-text">
									{activeConversation.otherUsername}
								</p>
								{#if activeConversation.listing}
									<p class="truncate text-xs text-text-muted">
										{activeConversation.listing.title}
									</p>
								{/if}
							</div>
						</div>
						{#if activeConversation.listing}
							<Button
								href={`/marketplace/${activeConversation.listing.id}`}
								variant="secondary"
								size="sm"
							>
								<span>Artigo</span>
								<ExternalLink class="h-3 w-3" />
							</Button>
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
							{#if messagesQuery.hasNextPage}
								<div class="flex justify-center pb-1">
									<Button
										variant="secondary"
										size="sm"
										disabled={messagesQuery.isFetchingNextPage}
										onclick={() => messagesQuery.fetchNextPage()}
									>
										{messagesQuery.isFetchingNextPage ? 'A carregar...' : 'Mensagens anteriores'}
									</Button>
								</div>
							{/if}
							{#each liveMessages as msg}
								{@const isMe = profileQuery.data?.id === msg.senderId}
								<div class="flex {isMe ? 'justify-end' : 'justify-start'}">
									<div
										class="max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs {isMe
											? 'bg-yellow font-medium text-bg-deep'
											: 'border border-gray-2 bg-bg text-text'}"
									>
										<p class="whitespace-pre-wrap break-words">{msg.text}</p>
										{#if msg.createdAt}
											<p
												class="mt-1 text-right text-[10px] tabular-nums {isMe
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

					<form onsubmit={handleSend} class="space-y-2 border-t border-gray-1 p-3">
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
								class="min-h-11 flex-1 rounded-xl border border-gray-2 bg-bg px-4 py-2.5 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
							/>
							<Button
								type="submit"
								size="icon"
								disabled={sendMutation.isPending || !draft.trim()}
								aria-label="Enviar mensagem"
							>
								<Send class="h-4 w-4" />
							</Button>
						</div>
					</form>
				{/if}
			</section>
		</div>
	{/if}
</div>
