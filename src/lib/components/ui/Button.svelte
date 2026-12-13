<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
	type Size = 'sm' | 'md' | 'icon';

	interface Props {
		variant?: Variant;
		size?: Size;
		href?: string;
		type?: HTMLButtonAttributes['type'];
		disabled?: boolean;
		class?: string;
		onclick?: (event: MouseEvent) => void;
		'aria-label'?: string;
		children: Snippet;
	}

	let {
		variant = 'primary',
		size = 'md',
		href,
		type = 'button',
		disabled = false,
		class: className = '',
		onclick,
		'aria-label': ariaLabel,
		children
	}: Props = $props();

	const base =
		'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow disabled:pointer-events-none disabled:opacity-50';

	const variants: Record<Variant, string> = {
		primary: 'bg-yellow text-bg-deep hover:bg-amber shadow-xs',
		secondary: 'border border-gray-2 bg-surface text-text hover:border-yellow/70 hover:bg-surface-hover',
		ghost: 'text-text-muted hover:bg-surface hover:text-text',
		danger: 'border border-danger/35 bg-danger/10 text-danger hover:bg-danger/20',
		success: 'border border-success/35 bg-success/10 text-success hover:bg-success/20'
	};

	const sizes: Record<Size, string> = {
		sm: 'min-h-9 px-3.5 py-2 text-xs',
		md: 'min-h-11 px-4 py-2.5 text-sm',
		icon: 'h-10 w-10 shrink-0 p-0'
	};

	let classes = $derived(`${base} ${variants[variant]} ${sizes[size]} ${className}`);
</script>

{#if href}
	<a {href} aria-label={ariaLabel} class={classes}>
		{@render children()}
	</a>
{:else}
	<button {type} {disabled} {onclick} aria-label={ariaLabel} class={classes}>
		{@render children()}
	</button>
{/if}
