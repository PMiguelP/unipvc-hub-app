<script lang="ts">
	import { page } from '$app/state';
	import { Button, EmptyState } from '$lib/components/ui';

	let notFound = $derived(page.status === 404);
	let title = $derived(notFound ? 'Página não encontrada' : 'Algo correu mal');
</script>

<svelte:head>
	<title>{title} · UniPVC Hub</title>
</svelte:head>

<EmptyState
	{title}
	description={notFound
		? 'O endereço pode estar errado ou a página já não existe.'
		: 'Não foi possível abrir esta página. Tenta novamente daqui a pouco.'}
>
	{#snippet actions()}
		<Button href="/">Voltar ao Início</Button>
	{/snippet}
</EmptyState>
