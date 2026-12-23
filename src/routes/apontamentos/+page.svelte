<script lang="ts">
	import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
	import {
		ArrowRight,
		BookOpen,
		ChevronDown,
		FileText,
		GraduationCap,
		Plus
	} from 'lucide-svelte';
	import { Button, EmptyState, PageHeader, SearchInput } from '$lib/components/ui';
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
		queryKey: queryKeys.academic.subjects(selectedCourseId),
		queryFn: () => fetchSubjects(selectedCourseId),
		enabled: Boolean(selectedCourseId)
	}));

	const notesQuery = createInfiniteQuery(() => ({
		queryKey: queryKeys.notes.list({
			search,
			courseId: selectedCourseId,
			subjectId: selectedSubjectId,
			resourceType: selectedType
		}),
		initialPageParam: 1,
		queryFn: ({ pageParam }) =>
			fetchNotes({
				page: pageParam,
				limit: 20,
				search,
				courseId: selectedCourseId || undefined,
				subjectId: selectedSubjectId || undefined,
				resourceType: selectedType
			}),
		getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined)
	}));

	let notes = $derived(notesQuery.data?.pages.flatMap((p) => p.data) ?? []);
	let totalNotes = $derived(notesQuery.data?.pages[0]?.meta.total ?? notes.length);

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
	<title>Apontamentos · UNIPVC Hub</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="APONTAMENTOS / ESTUDO"
		title="Partilha e encontra apontamentos."
		subtitle="Materiais de estudo dos cursos do IPVC."
	>
		{#snippet actions()}
			<Button href="/apontamentos/novo" size="sm">
				<Plus class="h-4 w-4" />
				<span>Partilhar ou pedir</span>
			</Button>
		{/snippet}
	</PageHeader>

	<SearchInput
		bind:value={search}
		placeholder="Pesquisar disciplina, título ou ficheiro..."
		ariaLabel="Pesquisar apontamentos"
	/>

	<div class="space-y-2.5">
		<div
			class="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
			role="group"
			aria-label="Filtrar por tipo"
		>
			<button
				type="button"
				onclick={() => (selectedType = '')}
				class="min-h-9 shrink-0 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition active:scale-95 {selectedType === ''
					? 'border-yellow bg-yellow text-bg-deep'
					: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
			>
				Todos
			</button>
			{#each NOTE_RESOURCE_TYPES as type}
				<button
					type="button"
					onclick={() => (selectedType = selectedType === type ? '' : type)}
					class="min-h-9 shrink-0 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition active:scale-95 {selectedType === type
						? noteTypeBadgeClass(type)
						: 'border-gray-2 bg-surface text-text-muted hover:text-text'}"
				>
					{type}
				</button>
			{/each}
		</div>

		<div class="grid gap-2.5 sm:grid-cols-2">
			<div class="relative">
				<select
					bind:value={selectedCourseId}
					onchange={handleCourseChange}
					aria-label="Filtrar por curso"
					class="min-h-11 w-full appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-2.5 pr-10 text-xs font-medium text-text focus:border-yellow focus:outline-none"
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
					disabled={!selectedCourseId}
					class="min-h-11 w-full disabled:opacity-60 appearance-none rounded-xl border border-gray-2 bg-surface px-4 py-2.5 pr-10 text-xs font-medium text-text focus:border-yellow focus:outline-none"
				>
					<option value="">
						{selectedCourseId ? 'Todas as disciplinas' : 'Escolhe primeiro o curso'}
					</option>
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
			<h2 class="text-base font-semibold text-text">Apontamentos e pedidos</h2>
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
				<span class="text-xs text-text-muted tabular-nums">
					{totalNotes}
					{totalNotes === 1 ? 'resultado' : 'resultados'}
				</span>
			</div>
		</div>

		{#if notesQuery.isPending}
			<div class="grid gap-3 md:grid-cols-2">
				<div class="h-36 animate-pulse rounded-2xl bg-surface"></div>
				<div class="h-36 animate-pulse rounded-2xl bg-surface"></div>
			</div>
		{:else if notesQuery.error}
			<EmptyState title="Não foi possível carregar os apontamentos." tone="danger">
				{#snippet actions()}
					<Button size="sm" onclick={() => notesQuery.refetch()}>Tentar novamente</Button>
				{/snippet}
			</EmptyState>
		{:else if notes.length > 0}
			<div class="grid gap-3 md:grid-cols-2">
				{#each notes as note}
					<a
						href={`/apontamentos/${note.id}${note.kind === 'request' ? '?tipo=pedido' : ''}`}
						class="group flex flex-col justify-between gap-4 rounded-2xl border border-gray-2 bg-surface p-4 transition active:scale-[0.99] hover:border-yellow sm:p-5"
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

			{#if notesQuery.hasNextPage}
				<div class="flex justify-center pt-2">
					<Button
						variant="secondary"
						size="sm"
						disabled={notesQuery.isFetchingNextPage}
						onclick={() => notesQuery.fetchNextPage()}
					>
						{notesQuery.isFetchingNextPage ? 'A carregar...' : 'Carregar mais'}
					</Button>
				</div>
			{/if}
		{:else}
			<EmptyState
				title="Nenhum apontamento encontrado."
				description="Ajusta os filtros ou cria um pedido de apontamentos."
			>
				{#snippet icon()}
					<BookOpen class="h-5 w-5" />
				{/snippet}
				{#snippet actions()}
					{#if hasActiveFilters}
						<Button variant="secondary" size="sm" onclick={clearFilters}>Limpar filtros</Button>
					{/if}
					<Button href="/apontamentos/novo" size="sm">
						<Plus class="h-3.5 w-3.5" />
						<span>Partilhar ou pedir</span>
					</Button>
				{/snippet}
			</EmptyState>
		{/if}
	</section>
</div>
