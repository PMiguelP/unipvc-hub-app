<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { startSession } from '$lib/http/session';
	import { reconnectAllSockets } from '$lib/http/socket';
	import { createAppQueryClient } from '$lib/query/client';
	import AppShell from '$lib/components/layout/AppShell.svelte';

	let { children } = $props();
	const queryClient = createAppQueryClient();

	onMount(() => startSession(reconnectAllSockets));

	const authPrefixes = ['/login', '/onboarding', '/auth'];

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
