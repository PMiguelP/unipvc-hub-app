<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowLeft, ChevronDown } from 'lucide-svelte';
	import { HttpError } from '$lib/http/client';
	import { queryKeys } from '$lib/query/client';
	import {
		ACADEMIC_YEAR_OPTIONS,
		academicYearLabel,
		fetchCourses,
		fetchSchools,
		parseAcademicYear
	} from '$lib/services/academic';
	import { getStoredUser } from '$lib/services/auth';
	import { createProfile } from '$lib/services/profile';

	const queryClient = useQueryClient();
	const stored = getStoredUser();

	let schoolId = $state(stored?.academic.schoolId ?? '');
	let courseId = $state(stored?.academic.courseId ?? '');
	let academicYear = $state<number>(
		parseAcademicYear(stored?.academic.academicYear ?? stored?.academic.year)
	);
	let isErasmus = $state(stored?.academic.isErasmus ?? false);
	let formError = $state('');

	const schoolsQuery = createQuery(() => ({
		queryKey: queryKeys.academic.schools,
		queryFn: fetchSchools
	}));

	const coursesQuery = createQuery(() => ({
		queryKey: queryKeys.academic.courses(schoolId),
		queryFn: () => fetchCourses(schoolId || undefined),
		enabled: Boolean(schoolId)
	}));

	$effect(() => {
		const schools = schoolsQuery.data;
		if (schools && schools.length > 0 && !schoolId) {
			schoolId = schools[0].id;
		}
	});

	$effect(() => {
		const courses = coursesQuery.data;
		if (!courses) return;
		if (courses.length === 0) {
			courseId = '';
		} else if (!courses.some((c) => c.id === courseId)) {
			courseId = courses[0].id;
		}
	});

	const saveMutation = createMutation(() => ({
		mutationFn: createProfile,
		onSuccess: (user) => {
			queryClient.setQueryData(queryKeys.auth.session, user);
			queryClient.setQueryData(queryKeys.profile.me, user);
			goto('/');
		},
		onError: (err: Error) => {
			if (err instanceof HttpError && err.status === 409) {
				goto('/perfil');
				return;
			}
			formError = err.message || 'Não foi possível guardar os dados académicos.';
		}
	}));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';

		if (!courseId) {
			formError = 'Seleciona um curso para continuar.';
			return;
		}

		const selectedSchool = schoolsQuery.data?.find((s) => s.id === schoolId);
		const selectedCourse = coursesQuery.data?.find((c) => c.id === courseId);

		saveMutation.mutate({
			schoolId,
			courseId,
			academicYear,
			isErasmus,
			institution: selectedSchool?.name,
			course: selectedCourse?.name
		});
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
						Polo / Escola
					</label>
					<div class="relative">
						<select
							id="onb-institution"
							bind:value={schoolId}
							disabled={schoolsQuery.isPending}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-3.5 pr-10 text-sm text-text focus:border-yellow focus:outline-none disabled:opacity-60"
						>
							{#if schoolsQuery.isPending}
								<option value="">A carregar polos...</option>
							{:else if schoolsQuery.data && schoolsQuery.data.length > 0}
								{#each schoolsQuery.data as school}
									<option value={school.id}>{school.name}</option>
								{/each}
							{:else}
								<option value="">Sem polos disponíveis</option>
							{/if}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
						/>
					</div>
				</div>

				<div class="space-y-1.5">
					<label for="onb-course" class="block text-xs font-medium text-text-muted">
						Curso
					</label>
					<div class="relative">
						<select
							id="onb-course"
							bind:value={courseId}
							disabled={coursesQuery.isPending || !schoolId}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-3.5 pr-10 text-sm text-text focus:border-yellow focus:outline-none disabled:opacity-60"
						>
							{#if coursesQuery.isPending}
								<option value="">A carregar cursos...</option>
							{:else if coursesQuery.data && coursesQuery.data.length > 0}
								{#each coursesQuery.data as item}
									<option value={item.id}>{item.name} ({item.degree})</option>
								{/each}
							{:else}
								<option value="">Sem cursos neste polo</option>
							{/if}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
						/>
					</div>
				</div>

				<div class="space-y-1.5">
					<label for="onb-year" class="block text-xs font-medium text-text-muted">
						Ano curricular
					</label>
					<div class="relative">
						<select
							id="onb-year"
							bind:value={academicYear}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-3.5 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each ACADEMIC_YEAR_OPTIONS as yearNum}
								<option value={yearNum}>{academicYearLabel(yearNum)}</option>
							{/each}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
						/>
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

				{#if schoolsQuery.error || coursesQuery.error}
					<p class="text-xs font-medium text-danger" role="alert">
						{(schoolsQuery.error ?? coursesQuery.error)?.message ||
							'Não foi possível carregar os dados académicos.'}
					</p>
				{/if}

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
					disabled={saveMutation.isPending || !courseId}
					class="w-full cursor-pointer rounded-xl bg-yellow px-4 py-3.5 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
				>
					{saveMutation.isPending ? 'A guardar...' : 'Continuar'}
				</button>
			</div>
		</form>
	</div>
</div>
