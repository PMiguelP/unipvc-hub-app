<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowLeft, ChevronDown, ImagePlus, X } from 'lucide-svelte';
	import { FieldError } from '$lib/components/ui';
	import { validateImages } from '$lib/files';
	import { queryKeys } from '$lib/query/client';
	import {
		createMarketplaceItem,
		ITEM_CONDITIONS,
		LISTING_CATEGORIES,
		LISTING_TYPES,
		listingTypeBadgeClass,
		listingTypeLabel
	} from '$lib/services/marketplace';
	import { showToast } from '$lib/toast.svelte';
	import type {
		ApiListingCondition,
		ListingCategory,
		ListingKind,
		ListingType
	} from '$lib/types/domain';

	const queryClient = useQueryClient();

	let kind = $state<ListingKind>('offer');
	let type = $state<ListingType>('VENDA');
	let category = $state<ListingCategory>('Livros');
	let title = $state('');
	let priceInput = $state('');
	let condition = $state<ApiListingCondition>('like-new');
	let description = $state('');
	let images = $state<File[]>([]);
	let formError = $state('');

	const createMutationState = createMutation(() => ({
		mutationFn: createMarketplaceItem,
		onSuccess: async (created) => {
			await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
			showToast('Anúncio publicado com sucesso.');
			goto(`/marketplace/${created.id}`);
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível publicar o artigo.';
		}
	}));

	function handleFileSelect(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const selected = Array.from(input.files ?? []);
		if (selected.length === 0) return;
		images = [...images, ...selected].slice(0, 3);
		input.value = '';
	}

	function removeImage(index: number) {
		images = images.filter((_, idx) => idx !== index);
	}

	let submitted = $state(false);
	let price = $derived(Number(priceInput.replace(',', '.')));

	function validate(): Record<string, string> {
		const found: Record<string, string> = {};
		if (!title.trim()) found.title = 'Indica o título do artigo.';
		if (!description.trim()) found.description = 'Adiciona uma breve descrição do artigo.';
		if (kind === 'offer') {
			if (type === 'VENDA' && !(price > 0)) found.price = 'Indica um preço válido em euros.';
			const imagesError =
				images.length === 0 ? 'Adiciona entre 1 e 3 fotografias.' : validateImages(images);
			if (imagesError) found.images = imagesError;
		}
		return found;
	}

	let errors = $derived(submitted ? validate() : {});

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		formError = '';
		submitted = true;
		if (Object.keys(errors).length > 0) {
			await tick();
			form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
			return;
		}

		createMutationState.mutate({
			kind,
			type,
			category,
			title,
			description,
			price: kind === 'offer' && type === 'VENDA' ? price : null,
			condition: kind === 'offer' ? condition : undefined,
			images: kind === 'offer' ? images : []
		});
	}
</script>

<svelte:head>
	<title>Publicar artigo · Marketplace · UNIPVC Hub</title>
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
		<h1 class="text-3xl font-bold tracking-tight text-text">Publicar no marketplace</h1>
		<p class="text-sm text-text-muted">Partilha uma oferta ou faz um pedido à comunidade.</p>
	</header>

	<form
		class="space-y-5 rounded-2xl border border-gray-2 bg-surface p-6"
		onsubmit={handleSubmit}
	>
		<div class="grid gap-4 sm:grid-cols-2">
			<div class="space-y-2">
				<span class="block text-xs font-medium text-text-muted">Publicação</span>
				<div class="grid grid-cols-2 gap-2">
					<button
						type="button"
						onclick={() => (kind = 'offer')}
						class="cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-bold transition {kind === 'offer'
							? 'border-yellow bg-yellow/15 text-yellow'
							: 'border-gray-2 bg-bg text-text-muted hover:text-text'}"
					>
						Ofereço
					</button>
					<button
						type="button"
						onclick={() => (kind = 'request')}
						class="cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-bold transition {kind === 'request'
							? 'border-info bg-info/15 text-info'
							: 'border-gray-2 bg-bg text-text-muted hover:text-text'}"
					>
						Procuro
					</button>
				</div>
			</div>

			<div class="space-y-2">
				<span class="block text-xs font-medium text-text-muted">Modalidade</span>
				<div class="grid grid-cols-3 gap-2">
					{#each LISTING_TYPES as option}
						<button
							type="button"
							onclick={() => (type = option)}
							class="cursor-pointer rounded-xl border px-2 py-2.5 text-xs font-bold transition {type === option
								? listingTypeBadgeClass(option)
								: 'border-gray-2 bg-bg text-text-muted hover:text-text'}"
						>
							{listingTypeLabel(option, kind)}
						</button>
					{/each}
				</div>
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
					maxlength="120"
					bind:value={title}
					aria-invalid={Boolean(errors.title)}
					placeholder="Ex.: Calculadora científica Casio"
					class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none aria-invalid:border-danger"
				/>
				<FieldError message={errors.title} />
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

		{#if kind === 'offer'}
			<div class="grid gap-4 sm:grid-cols-2">
				<div class="space-y-1.5">
					<label for="item-condition" class="block text-xs font-medium text-text-muted">
						Estado do bem *
					</label>
					<div class="relative">
						<select
							id="item-condition"
							bind:value={condition}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each ITEM_CONDITIONS as cond}
								<option value={cond.value}>{cond.label}</option>
							{/each}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
						/>
					</div>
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
							aria-invalid={Boolean(errors.price)}
							placeholder="Ex.: 15,00"
							class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none aria-invalid:border-danger"
						/>
						<FieldError message={errors.price} />
					</div>
				{/if}
			</div>

			<div class="space-y-2">
				<div class="flex items-center justify-between">
					<span class="text-xs font-medium text-text-muted">
						Fotografias ({images.length}/3) *
					</span>
					<span class="text-[11px] text-text-muted">JPEG, PNG ou WebP · máx. 10 MB</span>
				</div>

				{#if images.length < 3}
					<label
						class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-2 bg-bg px-4 py-4 text-xs font-medium text-text-muted transition hover:border-yellow hover:text-text"
					>
						<ImagePlus class="h-4 w-4 text-yellow" />
						<span>Adicionar fotografias</span>
						<input
							type="file"
							accept="image/jpeg,image/png,image/webp"
							multiple
							onchange={handleFileSelect}
							aria-invalid={Boolean(errors.images)}
							class="sr-only"
						/>
					</label>
				{/if}

				{#if images.length > 0}
					<ul class="space-y-2">
						{#each images as file, idx}
							<li
								class="flex items-center justify-between gap-2 rounded-xl border border-gray-2 bg-bg px-3.5 py-2 text-xs text-text"
							>
								<span class="truncate">{file.name}</span>
								<button
									type="button"
									onclick={() => removeImage(idx)}
									aria-label={`Remover ${file.name}`}
									class="cursor-pointer text-text-muted hover:text-danger"
								>
									<X class="h-4 w-4" />
								</button>
							</li>
						{/each}
					</ul>
				{/if}
				<FieldError message={errors.images} />
			</div>
		{/if}

		<div class="space-y-1.5">
			<label for="item-description" class="block text-xs font-medium text-text-muted">
				Descrição *
			</label>
			<textarea
				id="item-description"
				rows="4"
				maxlength="5000"
				bind:value={description}
				aria-invalid={Boolean(errors.description)}
				placeholder="Descreve o estado, detalhes relevantes e disponibilidade no campus."
				class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none aria-invalid:border-danger"
			></textarea>
			<FieldError message={errors.description} />
		</div>

		<FieldError message={formError} />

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
