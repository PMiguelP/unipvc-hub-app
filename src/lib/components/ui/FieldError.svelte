<script lang="ts">
	let { message }: { message?: string } = $props();
</script>

{#if message}
	<p class="text-xs font-medium text-danger" role="alert">{message}</p>
{/if}
