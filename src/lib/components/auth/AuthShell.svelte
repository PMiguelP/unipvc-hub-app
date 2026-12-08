<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ArrowLeft, ChevronLeft } from 'lucide-svelte';

	interface Props {
		backHref?: string;
		backLabel?: string;
		children: Snippet;
	}

	let { backHref, backLabel = 'Voltar', children }: Props = $props();
</script>

<div class="min-h-dvh bg-bg-deep text-text lg:grid lg:grid-cols-2">
	<aside
		class="relative hidden flex-col justify-between overflow-hidden border-r border-gray-1 bg-bg px-12 pt-12 lg:flex"
	>
		<div class="z-10 max-w-md space-y-4">
			<p class="text-xs font-bold tracking-[0.16em] text-yellow uppercase">
				UNIPVC HUB &nbsp;/&nbsp; O TEU CAMPUS
			</p>
			<h1 class="text-4xl leading-tight font-bold tracking-tight text-text xl:text-5xl">
				O teu campus,<br />num só lugar.
			</h1>
			<p class="text-base text-text-muted">
				Tudo o que precisas para a vida académica.
			</p>
		</div>

		<div class="relative mt-6 flex flex-1 items-end justify-center">
			<img
				src="/images/auth-hero-phone.png"
				alt="Aplicação UniPVC Hub"
				class="max-h-[540px] w-auto object-contain select-none"
			/>
		</div>
	</aside>

	<main class="flex min-h-dvh flex-col justify-center px-6 py-10 sm:px-10 lg:px-14">
		<div class="mx-auto w-full max-w-[390px]">
			{#if backHref}
				<a
					href={backHref}
					class="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-text-muted transition hover:text-text"
				>
					<ChevronLeft class="h-4 w-4 lg:hidden" />
					<ArrowLeft class="hidden h-4 w-4 lg:inline" />
					<span>{backLabel}</span>
				</a>
			{/if}

			<div class="mb-8 flex items-center gap-3">
				<img
					src="/images/logo-unipvc-hub.png"
					alt="UNIPVC Hub"
					class="h-10 w-10 rounded-xl object-contain"
				/>
				<div>
					<p class="text-xs font-bold tracking-[0.14em] text-text uppercase">UNIPVC HUB</p>
					<p class="text-xs text-text-muted lg:hidden">O teu campus, num só lugar.</p>
				</div>
			</div>

			{@render children()}
		</div>
	</main>
</div>
