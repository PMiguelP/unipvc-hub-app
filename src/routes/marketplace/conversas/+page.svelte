<script lang="ts">
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import {
		createInfiniteQuery,
		createMutation,
		createQuery,
		useQueryClient
	} from '@tanstack/svelte-query';
	import {
		ArrowLeft,
		ExternalLink,
		MessageSquare,
		Send,
		ShoppingBag
	} from 'lucide-svelte';
	import { Badge, Button, EmptyState, SearchInput } from '$lib/components/ui';
	import { queryKeys } from '$lib/query/client';
	import { makeInitials } from '$lib/services/auth';
	import {
		fetchConversationMessages,
		fetchMarketplaceConversationById,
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
		getNextPageParam: (last) =>
			last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined
	}));

	let conversations = $derived(conversationsQuery.data?.pages.flatMap((p) => p.data) ?? []);
	let totalConversations = $derived(
		conversationsQuery.data?.pages[0]?.meta.total ?? conversations.length
	);

	let search = $state('');
	let filteredConversations = $derived.by(() => {
		const q = search.trim().toLowerCase();
		if (!q) return conversations;
		return conversations.filter(
			(c) =>
				c.otherUsername.toLowerCase().includes(q) ||
				(c.listing?.title.toLowerCase().includes(q) ?? false)
		);
	});

	const initialConvId = page.url.searchParams.get('id') ?? '';
	let selectedId = $state(initialConvId);
	let mobileShowThread = $state(Boolean(initialConvId));
	let unreadIds = $state<string[]>([]);
	let liveSocketMessages = $state<MarketplaceMessage[]>([]);
	let draft = $state('');
	let chatError = $state('');
	let messagesContainer = $state<HTMLDivElement | null>(null);
	let lastScrolledCount = 0;

	$effect(() => {
		if (!selectedId && conversations.length > 0) {
			selectedId = conversations[0].id;
		}
	});

	const messagesQuery = createInfiniteQuery(() => ({
		queryKey: queryKeys.marketplace.messages(selectedId),
		initialPageParam: 1,
		queryFn: ({ pageParam }) => fetchConversationMessages(selectedId, pageParam, 30),
		getNextPageParam: (last) =>
			last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
		enabled: Boolean(selectedId)
	}));

	let orderedMessages = $derived.by(() => {
		const loaded = messagesQuery.data?.pages.flatMap((p) => p.data) ?? [];
		const map = new Map<string, MarketplaceMessage>();
		for (const m of loaded) map.set(m.id, m);
		for (const m of liveSocketMessages) {
			if (!m.conversationId || m.conversationId === selectedId) {
				map.set(m.id, m);
			}
		}
		return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
	});

	async function scrollToBottom(smooth = false) {
		await tick();
		if (!messagesContainer) return;
		messagesContainer.scrollTo({
			top: messagesContainer.scrollHeight,
			behavior: smooth ? 'smooth' : 'auto'
		});
	}

	$effect(() => {
		const count = orderedMessages.length;
		if (count > 0 && lastScrolledCount === 0) {
			lastScrolledCount = count;
			void scrollToBottom(false);
		}
	});

	$effect(() => {
		return subscribeMarketplaceChat({
			onMessage: (incoming) => {
				void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.conversations });
				if (incoming.conversationId && incoming.conversationId !== selectedId) {
					if (!unreadIds.includes(incoming.conversationId)) {
						unreadIds = [...unreadIds, incoming.conversationId];
					}
					return;
				}
				if (!liveSocketMessages.some((m) => m.id === incoming.id)) {
					liveSocketMessages = [...liveSocketMessages, incoming];
					void scrollToBottom(true);
				}
			},
			onReload: () => {
				void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.conversations });
				void queryClient.invalidateQueries({
					queryKey: queryKeys.marketplace.messages(selectedId)
				});
			}
		});
	});

	let listedConversation = $derived(conversations.find((c) => c.id === selectedId));

	const conversationQuery = createQuery(() => ({
		queryKey: queryKeys.marketplace.conversation(selectedId),
		queryFn: () => fetchMarketplaceConversationById(selectedId),
		enabled: Boolean(selectedId) && conversationsQuery.isSuccess && !listedConversation
	}));

	let activeConversation = $derived(listedConversation ?? conversationQuery.data);

	const sendMutation = createMutation(() => ({
		mutationFn: (text: string) => sendMarketplaceMessage(selectedId, text),
		onSuccess: (_, text) => {
			if (draft.trim() === text) draft = '';
			chatError = '';
		},
		onError: (err: Error) => {
			chatError = err.message || 'Não foi possível enviar a mensagem.';
		}
	}));

	function selectConversation(id: string) {
		if (selectedId !== id) {
			liveSocketMessages = [];
			lastScrolledCount = 0;
		}
		selectedId = id;
		unreadIds = unreadIds.filter((u) => u !== id);
		chatError = '';
		mobileShowThread = true;
	}

	function submitMessage() {
		chatError = '';
		const trimmed = draft.trim();
		if (!trimmed || !selectedId || sendMutation.isPending) return;
		sendMutation.mutate(trimmed);
	}

	function handleFormSubmit(event: SubmitEvent) {
		event.preventDefault();
		submitMessage();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			submitMessage();
		}
	}

	function formatTime(iso?: string): string {
		if (!iso) return '';
		const date = new Date(iso);
		if (Number.isNaN(date.getTime())) return '';
		return date.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
	}

	function dayKey(iso?: string): string {
		if (!iso) return '';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
	}

	function formatDayLabel(iso?: string): string {
		if (!iso) return '';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		const now = new Date();
		const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
		const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);
		if (diffDays === 0) return 'Hoje';
		if (diffDays === 1) return 'Ontem';
		return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' });
	}

	function formatListTimestamp(iso?: string): string {
		if (!iso) return '';
		const label = formatDayLabel(iso);
		return label === 'Hoje' ? formatTime(iso) : label;
	}
