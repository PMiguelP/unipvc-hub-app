<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { BookOpen, Home, MapPin, ShoppingBag, User } from 'lucide-svelte';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();

	const navItems = [
		{ href: '/', label: 'Início', icon: Home },
		{ href: '/espacos', label: 'Espaços', icon: MapPin },
		{ href: '/marketplace', label: 'Mercado', icon: ShoppingBag },
		{ href: '/apontamentos', label: 'Notas', icon: BookOpen },
		{ href: '/perfil', label: 'Perfil', icon: User }
	];

	function isActive(href: string, pathname: string): boolean {
		if (href === '/') return pathname === '/';
		return pathname === href || pathname.startsWith(`${href}/`);
	}
</script>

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
						class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition {active
							? 'bg-yellow text-bg-deep font-semibold'
							: 'text-text-muted hover:bg-surface hover:text-text'}"
					>
						<item.icon class="h-4 w-4 shrink-0" />
						<span>{item.label}</span>
					</a>
				{/each}
			</nav>
		</div>

		<a
			href="/login"
			class="rounded-xl border border-gray-2 bg-surface px-3.5 py-2.5 text-center text-xs font-medium text-text-muted transition hover:border-yellow hover:text-text"
		>
			Aceder / trocar conta
		</a>
	</aside>

	<div class="min-w-0 flex-1 pb-24 lg:pb-10">
		<div class="mx-auto w-full max-w-4xl px-5 py-7 sm:px-8 lg:px-10 lg:py-9">
			{@render children()}
		</div>
	</div>

	<nav
		aria-label="Navegação móvel"
		class="fixed inset-x-0 bottom-0 z-40 border-t border-gray-1 bg-bg/95 backdrop-blur-md lg:hidden"
	>
		<div class="mx-auto grid max-w-md grid-cols-5 px-2 py-2">
			{#each navItems as item}
				{@const active = isActive(item.href, page.url.pathname)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition {active
						? 'text-yellow'
						: 'text-text-muted hover:text-text'}"
				>
					<item.icon class="h-5 w-5" />
					<span>{item.label}</span>
				</a>
			{/each}
		</div>
	</nav>
</div>
