<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { useQueryClient } from '@tanstack/svelte-query';
	import AuthShell from '$lib/components/auth/AuthShell.svelte';
	import { queryKeys } from '$lib/query/client';
	import { handleKeycloakCallback } from '$lib/services/auth';

	const queryClient = useQueryClient();
	let errorMessage = $state('');

	onMount(async () => {
		try {
			const { profileCompleted } = await handleKeycloakCallback(page.url.searchParams);
			await queryClient.invalidateQueries({ queryKey: queryKeys.profile.me });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
			goto(profileCompleted ? '/' : '/onboarding');
		} catch (err) {
			errorMessage =
				err instanceof Error ? err.message : 'Não foi possível concluir o início de sessão.';
		}
	});
</script>

<svelte:head>
	<title>A autenticar · UNIPVC Hub</title>
</svelte:head>

<AuthShell>
	{#if errorMessage}
		<div class="space-y-4">
			<h2 class="text-xl font-bold text-text">Erro na autenticação</h2>
			<p class="text-sm text-danger" role="alert">{errorMessage}</p>
			<a
				href="/login"
				class="inline-flex w-full items-center justify-center rounded-xl bg-yellow px-4 py-3 text-sm font-semibold text-bg-deep transition hover:bg-amber"
			>
				Voltar ao login
			</a>
		</div>
	{:else}
		<div class="space-y-3 py-6 text-center">
			<div
				class="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-yellow border-t-transparent"
			></div>
			<h2 class="text-lg font-bold text-text">A validar sessão...</h2>
			<p class="text-xs text-text-muted">A ligar à tua conta institucional IPVC.</p>
		</div>
	{/if}
</AuthShell>
