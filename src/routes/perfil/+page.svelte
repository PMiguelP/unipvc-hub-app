<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import {
		Building2,
		CheckCircle2,
		ChevronDown,
		Globe,
		GraduationCap,
		KeyRound,
		LogOut
	} from 'lucide-svelte';
	import { ACADEMIC_YEARS, COURSES, INSTITUTIONS } from '$lib/data/academic';
	import { queryKeys } from '$lib/query/client';
	import { logout } from '$lib/services/auth';
	import { fetchProfile, updateProfile } from '$lib/services/profile';

	const queryClient = useQueryClient();

	const profileQuery = createQuery(() => ({
		queryKey: queryKeys.profile.me,
		queryFn: fetchProfile
	}));

	let name = $state('');
	let email = $state('');
	let institution = $state<string>(INSTITUTIONS[0]);
	let course = $state<string>(COURSES[0]);
	let year = $state<string>(ACADEMIC_YEARS[0]);
	let isErasmus = $state(false);
	let initialized = $state(false);
	let formError = $state('');
	let saveSuccess = $state('');

	$effect(() => {
		const user = profileQuery.data;
		if (user && !initialized) {
			name = user.name;
			email = user.email;
			institution = user.academic.institution;
			course = user.academic.course;
			year = user.academic.year;
			isErasmus = user.academic.isErasmus;
			initialized = true;
		}
	});

	const saveMutation = createMutation(() => ({
		mutationFn: updateProfile,
		onSuccess: (updated) => {
			queryClient.setQueryData(queryKeys.profile.me, updated);
			queryClient.setQueryData(queryKeys.auth.session, updated);
			saveSuccess = 'Perfil atualizado com sucesso.';
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível guardar as alterações.';
		}
	}));

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';
		saveSuccess = '';

		if (!name.trim()) {
			formError = 'Indica o teu nome.';
			return;
		}
		if (!email.trim() || !email.includes('@')) {
			formError = 'Indica um endereço de email válido.';
			return;
		}

		saveMutation.mutate({
			name,
			email,
			academic: {
				institution,
				course,
				year,
				isErasmus
			}
		});
	}

	function handleLogout() {
		logout();
		queryClient.removeQueries({ queryKey: queryKeys.profile.me });
		queryClient.removeQueries({ queryKey: queryKeys.auth.session });
		goto('/login');
	}
</script>

