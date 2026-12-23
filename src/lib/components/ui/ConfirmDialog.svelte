<script lang="ts">
	import Button from './Button.svelte';

	interface Props {
		title: string;
		description: string;
		confirmLabel: string;
		onconfirm: () => void;
		oncancel: () => void;
	}

	let { title, description, confirmLabel, onconfirm, oncancel }: Props = $props();

	let dialog: HTMLDialogElement;
	$effect(() => dialog.showModal());
</script>

<dialog
	bind:this={dialog}
	onclose={oncancel}
	aria-labelledby="confirm-title"
	aria-describedby="confirm-description"
	class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-gray-2 bg-surface p-6 text-text backdrop:bg-black/70"
>
	<h2 id="confirm-title" class="text-base font-semibold">{title}</h2>
	<p id="confirm-description" class="mt-1.5 text-sm text-text-muted">{description}</p>
	<div class="mt-5 grid grid-cols-2 gap-2">
		<Button variant="secondary" onclick={() => dialog.close()}>Cancelar</Button>
		<Button
			onclick={() => {
				onconfirm();
				dialog.close();
			}}
		>
			{confirmLabel}
		</Button>
	</div>
</dialog>
