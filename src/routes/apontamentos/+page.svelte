<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import {
		ArrowRight,
		BookOpen,
		ChevronDown,
		FileText,
		GraduationCap,
		Plus,
		Search
	} from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import { fetchCourses, fetchSubjects } from '$lib/services/academic';
	import { fetchNotes, NOTE_RESOURCE_TYPES, noteTypeBadgeClass } from '$lib/services/notes';
	import type { NoteResourceType } from '$lib/types/domain';

	let search = $state('');
	let selectedCourseId = $state('');
	let selectedSubjectId = $state('');
	let selectedType = $state<NoteResourceType | ''>('');

	const coursesQuery = createQuery(() => ({
		queryKey: queryKeys.academic.courses(),
		queryFn: () => fetchCourses()
	}));

	const subjectsQuery = createQuery(() => ({
		queryKey: queryKeys.academic.subjects(selectedCourseId || undefined),
		queryFn: () => fetchSubjects(selectedCourseId || undefined)
	}));

	const notesQuery = createQuery(() => ({
		queryKey: queryKeys.notes.list({
			search,
			courseId: selectedCourseId,
			subjectId: selectedSubjectId,
			resourceType: selectedType
		}),
		queryFn: () =>
			fetchNotes({
				search,
				courseId: selectedCourseId || undefined,
				subjectId: selectedSubjectId || undefined,
				resourceType: selectedType
			})
	}));

	let hasActiveFilters = $derived(
		Boolean(search.trim() || selectedCourseId || selectedSubjectId || selectedType)
	);

	function handleCourseChange() {
		selectedSubjectId = '';
	}

	function clearFilters() {
		search = '';
		selectedCourseId = '';
		selectedSubjectId = '';
		selectedType = '';
	}
</script>

