<script lang="ts">
	import { page } from '$app/state';
	import { createMutation, createQuery } from '@tanstack/svelte-query';
	import { ArrowLeft, CheckCircle2, Clock, MapPin, Send, Tag } from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import {
		contactSeller,
		fetchMarketplaceItemById,
		formatListingPrice,
		listingTypeBadgeClass
	} from '$lib/services/marketplace';

	let itemId = $derived(page.params.id ?? '');

	const itemQuery = createQuery(() => ({
		queryKey: queryKeys.marketplace.detail(itemId),
		queryFn: () => fetchMarketplaceItemById(itemId),
		enabled: Boolean(itemId)
	}));

	let message = $state('');
	let contactError = $state('');
	let contactSent = $state(false);

	const contactMutation = createMutation(() => ({
		mutationFn: (text: string) => contactSeller(itemId, text),
		onSuccess: () => {
			contactSent = true;
			message = '';
		},
		onError: (err: Error) => {
			contactError = err.message || 'Não foi possível enviar a mensagem.';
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
		contactMutation.mutate(trimmed);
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

		<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-6">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-2">
					<span
						class="rounded-full border px-3 py-0.5 text-[11px] font-bold tracking-wide {listingTypeBadgeClass(
							item.type
						)}"
					>
						{item.type}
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
		</section>

		<section class="space-y-3">
			<h2 class="text-[11px] font-bold tracking-[0.16em] text-text-muted uppercase">
				INFORMAÇÕES
			</h2>
			<div class="grid gap-3 sm:grid-cols-3">
				<div class="rounded-2xl border border-gray-2 bg-surface p-4">
					<div class="flex items-center gap-2 text-xs text-text-muted">
						<Tag class="h-4 w-4 text-yellow" />
						<span>Estado</span>
					</div>
					<p class="mt-2 text-sm font-bold text-text">{item.condition}</p>
				</div>

				<div class="rounded-2xl border border-gray-2 bg-surface p-4">
					<div class="flex items-center gap-2 text-xs text-text-muted">
						<Clock class="h-4 w-4 text-yellow" />
						<span>Disponibilidade</span>
					</div>
					<p class="mt-2 text-sm font-bold text-text">{item.availability}</p>
				</div>

				<div class="rounded-2xl border border-gray-2 bg-surface p-4">
					<div class="flex items-center gap-2 text-xs text-text-muted">
						<MapPin class="h-4 w-4 text-yellow" />
						<span>Ponto de encontro</span>
					</div>
					<p class="mt-2 text-sm font-bold text-text">{item.meetupLocation}</p>
				</div>
			</div>
		</section>

		<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-6">
			<div>
				<h2 class="text-base font-semibold text-text">Demonstrar interesse</h2>
				<p class="mt-0.5 text-xs text-text-muted">
					Combina a entrega diretamente no campus com quem publicou o artigo.
				</p>
			</div>

			{#if contactSent}
				<div
					class="flex items-start gap-3 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success"
					role="status"
				>
					<CheckCircle2 class="mt-0.5 h-5 w-5 shrink-0" />
					<div>
						<p class="font-semibold">Mensagem enviada!</p>
						<p class="mt-0.5 text-xs text-success/90">
							O estudante será notificado para combinar em {item.meetupLocation}.
						</p>
					</div>
				</div>
			{:else}
				<form class="space-y-3" onsubmit={handleContactSubmit}>
					<div class="space-y-1.5">
						<label for="contact-message" class="block text-xs font-medium text-text-muted">
							Mensagem
						</label>
						<textarea
							id="contact-message"
							rows="3"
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
						disabled={contactMutation.isPending}
						class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-yellow px-4 py-3 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
					>
						<Send class="h-4 w-4" />
						<span>{contactMutation.isPending ? 'A enviar...' : 'Enviar mensagem'}</span>
					</button>
				</form>
			{/if}
		</section>
	{/if}
</div>
