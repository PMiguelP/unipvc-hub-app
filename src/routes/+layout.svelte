<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { createAppQueryClient } from '$lib/query/client';
	import AppShell from '$lib/components/layout/AppShell.svelte';

	let { children } = $props();
	const queryClient = createAppQueryClient();

	const authPrefixes = [
		'/login',
		'/registo',
		'/recuperar-password',
		'/atualizar-password',
		'/onboarding',
		'/auth'
	];

	let isAuthRoute = $derived(
		authPrefixes.some(
			(prefix) => page.url.pathname === prefix || page.url.pathname.startsWith(`${prefix}/`)
		)
	);
</script>

<QueryClientProvider client={queryClient}>
	{#if isAuthRoute}
		{@render children()}
	{:else}
		<AppShell>
			{@render children()}
		</AppShell>
	{/if}
</QueryClientProvider>