<svelte:head>
	<title>Apontamentos · UniPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
		<div class="space-y-1.5">
			<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
				APONTAMENTOS &nbsp;/&nbsp; ESTUDO
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-text">Partilha e encontra recursos.</h1>
			<p class="text-sm text-text-muted">Apontamentos e pedidos de estudo do teu curso.</p>
		</div>

		<a
			href="/apontamentos/novo"
			class="inline-flex items-center justify-center gap-2 rounded-xl bg-yellow px-4 py-2.5 text-xs font-semibold text-bg-deep transition hover:bg-amber"
		>
			<Plus class="h-4 w-4" />
			<span>Novo recurso</span>
		</a>
	</header>

	<div class="relative">
		<Search
			class="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-text-muted"
		/>
		<input
			type="search"
			bind:value={search}
			placeholder="Pesquisar disciplina, título ou ficheiro..."
			aria-label="Pesquisar apontamentos"
			class="w-full rounded-xl border border-gray-2 bg-surface py-3 pr-4 pl-11 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
		/>
	</div>

	<div class="space-y-3">
		<div class="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo de recurso">
			<button
				type="button"
				onclick={() => (selectedType = '')}
				class="cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition {selectedType === ''
					? 'border-yellow bg-yellow text-bg-deep'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Todos
			</button>
			{#each NOTE_RESOURCE_TYPES as type}
				<button
					type="button"
					onclick={() => (selectedType = selectedType === type ? '' : type)}
					class="cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition {selectedType === type
						? noteTypeBadgeClass(type)
						: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
				>
					{type}
				</button>
			{/each}
		</div>

		<div class="grid gap-3 sm:grid-cols-2">
			<div class="relative">
				<select
					bind:value={selectedCourseId}
					onchange={handleCourseChange}
					aria-label="Filtrar por curso"
					class="w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-2.5 pr-10 text-xs font-medium text-text focus:border-yellow focus:outline-none"
				>
					<option value="">Todos os cursos</option>
					{#each coursesQuery.data ?? [] as course}
						<option value={course.id}>{course.name}</option>
					{/each}
				</select>
				<ChevronDown
					class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
				/>
			</div>

			<div class="relative">
				<select
					bind:value={selectedSubjectId}
					aria-label="Filtrar por disciplina"
					class="w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-2.5 pr-10 text-xs font-medium text-text focus:border-yellow focus:outline-none"
				>
					<option value="">Todas as disciplinas</option>
					{#each subjectsQuery.data ?? [] as subject}
						<option value={subject.id}>{subject.name}</option>
					{/each}
				</select>
				<ChevronDown
					class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
				/>
			</div>
		</div>
	</div>

	<section class="space-y-3">
		<div class="flex items-center justify-between">
			<h2 class="text-base font-semibold text-text">Recursos disponíveis</h2>
			<div class="flex items-center gap-3">
				{#if hasActiveFilters}
					<button
						type="button"
						onclick={clearFilters}
						class="cursor-pointer text-xs font-semibold text-yellow hover:underline"
					>
						Limpar filtros
					</button>
				{/if}
				<span class="text-xs text-text-muted">
					{notesQuery.data?.length ?? 0}
					{(notesQuery.data?.length ?? 0) === 1 ? 'recurso' : 'recursos'}
				</span>
			</div>
		</div>

		{#if notesQuery.isPending}
			<div class="space-y-3">
				<div class="h-32 animate-pulse rounded-2xl bg-surface"></div>
				<div class="h-32 animate-pulse rounded-2xl bg-surface"></div>
				<div class="h-32 animate-pulse rounded-2xl bg-surface"></div>
			</div>
		{:else if notesQuery.error}
			<div class="rounded-2xl border border-danger/30 bg-surface p-6 text-center">
				<p class="text-sm font-medium text-text">Não foi possível carregar os apontamentos.</p>
				<button
					type="button"
					onclick={() => notesQuery.refetch()}
					class="mt-3 cursor-pointer rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep"
				>
					Tentar novamente
				</button>
			</div>
		{:else if notesQuery.data && notesQuery.data.length > 0}
			<div class="grid gap-3 md:grid-cols-2">
				{#each notesQuery.data as note}
					<a
						href={`/apontamentos/${note.id}${note.kind === 'request' ? '?tipo=pedido' : ''}`}
						class="group flex flex-col justify-between gap-4 rounded-2xl border border-gray-2 bg-surface p-5 transition hover:border-yellow"
					>
						<div class="space-y-2.5">
							<div class="flex items-center justify-between gap-2">
								<span
									class="rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide {noteTypeBadgeClass(
										note.resourceType
									)}"
								>
									{note.resourceType}
								</span>
								{#if note.year}
									<span class="text-[11px] font-medium text-text-muted">
										{note.year}
									</span>
								{/if}
							</div>

							<div>
								<p class="text-xs font-semibold text-yellow">{note.subject}</p>
								<h3
									class="mt-0.5 text-base font-semibold text-text transition group-hover:text-yellow"
								>
									{note.title}
								</h3>
								{#if note.description}
									<p class="mt-1 line-clamp-2 text-xs text-text-muted">{note.description}</p>
								{/if}
							</div>
						</div>

						<div class="space-y-2.5 border-t border-gray-1 pt-3">
							<div class="flex items-center gap-1.5 text-xs text-text-muted">
								<GraduationCap class="h-3.5 w-3.5 shrink-0 text-yellow" />
								<span class="truncate">{note.course}</span>
							</div>

							<div class="flex items-center justify-between text-xs">
								<span class="inline-flex items-center gap-1.5 font-medium text-text-muted">
									{#if note.kind === 'note'}
										<FileText class="h-3.5 w-3.5 text-yellow" />
										{note.files.length}
										{note.files.length === 1 ? 'ficheiro' : 'ficheiros'}
									{:else}
										<BookOpen class="h-3.5 w-3.5 text-amber" />
										Pedido em aberto
									{/if}
								</span>
								<span
									class="inline-flex items-center gap-1 font-semibold text-text-muted transition group-hover:text-yellow"
								>
									Abrir
									<ArrowRight class="h-3.5 w-3.5" />
								</span>
							</div>
						</div>
					</a>
				{/each}
			</div>
		{:else}
			<div class="rounded-2xl border border-gray-2 bg-surface p-8 text-center">
				<p class="text-sm font-medium text-text">Nenhum recurso encontrado.</p>
				<p class="mt-1 text-xs text-text-muted">
					Ajusta os filtros ou cria um pedido de apontamentos.
				</p>
				<div class="mt-4 flex flex-wrap justify-center gap-2">
					{#if hasActiveFilters}
						<button
							type="button"
							onclick={clearFilters}
							class="cursor-pointer rounded-xl border border-gray-2 bg-bg px-4 py-2 text-xs font-semibold text-text transition hover:border-yellow"
						>
							Limpar filtros
						</button>
					{/if}
					<a
						href="/apontamentos/novo"
						class="inline-flex items-center gap-1.5 rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep transition hover:bg-amber"
					>
						<Plus class="h-3.5 w-3.5" />
						Novo recurso
					</a>
				</div>
			</div>
		{/if}
	</section>
</div>
