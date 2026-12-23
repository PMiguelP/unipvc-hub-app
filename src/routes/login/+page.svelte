<script lang="ts">
	import { page } from '$app/state';
	import { ShieldCheck } from 'lucide-svelte';
	import AuthShell from '$lib/components/auth/AuthShell.svelte';
	import { Button } from '$lib/components/ui';
	import { isKeycloakConfigured, startKeycloakLogin } from '$lib/services/auth';

	const keycloakEnabled = isKeycloakConfigured();
	const sessionExpired = page.url.searchParams.get('sessao') === 'expirada';
	let formError = $state('');
	let redirecting = $state(false);

	async function handleKeycloak(registration = false) {
		formError = '';
		redirecting = true;
		try {
			await startKeycloakLogin({ registration });
		} catch (err) {
			redirecting = false;
			formError = err instanceof Error ? err.message : 'Não foi possível iniciar sessão.';
		}
	}
</script>

<svelte:head>
	<title>Entrar · UniPVC Hub</title>
</svelte:head>

<AuthShell>
	<div class="space-y-2">
		<h2 class="text-2xl font-bold tracking-tight text-text">Bem-vindo ao campus</h2>
		<p class="text-sm text-text-muted">Entra com a tua conta institucional IPVC via Keycloak.</p>
	</div>

	<div class="mt-7 space-y-3">
		{#if !keycloakEnabled}
			<p class="rounded-xl border border-amber/30 bg-amber/10 px-4 py-3 text-xs text-amber">
				Configura <code>VITE_KEYCLOAK_ISSUER</code> e <code>VITE_KEYCLOAK_CLIENT_ID</code> no
				<code>.env</code> para ativar o login institucional.
			</p>
		{/if}

		{#if sessionExpired}
			<p class="rounded-xl border border-amber/30 bg-amber/10 px-4 py-3 text-xs text-amber" role="status">
				Inicia sessão para continuar.
			</p>
		{/if}

		{#if formError}
			<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
		{/if}

		<Button
			class="w-full"
			disabled={redirecting || !keycloakEnabled}
			onclick={() => handleKeycloak(false)}
		>
			<ShieldCheck class="h-4 w-4" />
			<span>{redirecting ? 'A redirecionar...' : 'Entrar com conta IPVC'}</span>
		</Button>

		<Button
			variant="secondary"
			class="w-full"
			disabled={redirecting || !keycloakEnabled}
			onclick={() => handleKeycloak(true)}
		>
			<span>Criar conta institucional</span>
		</Button>
	</div>

	<p class="mt-5 text-center text-xs text-text-muted">
		No primeiro acesso, vais completar o teu perfil académico.
	</p>
</AuthShell>