<svelte:head>
	<title>Perfil · UniPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<header class="space-y-1.5">
		<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
			PERFIL &nbsp;/&nbsp; CONTA
		</p>
		<h1 class="text-3xl font-bold tracking-tight text-text">O teu perfil.</h1>
		<p class="text-sm text-text-muted">Gere os teus dados pessoais e académicos.</p>
	</header>

	{#if profileQuery.isPending}
		<div class="h-32 animate-pulse rounded-2xl bg-surface"></div>
		<div class="h-80 animate-pulse rounded-2xl bg-surface"></div>
	{:else if profileQuery.error}
		<div class="rounded-2xl border border-danger/30 bg-surface p-6 text-center">
			<p class="text-sm font-medium text-text">Não foi possível carregar o perfil.</p>
			<button
				type="button"
				onclick={() => profileQuery.refetch()}
				class="mt-3 cursor-pointer rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep"
			>
				Tentar novamente
			</button>
		</div>
	{:else if profileQuery.data}
		{@const user = profileQuery.data}

		<section class="rounded-2xl border border-gray-2 bg-surface p-6">
			<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div class="flex items-center gap-4">
					<div
						class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-yellow text-xl font-extrabold text-bg-deep"
					>
						{user.initials}
					</div>
					<div class="min-w-0">
						<h2 class="truncate text-xl font-bold text-text">{user.name}</h2>
						<p class="truncate text-xs text-text-muted">{user.email}</p>
						<div class="mt-2 flex flex-wrap gap-1.5">
							<span
								class="rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide {user.profileCompleted
									? 'border-success/30 bg-success/15 text-success'
									: 'border-amber/30 bg-amber/15 text-amber'}"
							>
								{user.profileCompleted ? 'PERFIL COMPLETO' : 'POR COMPLETAR'}
							</span>
							{#if user.academic.isErasmus}
								<span
									class="inline-flex items-center gap-1 rounded-full border border-info/30 bg-info/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-info"
								>
									<Globe class="h-3 w-3" />
									ERASMUS
								</span>
							{/if}
						</div>
					</div>
				</div>

				<div class="space-y-1.5 border-t border-gray-1 pt-3 text-xs text-text-muted sm:border-t-0 sm:pt-0 sm:text-right">
					<p class="inline-flex items-center gap-1.5 sm:justify-end">
						<GraduationCap class="h-3.5 w-3.5 text-yellow" />
						<span>{user.academic.course} · {user.academic.year}</span>
					</p>
					<p class="flex items-center gap-1.5 sm:justify-end">
						<Building2 class="h-3.5 w-3.5 shrink-0 text-yellow" />
						<span class="truncate">{user.academic.institution}</span>
					</p>
				</div>
			</div>
		</section>

		<form
			class="space-y-5 rounded-2xl border border-gray-2 bg-surface p-6"
			onsubmit={handleSubmit}
		>
			<div>
				<h2 class="text-base font-semibold text-text">Dados pessoais e académicos</h2>
				<p class="mt-0.5 text-xs text-text-muted">
					Estes dados personalizam a tua experiência no campus.
				</p>
			</div>

			{#if saveSuccess}
				<div
					class="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-xs font-medium text-success"
					role="status"
				>
					<CheckCircle2 class="h-4 w-4 shrink-0" />
					<span>{saveSuccess}</span>
				</div>
			{/if}

			<div class="grid gap-4 sm:grid-cols-2">
				<div class="space-y-1.5">
					<label for="profile-name" class="block text-xs font-medium text-text-muted">
						Nome completo
					</label>
					<input
						id="profile-name"
						type="text"
						bind:value={name}
						class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
					/>
				</div>

				<div class="space-y-1.5">
					<label for="profile-email" class="block text-xs font-medium text-text-muted">
						Email institucional
					</label>
					<input
						id="profile-email"
						type="email"
						bind:value={email}
						class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
					/>
				</div>
			</div>

			<div class="space-y-1.5">
				<label for="profile-institution" class="block text-xs font-medium text-text-muted">
					Instituição
				</label>
				<div class="relative">
					<select
						id="profile-institution"
						bind:value={institution}
						class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
					>
						{#each INSTITUTIONS as item}
							<option value={item}>{item}</option>
						{/each}
					</select>
					<ChevronDown
						class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
					/>
				</div>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div class="space-y-1.5">
					<label for="profile-course" class="block text-xs font-medium text-text-muted">
						Curso
					</label>
					<div class="relative">
						<select
							id="profile-course"
							bind:value={course}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each COURSES as item}
								<option value={item}>{item}</option>
							{/each}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
						/>
					</div>
				</div>

				<div class="space-y-1.5">
					<label for="profile-year" class="block text-xs font-medium text-text-muted">
						Ano curricular
					</label>
					<div class="relative">
						<select
							id="profile-year"
							bind:value={year}
							class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
						>
							{#each ACADEMIC_YEARS as item}
								<option value={item}>{item}</option>
							{/each}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
						/>
					</div>
				</div>
			</div>

			<div class="space-y-2">
				<span class="block text-xs font-medium text-text-muted">Estudante Erasmus?</span>
				<div class="grid grid-cols-2 gap-3 sm:max-w-xs">
					<button
						type="button"
						onclick={() => (isErasmus = false)}
						class="cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-semibold transition {!isErasmus
							? 'border-yellow bg-yellow text-bg-deep'
							: 'border-gray-2 bg-bg text-text-muted hover:text-text'}"
					>
						Não
					</button>
					<button
						type="button"
						onclick={() => (isErasmus = true)}
						class="cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-semibold transition {isErasmus
							? 'border-yellow bg-yellow text-bg-deep'
							: 'border-gray-2 bg-bg text-text-muted hover:text-text'}"
					>
						Sim
					</button>
				</div>
			</div>

			{#if formError}
				<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
			{/if}

			<div class="flex justify-end pt-2">
				<button
					type="submit"
					disabled={saveMutation.isPending}
					class="w-full cursor-pointer rounded-xl bg-yellow px-6 py-3 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
				>
					{saveMutation.isPending ? 'A guardar...' : 'Guardar alterações'}
				</button>
			</div>
		</form>

		<section class="space-y-3 rounded-2xl border border-gray-2 bg-surface p-6">
			<h2 class="text-[11px] font-bold tracking-[0.16em] text-text-muted uppercase">
				SEGURANÇA E SESSÃO
			</h2>
			<div class="flex flex-col gap-3 sm:flex-row">
				<a
					href="/atualizar-password"
					class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm font-semibold text-text transition hover:border-yellow"
				>
					<KeyRound class="h-4 w-4 text-yellow" />
					<span>Alterar palavra-passe</span>
				</a>
				<button
					type="button"
					onclick={handleLogout}
					class="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger transition hover:bg-danger/20"
				>
					<LogOut class="h-4 w-4" />
					<span>Terminar sessão</span>
				</button>
			</div>
		</section>
	{/if}
</div>
