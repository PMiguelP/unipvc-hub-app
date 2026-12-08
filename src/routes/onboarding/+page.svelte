<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowLeft, ChevronDown } from 'lucide-svelte';
	import { ACADEMIC_YEARS, COURSES, INSTITUTIONS } from '$lib/data/academic';
	import { completeAcademicProfile, getStoredUser } from '$lib/services/auth';
	import { queryKeys } from '$lib/query/client';

	const queryClient = useQueryClient();
	const stored = getStoredUser();

	let institution = $state(stored?.academic.institution ?? INSTITUTIONS[0]);
	let course = $state(stored?.academic.course ?? COURSES[0]);
	let year = $state(stored?.academic.year ?? ACADEMIC_YEARS[1]);
	let isErasmus = $state(stored?.academic.isErasmus ?? false);
	let formError = $state('');

	const saveMutation = createMutation(() => ({
		mutationFn: completeAcademicProfile,
		onSuccess: (user) => {
			queryClient.setQueryData(queryKeys.auth.session, user);
			queryClient.setQueryData(queryKeys.profile.me, user);
			goto('/');
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível guardar os dados académicos.';
		}
	}));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';
		saveMutation.mutate({ institution, course, year, isErasmus });
	}
</script>

<svelte:head>
	<title>Dados académicos · UniPVC Hub</title>
</svelte:head>

<div class="min-h-dvh bg-bg-deep px-6 py-8 text-text">
	<div class="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-[420px] flex-col">
		<a
			href="/login"
			class="mb-6 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-2 bg-surface text-text transition hover:border-yellow"
			aria-label="Voltar"
		>
			<ArrowLeft class="h-4 w-4" />
		</a>

		<div class="space-y-2">
			<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
				REGISTO &nbsp;/&nbsp; DADOS ACADÉMICOS
			</p>
			<h1 class="text-2xl font-bold tracking-tight">Completa o teu perfil</h1>
			<p class="text-sm text-text-muted">Ajuda-nos a adaptar a tua experiência.</p>
			<div class="pt-2">
				<div class="h-0.5 w-full bg-yellow/80"></div>
			</div>
		</div>

		<form class="mt-6 flex flex-1 flex-col justify-between gap-6" onsubmit={handleSubmit}>
			<div class="space-y-5">
				<div class="space-y-1.5">
					<label for="onb-institution" class="block text-xs font-medium text-text-muted">
						Instituição
					</label>
					<div class="relative">
						<select
							id="onb-institution"
							bind:value={institution}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-3.5 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each INSTITUTIONS as item}
								<option value={item}>{item}</option>
							{/each}
						</select>
						<ChevronDown class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
					</div>
				</div>

				<div class="space-y-1.5">
					<label for="onb-course" class="block text-xs font-medium text-text-muted">
						Curso
					</label>
					<div class="relative">
						<select
							id="onb-course"
							bind:value={course}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-3.5 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each COURSES as item}
								<option value={item}>{item}</option>
							{/each}
						</select>
						<ChevronDown class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
					</div>
				</div>

				<div class="space-y-1.5">
					<label for="onb-year" class="block text-xs font-medium text-text-muted">
						Ano curricular
					</label>
					<div class="relative">
						<select
							id="onb-year"
							bind:value={year}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-3.5 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each ACADEMIC_YEARS as item}
								<option value={item}>{item}</option>
							{/each}
						</select>
						<ChevronDown class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
					</div>
				</div>

				<div class="space-y-2">
					<span class="block text-xs font-medium text-text-muted">Estudante Erasmus?</span>
					<div class="grid grid-cols-2 gap-3">
						<button
							type="button"
							onclick={() => (isErasmus = false)}
							class="cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold transition {!isErasmus
								? 'border-yellow bg-yellow text-bg-deep'
								: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
						>
							Não
						</button>
						<button
							type="button"
							onclick={() => (isErasmus = true)}
							class="cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold transition {isErasmus
								? 'border-yellow bg-yellow text-bg-deep'
								: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
						>
							Sim
						</button>
					</div>
				</div>

				{#if formError}
					<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
				{/if}
			</div>

			<div class="space-y-3 pt-4">
				<p class="text-center text-xs text-text-muted">
					Podes alterar estes dados no teu perfil.
				</p>
				<button
					type="submit"
					disabled={saveMutation.isPending}
					class="w-full cursor-pointer rounded-xl bg-yellow px-4 py-3.5 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
				>
					{saveMutation.isPending ? 'A guardar...' : 'Continuar'}
				</button>
			</div>
		</form>
	</div>
</div>