</script>

<svelte:head>
	<title>Mensagens · Marketplace · UniPVC Hub</title>
</svelte:head>

<div class="space-y-4">
	<div class="flex items-center justify-between gap-3 {mobileShowThread ? 'hidden md:flex' : 'flex'}">
		<div class="flex items-center gap-3">
			<Button href="/marketplace" variant="secondary" size="icon" aria-label="Voltar ao marketplace">
				<ArrowLeft class="h-4 w-4" />
			</Button>
			<div>
				<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
					MARKETPLACE / MENSAGENS
				</p>
				<h1 class="text-2xl font-bold tracking-tight text-text">Conversas</h1>
			</div>
		</div>
		<Badge tone="live">AO VIVO</Badge>
	</div>

	{#if conversationsQuery.isPending}
		<div class="grid gap-3 md:grid-cols-12">
			<div class="h-[520px] animate-pulse rounded-2xl bg-surface md:col-span-4"></div>
			<div class="hidden h-[520px] animate-pulse rounded-2xl bg-surface md:col-span-8 md:block"></div>
		</div>
	{:else if conversationsQuery.error}
		<EmptyState title="Não foi possível carregar as conversas." tone="danger">
			{#snippet actions()}
				<Button size="sm" onclick={() => conversationsQuery.refetch()}>Tentar novamente</Button>
			{/snippet}
		</EmptyState>
	{:else if conversations.length === 0}
		<EmptyState
			title="Sem conversas ainda."
			description="Abre um artigo no marketplace e toca em «Iniciar conversa» para falar diretamente com o estudante."
		>
			{#snippet icon()}
				<MessageSquare class="h-5 w-5" />
			{/snippet}
			{#snippet actions()}
				<Button href="/marketplace" size="sm">Explorar marketplace</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<div
			class="grid overflow-hidden rounded-2xl border border-gray-2 bg-surface md:h-[calc(100dvh-11.5rem)] md:min-h-[540px] md:grid-cols-12"
		>
			<!-- Lista de conversas (estilo WhatsApp) -->
			<aside
				class="flex flex-col border-gray-1 md:col-span-4 md:border-r {mobileShowThread
					? 'hidden md:flex'
					: 'flex min-h-[65dvh] md:min-h-0'}"
			>
				<div class="border-b border-gray-1 p-3">
					<SearchInput
						bind:value={search}
						placeholder="Procurar conversa ou artigo..."
						ariaLabel="Procurar conversas"
					/>
					<p class="mt-2 px-1 text-[11px] font-medium text-text-muted tabular-nums">
						{totalConversations} {totalConversations === 1 ? 'conversa' : 'conversas'}
					</p>
				</div>

				<div class="flex-1 divide-y divide-gray-1/60 overflow-y-auto">
					{#each filteredConversations as conv}
						{@const active = conv.id === selectedId}
						{@const hasUnread = unreadIds.includes(conv.id)}
						<button
							type="button"
							onclick={() => selectConversation(conv.id)}
							class="flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition active:bg-surface-hover {active
								? 'bg-yellow/10'
								: 'hover:bg-surface-hover/60'}"
						>
							<div
								class="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-extrabold {active
									? 'bg-yellow text-bg-deep'
									: 'border border-gray-2 bg-bg text-yellow'}"
							>
								{makeInitials(conv.otherUsername)}
								{#if hasUnread}
									<span
										class="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface bg-success"
									></span>
								{/if}
							</div>

							<div class="min-w-0 flex-1">
								<div class="flex items-baseline justify-between gap-2">
									<p class="truncate text-sm font-semibold text-text">
										{conv.otherUsername}
									</p>
									<span
										class="shrink-0 text-[11px] tabular-nums {hasUnread
											? 'font-bold text-yellow'
											: 'text-text-muted'}"
									>
										{formatListTimestamp(conv.updatedAt)}
									</span>
								</div>
								<p class="mt-0.5 flex items-center gap-1 truncate text-xs text-text-muted">
									<ShoppingBag class="h-3 w-3 shrink-0 text-yellow/80" />
									<span class="truncate">
										{conv.listing ? conv.listing.title : 'Artigo removido'}
									</span>
								</p>
							</div>
						</button>
					{/each}

					{#if conversationsQuery.hasNextPage}
						<div class="p-3">
							<Button
								variant="secondary"
								size="sm"
								class="w-full"
								disabled={conversationsQuery.isFetchingNextPage}
								onclick={() => conversationsQuery.fetchNextPage()}
							>
								{conversationsQuery.isFetchingNextPage ? 'A carregar...' : 'Carregar mais'}
							</Button>
						</div>
					{/if}
				</div>
			</aside>

			<!-- Conversa ativa (estilo WhatsApp) -->
			<section
				class="flex h-[calc(100dvh-10.5rem)] min-h-[460px] flex-col md:col-span-8 md:h-auto md:min-h-0 {mobileShowThread
					? 'flex'
					: 'hidden md:flex'}"
			>
				{#if activeConversation}
					<!-- Header da pessoa -->
					<header class="border-b border-gray-1 bg-bg/80 backdrop-blur-md">
						<div class="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-4">
							<div class="flex min-w-0 items-center gap-2.5">
								<button
									type="button"
									onclick={() => (mobileShowThread = false)}
									aria-label="Voltar às conversas"
									class="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-text transition hover:bg-surface md:hidden"
								>
									<ArrowLeft class="h-5 w-5" />
								</button>

								<div
									class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-yellow text-xs font-extrabold text-bg-deep"
								>
									{makeInitials(activeConversation.otherUsername)}
								</div>

								<div class="min-w-0">
									<p class="truncate text-sm font-bold text-text">
										{activeConversation.otherUsername}
									</p>
									<p class="flex items-center gap-1.5 text-[11px] text-success">
										<span class="h-1.5 w-1.5 rounded-full bg-success"></span>
										<span>Chat em tempo real</span>
									</p>
								</div>
							</div>

							{#if activeConversation.listing}
								<Button
									href={`/marketplace/${activeConversation.listing.id}`}
									variant="secondary"
									size="sm"
								>
									<span class="hidden sm:inline">Ver artigo</span>
									<ExternalLink class="h-3.5 w-3.5" />
								</Button>
							{/if}
						</div>

						{#if activeConversation.listing}
							<div
								class="flex items-center justify-between gap-2 border-t border-gray-1/70 bg-surface/60 px-4 py-1.5 text-[11px]"
							>
								<span class="flex min-w-0 items-center gap-1.5 text-text-muted">
									<ShoppingBag class="h-3.5 w-3.5 shrink-0 text-yellow" />
									<span class="truncate font-medium text-text">
										{activeConversation.listing.title}
									</span>
								</span>
								<Badge
									tone={activeConversation.listing.status === 'active' ? 'success' : 'default'}
									class="shrink-0 text-[10px]"
								>
									{activeConversation.listing.status === 'active' ? 'Ativo' : 'Concluído'}
								</Badge>
							</div>
						{/if}
					</header>

					<!-- Área de mensagens -->
					<div
						bind:this={messagesContainer}
						class="flex-1 overflow-y-auto px-3 py-4 sm:px-5"
						style="background-image: radial-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px); background-size: 18px 18px; background-color: var(--color-bg-deep);"
					>
						{#if messagesQuery.isPending}
							<div class="space-y-3">
								<div class="h-11 w-3/5 animate-pulse rounded-2xl bg-surface"></div>
								<div class="ml-auto h-11 w-1/2 animate-pulse rounded-2xl bg-surface"></div>
								<div class="h-11 w-2/5 animate-pulse rounded-2xl bg-surface"></div>
							</div>
						{:else if orderedMessages.length === 0}
							<div class="flex h-full flex-col items-center justify-center text-center">
								<div class="rounded-2xl border border-gray-2 bg-surface/90 px-5 py-4">
									<p class="text-xs font-semibold text-text">Inicia a conversa</p>
									<p class="mt-1 text-[11px] text-text-muted">
										Combina o ponto de encontro no campus com {activeConversation.otherUsername}.
									</p>
								</div>
							</div>
						{:else}
							{#if messagesQuery.hasNextPage}
								<div class="mb-4 flex justify-center">
									<button
										type="button"
										disabled={messagesQuery.isFetchingNextPage}
										onclick={() => messagesQuery.fetchNextPage()}
										class="cursor-pointer rounded-full border border-gray-2 bg-surface px-3.5 py-1 text-[11px] font-semibold text-text-muted transition hover:border-yellow hover:text-text disabled:opacity-50"
									>
										{messagesQuery.isFetchingNextPage ? 'A carregar...' : 'Carregar anteriores'}
									</button>
								</div>
							{/if}

							<div>
								{#each orderedMessages as msg, i}
									{@const isMe = profileQuery.data?.id === msg.senderId}
									{@const prev = i > 0 ? orderedMessages[i - 1] : null}
									{@const next = i < orderedMessages.length - 1 ? orderedMessages[i + 1] : null}
									{@const showDay = !prev || dayKey(prev.createdAt) !== dayKey(msg.createdAt)}
									{@const sameAsPrev = !showDay && prev?.senderId === msg.senderId}
									{@const sameAsNext =
										Boolean(next) &&
										dayKey(next?.createdAt) === dayKey(msg.createdAt) &&
										next?.senderId === msg.senderId}

									{#if showDay}
										<div class="my-3 flex justify-center">
											<span
												class="rounded-full border border-gray-2 bg-surface/90 px-3 py-0.5 text-[10px] font-semibold tracking-wide text-text-muted"
											>
												{formatDayLabel(msg.createdAt)}
											</span>
										</div>
									{/if}

									<div
										class="flex {isMe ? 'justify-end' : 'justify-start'} {sameAsPrev
											? 'mt-1'
											: 'mt-3'}"
									>
										<div
											class="max-w-[82%] px-3.5 py-2 text-[13px] leading-snug shadow-xs sm:max-w-[72%] {isMe
												? `bg-yellow text-bg-deep ${sameAsNext ? 'rounded-2xl rounded-br-md' : 'rounded-2xl rounded-br-xs'}`
												: `border border-gray-2/70 bg-surface text-text ${sameAsNext ? 'rounded-2xl rounded-bl-md' : 'rounded-2xl rounded-bl-xs'}`}"
										>
											<span class="whitespace-pre-wrap break-words">{msg.text}</span>
											<span
												class="ml-2 inline-flex items-center gap-0.5 align-bottom text-[10px] tabular-nums {isMe
													? 'text-bg-deep/65'
													: 'text-text-muted'}"
											>
												{formatTime(msg.createdAt)}
											</span>
										</div>
									</div>
								{/each}
							</div>
						{/if}
					</div>

					<!-- Composer estilo WhatsApp -->
					<form onsubmit={handleFormSubmit} class="border-t border-gray-1 bg-bg p-2.5 sm:p-3">
						{#if chatError}
							<p class="mb-2 px-1 text-xs font-medium text-danger" role="alert">{chatError}</p>
						{/if}
						<div class="flex items-end gap-2">
							<div class="relative flex-1">
								<textarea
									rows="1"
									maxlength="500"
									bind:value={draft}
									onkeydown={handleKeydown}
									placeholder="Escreve uma mensagem..."
									aria-label="Mensagem"
									class="max-h-28 min-h-11 w-full resize-none rounded-2xl border border-gray-2 bg-surface px-4 py-2.5 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
								></textarea>
								{#if draft.length > 400}
									<span class="absolute right-3 bottom-2 text-[10px] text-text-muted tabular-nums">
										{draft.length}/500
									</span>
								{/if}
							</div>

							<button
								type="submit"
								disabled={sendMutation.isPending || !draft.trim()}
								aria-label="Enviar mensagem"
								class="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-yellow text-bg-deep shadow-xs transition active:scale-95 hover:bg-amber disabled:cursor-not-allowed disabled:opacity-40"
							>
								<Send class="h-4.5 w-4.5" />
							</button>
						</div>
					</form>
				{/if}
			</section>
		</div>
	{/if}
</div>
