<script lang="ts">
	import { createMutation } from '@tanstack/svelte-query';
	import AuthShell from '$lib/components/auth/AuthShell.svelte';
	import { requestPasswordRecovery } from '$lib/services/auth';

	let identifier = $state('');
	let formError = $state('');
	let sent = $state(false);

	const recoveryMutation = createMutation(() => ({
		mutationFn: requestPasswordRecovery,
		onSuccess: () => {
			sent = true;
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível enviar a ligação.';
		}
	}));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';

		if (!identifier.trim()) {
			formError = 'Indica o teu e-mail institucional ou utilizador.';
			return;
		}

		recoveryMutation.mutate({ identifier: identifier.trim() });
	}
</script>

<svelte:head>
	<title>Recuperar palavra-passe · UniPVC Hub</title>
</svelte:head>

<AuthShell backHref="/login" backLabel="Voltar ao início de sessão">
	<div class="space-y-2">
		<h2 class="text-2xl font-bold tracking-tight text-text">Esqueceste-te da palavra-passe?</h2>
		<p class="text-sm text-text-muted">Indica o teu e-mail institucional ou utilizador.</p>
	</div>

	<form class="mt-7 space-y-4" onsubmit={handleSubmit} novalidate>
		<div class="space-y-1.5">
			<label for="recovery-id" class="block text-xs font-medium text-text-muted">
				E-mail ou utilizador
			</label>
			<input
				id="recovery-id"
				type="text"
				autocomplete="username"
				placeholder="nome@unipvc.pt ou utilizador"
				bind:value={identifier}
				class="w-full rounded-xl border border-gray-2 bg-surface px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
			/>
		</div>

		{#if formError}
			<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
		{/if}

		{#if sent}
			<div class="rounded-xl border border-success/30 bg-success/10 p-3.5 text-xs text-success">
				Ligação enviada. Verifica a tua caixa de correio ou
				<a href="/atualizar-password" class="font-semibold underline">atualiza agora a palavra-passe</a>.
			</div>
		{/if}

		<button
			type="submit"
			disabled={recoveryMutation.isPending}
			class="mt-2 w-full cursor-pointer rounded-xl bg-yellow px-4 py-3.5 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
		>
			{recoveryMutation.isPending ? 'A enviar...' : 'Enviar ligação'}
		</button>
	</form>

	<p class="mt-5 text-xs leading-relaxed text-text-muted">
		Se encontrarmos uma conta com esses dados, enviamos-te um e-mail com uma ligação para
		recuperares a palavra-passe.
	</p>
</AuthShell>
