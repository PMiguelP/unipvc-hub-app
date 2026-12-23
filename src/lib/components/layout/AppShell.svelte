<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { createInfiniteQuery, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { page } from '$app/state';
	import { BookOpen, CheckCircle2, Home, LogOut, MapPin, MessageSquare, ShoppingBag, User } from 'lucide-svelte';
	import { getAuthToken } from '$lib/http/session';
	import { queryKeys } from '$lib/query/client';
	import { logout } from '$lib/services/auth';
	import { conversationsQueryOptions, subscribeMarketplaceChat } from '$lib/services/marketplace';
	import { toast } from '$lib/toast.svelte';
	import { fetchProfile } from '$lib/services/profile';
	import { isUnread, loadReadState } from '$lib/unread.svelte';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();

	const queryClient = useQueryClient();
	const conversationsQuery = createInfiniteQuery(() => ({
		...conversationsQueryOptions,
		enabled: Boolean(getAuthToken())
	}));
	const profileQuery = createQuery(() => ({
		queryKey: queryKeys.profile.me,
		queryFn: fetchProfile,
		enabled: Boolean(getAuthToken())
	}));
	let userId = $derived(profileQuery.data?.id);
	$effect(() => {
		if (userId) loadReadState(userId);
	});

	let unreadCount = $derived(
		conversationsQuery.data?.pages.flatMap((p) => p.data).filter(isUnread).length ?? 0
	);
	let messagesLabel = $derived(
		unreadCount > 0 ? `Mensagens, ${unreadCount} por ler` : 'Mensagens'
	);

	onMount(() => {
		const reload = () =>
			void queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.conversations });
		return subscribeMarketplaceChat({ onMessage: reload, onReload: reload });
	});

	const navItems = [
		{ href: '/', label: 'Início', icon: Home },
		{ href: '/espacos', label: 'Espaços', icon: MapPin },
		{ href: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
		{ href: '/apontamentos', label: 'Apontamentos', icon: BookOpen },
		{ href: '/perfil', label: 'Perfil', icon: User }
	];

	function isActive(href: string, pathname: string): boolean {
		if (href === '/') return pathname === '/';
		return pathname === href || pathname.startsWith(`${href}/`);
	}
</script>

{#snippet unreadBadge(className = '')}
	{#if unreadCount > 0}
		<span
			class="flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow px-1 text-[11px] font-bold text-bg-deep {className}"
		>
			{unreadCount}
		</span>
	{/if}
{/snippet}

<div class="min-h-dvh bg-bg-deep text-text lg:flex">
	<aside
		class="hidden w-64 shrink-0 flex-col justify-between border-r border-gray-1 bg-bg px-5 py-7 lg:sticky lg:top-0 lg:flex lg:h-dvh"
	>
		<div class="space-y-8">
			<a href="/" class="flex items-center gap-3 px-2">
				<img
					src="/images/logo-unipvc-hub.png"
					alt="UNIPVC Hub"
					class="h-9 w-9 rounded-xl object-contain"
				/>
				<div>
					<p class="text-xs font-bold tracking-[0.14em] text-text uppercase">UNIPVC HUB</p>
					<p class="text-[11px] text-text-muted">O teu campus</p>
				</div>
			</a>

			<nav aria-label="Navegação principal" class="space-y-1.5">
				{#each navItems as item}
					{@const active = isActive(item.href, page.url.pathname)}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class="flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition active:scale-[0.98] {active
							? 'bg-yellow font-semibold text-bg-deep shadow-xs'
							: 'text-text-muted hover:bg-surface hover:text-text'}"
					>
						<item.icon class="h-4 w-4 shrink-0" />
						<span>{item.label}</span>
					</a>
				{/each}
			</nav>
		</div>

		<div class="space-y-2">
			<a
				href="/marketplace/conversas"
				aria-label={messagesLabel}
				class="flex min-h-10 items-center justify-center gap-2 rounded-xl border border-gray-2 bg-surface px-3.5 py-2 text-xs font-semibold text-text transition hover:border-yellow hover:text-yellow"
			>
				<MessageSquare class="h-3.5 w-3.5 text-yellow" />
				<span>Mensagens</span>
				{@render unreadBadge()}
			</a>
			<button
				type="button"
				onclick={logout}
				class="flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-gray-1 bg-bg-deep/60 px-3.5 py-2 text-xs font-medium text-text-muted transition hover:border-danger/40 hover:text-danger"
			>
				<LogOut class="h-3.5 w-3.5" />
				<span>Terminar sessão</span>
			</button>
		</div>
	</aside>

	<div class="flex min-w-0 flex-1 flex-col">
		<header
			class="sticky top-0 z-30 flex items-center justify-between border-b border-gray-1 bg-bg-deep/90 px-4 py-2.5 backdrop-blur-md lg:hidden"
		>
			<a href="/" class="flex items-center gap-2.5">
				<img
					src="/images/logo-unipvc-hub.png"
					alt="UNIPVC Hub"
					class="h-8 w-8 rounded-lg object-contain"
				/>
				<span class="text-xs font-bold tracking-[0.14em] text-text uppercase">UNIPVC HUB</span>
			</a>

			<div class="flex items-center gap-1.5">
				<a
					href="/marketplace/conversas"
					aria-label={messagesLabel}
					class="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-gray-2 bg-surface text-text-muted transition active:scale-95 hover:border-yellow hover:text-yellow"
				>
					<MessageSquare class="h-4 w-4" />
					{@render unreadBadge('absolute -top-1.5 -right-1.5')}
				</a>
				<a
					href="/perfil"
					aria-label="Abrir perfil"
					class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-gray-2 bg-surface text-text-muted transition active:scale-95 hover:border-yellow hover:text-yellow"
				>
					<User class="h-4 w-4" />
				</a>
			</div>
		</header>

		<main class="min-w-0 flex-1 pb-24 lg:pb-10">
			<div class="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6 lg:px-10 lg:py-9">
				{@render children()}
			</div>
		</main>
	</div>

	<div
		role="status"
		class="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center lg:bottom-8"
	>
		{#if toast.message}
			<p
				class="flex items-center gap-2 rounded-xl border border-success/40 bg-surface px-4 py-3 text-sm font-medium text-text shadow-lg"
			>
				<CheckCircle2 class="h-4 w-4 shrink-0 text-success" />
				{toast.message}
			</p>
		{/if}
	</div>

	<nav
		aria-label="Navegação móvel"
		class="fixed inset-x-0 bottom-0 z-40 border-t border-gray-1 bg-bg/95 backdrop-blur-md lg:hidden"
	>
		<div
			class="mx-auto flex max-w-md justify-between px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
		>
			{#each navItems as item}
				{@const active = isActive(item.href, page.url.pathname)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="flex min-h-12 min-w-12 flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-medium transition active:scale-95 {active
						? 'text-yellow'
						: 'text-text-muted hover:text-text'}"
				>
					<span
						class="flex h-7 w-11 items-center justify-center rounded-full transition {active
							? 'bg-yellow/15'
							: ''}"
					>
						<item.icon class="h-4.5 w-4.5" />
					</span>
					<span class="leading-none">{item.label}</span>
				</a>
			{/each}
		</div>
	</nav>
</div>
