<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMutation } from '@tanstack/svelte-query';
	import { Check } from 'lucide-svelte';
	import AuthShell from '$lib/components/auth/AuthShell.svelte';
	import { resetPassword } from '$lib/services/auth';

	let password = $state('');
	let confirmPassword = $state('');
	let logoutOtherDevices = $state(true);
	let formError = $state('');

	let passwordsMismatch = $derived(
		confirmPassword.length > 0 && password !== confirmPassword
	);

	const resetMutation = createMutation(() => ({
		mutationFn: resetPassword,
		onSuccess: () => {
			goto('/login');
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível atualizar a palavra-passe.';
		}
	}));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';

		if (password.length < 8) {
			formError = 'A nova palavra-passe deve ter pelo menos 8 caracteres.';
			return;
		}
		if (password !== confirmPassword) {
			formError = 'As palavras-passe não coincidem.';
			return;
		}

		resetMutation.mutate({ password, logoutOtherDevices });
	}
</script>

<svelte:head>
	<title>Atualizar palavra-passe · UniPVC Hub</title>
</svelte:head>

<AuthShell backHref="/login" backLabel="Voltar ao início de sessão">
	<div class="space-y-2">
		<h2 class="text-2xl font-bold tracking-tight text-text">Atualizar palavra-passe</h2>
		<p class="text-sm text-text-muted">Escolhe uma nova palavra-passe para a tua conta.</p>
	</div>

	<form class="mt-7 space-y-4" onsubmit={handleSubmit} novalidate>
		<div class="space-y-1.5">
			<label for="new-password" class="block text-xs font-medium text-text-muted">
				Nova palavra-passe
			</label>
			<input
				id="new-password"
				type="password"
				autocomplete="new-password"
				placeholder="Mínimo de 8 caracteres"
				bind:value={password}
				class="w-full rounded-xl border border-gray-2 bg-surface px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
			/>
		</div>

		<div class="space-y-1.5">
			<label for="confirm-new-password" class="block text-xs font-medium text-text-muted">
				Confirmar palavra-passe
			</label>
			<input
				id="confirm-new-password"
				type="password"
				autocomplete="new-password"
				placeholder="Repete a palavra-passe"
				bind:value={confirmPassword}
				class="w-full rounded-xl border border-gray-2 bg-surface px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
			/>
			{#if passwordsMismatch}
				<p class="text-xs font-medium text-danger">As palavras-passe não coincidem.</p>
			{/if}
		</div>

		<label class="flex cursor-pointer items-center gap-3 pt-1 select-none">
			<input type="checkbox" bind:checked={logoutOtherDevices} class="sr-only" />
			<span
				class="flex h-5 w-5 items-center justify-center rounded-md border transition {logoutOtherDevices
					? 'border-yellow bg-yellow text-bg-deep'
					: 'border-gray-2 bg-surface text-transparent'}"
			>
				<Check class="h-3.5 w-3.5 stroke-[3]" />
			</span>
			<span class="text-xs font-medium text-text">Sair dos outros dispositivos</span>
		</label>

		{#if formError}
			<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
		{/if}

		<button
			type="submit"
			disabled={resetMutation.isPending}
			class="mt-2 w-full cursor-pointer rounded-xl bg-yellow px-4 py-3.5 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
		>
			{resetMutation.isPending ? 'A confirmar...' : 'Confirmar'}
		</button>
	</form>
</AuthShell>
