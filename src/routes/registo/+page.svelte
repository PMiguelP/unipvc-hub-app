<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMutation, useQueryClient } from '@tanstack/svelte-query';
	import AuthShell from '$lib/components/auth/AuthShell.svelte';
	import { register } from '$lib/services/auth';
	import { queryKeys } from '$lib/query/client';

	const queryClient = useQueryClient();

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let formError = $state('');

	let passwordsMismatch = $derived(
		confirmPassword.length > 0 && password !== confirmPassword
	);

	const registerMutation = createMutation(() => ({
		mutationFn: register,
		onSuccess: (data) => {
			queryClient.setQueryData(queryKeys.auth.session, data.user);
			queryClient.setQueryData(queryKeys.profile.me, data.user);
			goto('/onboarding');
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível criar a conta.';
		}
	}));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';

		if (!name.trim() || !email.trim()) {
			formError = 'Preenche o nome completo e o e-mail institucional.';
			return;
		}
		if (password.length < 8) {
			formError = 'A palavra-passe deve ter pelo menos 8 caracteres.';
			return;
		}
		if (password !== confirmPassword) {
			formError = 'As palavras-passe não coincidem.';
			return;
		}

		registerMutation.mutate({
			name: name.trim(),
			email: email.trim(),
			password
		});
	}
</script>

<svelte:head>
	<title>Criar conta · UniPVC Hub</title>
</svelte:head>

<AuthShell backHref="/login" backLabel="Voltar">
	<div class="space-y-2">
		<h2 class="text-2xl font-bold tracking-tight text-text">Criar conta</h2>
		<p class="text-sm text-text-muted">Começa com o teu e-mail institucional.</p>
	</div>

	<form class="mt-7 space-y-4" onsubmit={handleSubmit} novalidate>
		<div class="space-y-1.5">
			<label for="reg-name" class="block text-xs font-medium text-text-muted">
				Nome completo
			</label>
			<input
				id="reg-name"
				type="text"
				autocomplete="name"
				placeholder="O teu nome"
				bind:value={name}
				class="w-full rounded-xl border border-gray-2 bg-surface px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
			/>
		</div>

		<div class="space-y-1.5">
			<label for="reg-email" class="block text-xs font-medium text-text-muted">
				E-mail institucional
			</label>
			<input
				id="reg-email"
				type="email"
				autocomplete="email"
				placeholder="nome@unipvc.pt"
				bind:value={email}
				class="w-full rounded-xl border border-gray-2 bg-surface px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
			/>
		</div>

		<div class="space-y-1.5">
			<label for="reg-password" class="block text-xs font-medium text-text-muted">
				Palavra-passe
			</label>
			<input
				id="reg-password"
				type="password"
				autocomplete="new-password"
				placeholder="Mínimo de 8 caracteres"
				bind:value={password}
				class="w-full rounded-xl border border-gray-2 bg-surface px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
			/>
		</div>

		<div class="space-y-1.5">
			<label for="reg-confirm" class="block text-xs font-medium text-text-muted">
				Confirmar palavra-passe
			</label>
			<input
				id="reg-confirm"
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

		{#if formError}
			<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
		{/if}

		<button
			type="submit"
			disabled={registerMutation.isPending}
			class="mt-2 w-full cursor-pointer rounded-xl bg-yellow px-4 py-3.5 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
		>
			{registerMutation.isPending ? 'A criar conta...' : 'Continuar'}
		</button>
	</form>

	<p class="mt-6 text-center text-sm text-text-muted">
		Já tens conta?
		<a href="/login" class="font-semibold text-yellow transition hover:text-amber">Entrar</a>
	</p>
</AuthShell>
