<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { Eye, EyeOff, ShieldCheck } from 'lucide-svelte';
	import AuthShell from '$lib/components/auth/AuthShell.svelte';
	import { isKeycloakConfigured, login, startKeycloakLogin } from '$lib/services/auth';
	import { queryKeys } from '$lib/query/client';

	const queryClient = useQueryClient();
	const keycloakEnabled = isKeycloakConfigured();

	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let formError = $state('');
	let redirectingKeycloak = $state(false);

	async function handleKeycloakLogin() {
		formError = '';
		redirectingKeycloak = true;
		try {
			await startKeycloakLogin();
		} catch (err) {
			redirectingKeycloak = false;
			formError = err instanceof Error ? err.message : 'Não foi possível iniciar sessão.';
		}
	}

	const loginMutation = createMutation(() => ({
		mutationFn: login,
		onSuccess: (data) => {
			queryClient.setQueryData(queryKeys.auth.session, data.user);
			queryClient.setQueryData(queryKeys.profile.me, data.user);
			goto(data.user.profileCompleted ? '/' : '/onboarding');
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível iniciar sessão.';
		}
	}));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';

		if (!email.trim() || !password) {
			formError = 'Preenche o e-mail institucional e a palavra-passe.';
			return;
		}

		loginMutation.mutate({ email: email.trim(), password });
	}
</script>

<svelte:head>
	<title>Entrar · UniPVC Hub</title>
</svelte:head>

<AuthShell>
	<div class="space-y-2">
		<h2 class="text-2xl font-bold tracking-tight text-text">Bem-vindo ao campus</h2>
		<p class="text-sm text-text-muted">Entra com as tuas credenciais institucionais.</p>
	</div>

	{#if keycloakEnabled}
		<div class="mt-7 space-y-4">
			{#if formError}
				<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
			{/if}

			<button
				type="button"
				onclick={handleKeycloakLogin}
				disabled={redirectingKeycloak}
				class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-yellow px-4 py-3.5 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
			>
				<ShieldCheck class="h-4 w-4" />
				<span>{redirectingKeycloak ? 'A redirecionar...' : 'Entrar com conta IPVC (Keycloak)'}</span>
			</button>

			<button
				type="button"
				onclick={() => startKeycloakLogin({ registration: true })}
				disabled={redirectingKeycloak}
				class="inline-flex w-full cursor-pointer items-center justify-center rounded-xl border border-gray-2 bg-surface px-4 py-3 text-sm font-semibold text-text transition hover:border-yellow disabled:opacity-60"
			>
				Criar conta institucional
			</button>
		</div>
	{:else}
		<form class="mt-7 space-y-4" onsubmit={handleSubmit} novalidate>
		<div class="space-y-1.5">
			<label for="login-email" class="block text-xs font-medium text-text-muted">
				E-mail institucional
			</label>
			<input
				id="login-email"
				type="email"
				autocomplete="email"
				placeholder="nome@unipvc.pt"
				bind:value={email}
				class="w-full rounded-xl border border-gray-2 bg-surface px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
			/>
		</div>

		<div class="space-y-1.5">
			<div class="flex items-center justify-between">
				<label for="login-password" class="block text-xs font-medium text-text-muted">
					Palavra-passe
				</label>
				<a
					href="/recuperar-password"
					class="text-xs font-medium text-yellow transition hover:text-amber"
				>
					Esqueceste-te?
				</a>
			</div>
			<div class="relative">
				<input
					id="login-password"
					type={showPassword ? 'text' : 'password'}
					autocomplete="current-password"
					placeholder="••••••••••••"
					bind:value={password}
					class="w-full rounded-xl border border-gray-2 bg-surface px-4 py-3 pr-11 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
				/>
				<button
					type="button"
					onclick={() => (showPassword = !showPassword)}
					aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
					class="absolute top-1/2 right-3 -translate-y-1/2 text-text-muted transition hover:text-text"
				>
					{#if showPassword}
						<EyeOff class="h-4 w-4" />
					{:else}
						<Eye class="h-4 w-4" />
					{/if}
				</button>
			</div>
		</div>

		{#if formError}
			<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
		{/if}

		<button
			type="submit"
			disabled={loginMutation.isPending}
			class="mt-2 w-full cursor-pointer rounded-xl bg-yellow px-4 py-3.5 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
		>
			{loginMutation.isPending ? 'A entrar...' : 'Entrar'}
		</button>
	</form>
	{/if}

	<p class="mt-4 text-center text-xs text-text-muted">
		No primeiro acesso, completa o teu perfil.
	</p>

	<p class="mt-6 text-center text-sm text-text-muted">
		Ainda não tens conta?
		<a href="/registo" class="font-semibold text-yellow transition hover:text-amber">
			Criar conta
		</a>
	</p>
</AuthShell>
