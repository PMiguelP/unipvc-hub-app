<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowLeft, ChevronDown } from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import {
		createMarketplaceItem,
		ITEM_CONDITIONS,
		LISTING_CATEGORIES,
		LISTING_TYPES,
		listingTypeBadgeClass
	} from '$lib/services/marketplace';
	import type { ListingCategory, ListingType } from '$lib/types/domain';

	const queryClient = useQueryClient();

	let type = $state<ListingType>('VENDA');
	let category = $state<ListingCategory>('Livros');
	let title = $state('');
	let subtitle = $state('');
	let priceInput = $state('');
	let condition = $state<string>(ITEM_CONDITIONS[1]);
	let availability = $state('Imediata');
	let meetupLocation = $state('Biblioteca Central');
	let description = $state('');
	let formError = $state('');

	const createMutationState = createMutation(() => ({
		mutationFn: createMarketplaceItem,
		onSuccess: async (created) => {
			await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
			goto(`/marketplace/${created.id}`);
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível publicar o artigo.';
		}
	}));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';

		if (!title.trim()) {
			formError = 'Indica o título do artigo.';
			return;
		}
		if (!meetupLocation.trim()) {
			formError = 'Indica um ponto de encontro no campus.';
			return;
		}
		if (!description.trim()) {
			formError = 'Adiciona uma breve descrição do artigo.';
			return;
		}

		let parsedPrice: number | null = null;
		if (type === 'VENDA') {
			const normalized = Number(priceInput.replace(',', '.'));
			if (!priceInput.trim() || Number.isNaN(normalized) || normalized <= 0) {
				formError = 'Indica um preço válido em euros para anúncios de venda.';
				return;
			}
			parsedPrice = normalized;
		}

		createMutationState.mutate({
			type,
			category,
			title,
			subtitle,
			price: parsedPrice,
			condition,
			availability,
			meetupLocation,
			description
		});
	}
</script>

<svelte:head>
	<title>Publicar artigo · Marketplace · UniPVC Hub</title>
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
			MARKETPLACE &nbsp;/&nbsp; NOVO ANÚNCIO
		</p>
	</div>

	<header class="space-y-1">
		<h1 class="text-3xl font-bold tracking-tight text-text">Publicar artigo</h1>
		<p class="text-sm text-text-muted">Partilha algo útil com a comunidade académica.</p>
	</header>

	<form
		class="space-y-5 rounded-2xl border border-gray-2 bg-surface p-6"
		onsubmit={handleSubmit}
	>
		<div class="space-y-2">
			<span class="block text-xs font-medium text-text-muted">Tipo de anúncio</span>
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
				{#each LISTING_TYPES as option}
					<button
						type="button"
						onclick={() => (type = option)}
						class="cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-bold transition {type === option
							? listingTypeBadgeClass(option)
							: 'border-gray-2 bg-bg text-text-muted hover:text-text'}"
					>
						{option}
					</button>
				{/each}
			</div>
		</div>

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="space-y-1.5">
				<label for="item-title" class="block text-xs font-medium text-text-muted">
					Título *
				</label>
				<input
					id="item-title"
					type="text"
					bind:value={title}
					placeholder="Ex.: Livro de Cálculo I"
					class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
				/>
			</div>

			<div class="space-y-1.5">
				<label for="item-category" class="block text-xs font-medium text-text-muted">
					Categoria
				</label>
				<div class="relative">
					<select
						id="item-category"
						bind:value={category}
						class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
					>
						{#each LISTING_CATEGORIES as cat}
							<option value={cat}>{cat}</option>
						{/each}
					</select>
					<ChevronDown
						class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
					/>
				</div>
			</div>
		</div>

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="space-y-1.5">
				<label for="item-subtitle" class="block text-xs font-medium text-text-muted">
					Resumo curto (opcional)
				</label>
				<input
					id="item-subtitle"
					type="text"
					bind:value={subtitle}
					placeholder="Ex.: 2.ª edição · com exercícios resolvidos"
					class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
				/>
			</div>

			{#if type === 'VENDA'}
				<div class="space-y-1.5">
					<label for="item-price" class="block text-xs font-medium text-text-muted">
						Preço (€) *
					</label>
					<input
						id="item-price"
						type="text"
						inputmode="decimal"
						bind:value={priceInput}
						placeholder="Ex.: 12"
						class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
					/>
				</div>
			{:else}
				<div class="space-y-1.5">
					<label for="item-condition" class="block text-xs font-medium text-text-muted">
						Estado
					</label>
					<div class="relative">
						<select
							id="item-condition"
							bind:value={condition}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each ITEM_CONDITIONS as cond}
								<option value={cond}>{cond}</option>
							{/each}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
						/>
					</div>
				</div>
			{/if}
		</div>

		<div class="grid gap-4 sm:grid-cols-3">
			{#if type === 'VENDA'}
				<div class="space-y-1.5">
					<label for="item-condition-sale" class="block text-xs font-medium text-text-muted">
						Estado
					</label>
					<div class="relative">
						<select
							id="item-condition-sale"
							bind:value={condition}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each ITEM_CONDITIONS as cond}
								<option value={cond}>{cond}</option>
							{/each}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
						/>
					</div>
				</div>
			{/if}

			<div class="space-y-1.5 {type === 'VENDA' ? '' : 'sm:col-span-1'}">
				<label for="item-availability" class="block text-xs font-medium text-text-muted">
					Disponibilidade
				</label>
				<input
					id="item-availability"
					type="text"
					bind:value={availability}
					placeholder="Ex.: Imediata"
					class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
				/>
			</div>

			<div class="space-y-1.5 {type === 'VENDA' ? '' : 'sm:col-span-2'}">
				<label for="item-meetup" class="block text-xs font-medium text-text-muted">
					Ponto de encontro *
				</label>
				<input
					id="item-meetup"
					type="text"
					bind:value={meetupLocation}
					placeholder="Ex.: Biblioteca Central · Piso 1"
					class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
				/>
			</div>
		</div>

		<div class="space-y-1.5">
			<label for="item-description" class="block text-xs font-medium text-text-muted">
				Descrição *
			</label>
			<textarea
				id="item-description"
				rows="4"
				bind:value={description}
				placeholder="Descreve o estado, detalhes relevantes ou o que procuras em troca."
				class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
			></textarea>
		</div>

		{#if formError}
			<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
		{/if}

		<div class="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-end">
			<a
				href="/marketplace"
				class="inline-flex items-center justify-center rounded-xl border border-gray-2 bg-bg px-5 py-3 text-sm font-semibold text-text-muted transition hover:border-yellow hover:text-text"
			>
				Cancelar
			</a>
			<button
				type="submit"
				disabled={createMutationState.isPending}
				class="inline-flex cursor-pointer items-center justify-center rounded-xl bg-yellow px-6 py-3 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
			>
				{createMutationState.isPending ? 'A publicar...' : 'Publicar artigo'}
			</button>
		</div>
	</form>
</div>
