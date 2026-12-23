<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowLeft, ChevronDown, Paperclip, X } from 'lucide-svelte';
	import { FieldError } from '$lib/components/ui';
	import { validateNoteFiles } from '$lib/files';
	import { queryKeys } from '$lib/query/client';
	import { academicYearLabel, fetchCourses, fetchSubjects } from '$lib/services/academic';
	import { getStoredUser } from '$lib/services/auth';
	import {
		createNote,
		formatFileSize,
		NOTE_RESOURCE_TYPES,
		noteTypeBadgeClass
	} from '$lib/services/notes';
	import { showToast } from '$lib/toast.svelte';
	import type { NoteResourceType } from '$lib/types/domain';

	const queryClient = useQueryClient();
	const user = getStoredUser();

	const initialRequestId = page.url.searchParams.get('requestId') ?? '';
	const initialCourseId = page.url.searchParams.get('courseId') ?? user?.academic.courseId ?? '';
	const initialSubjectId = page.url.searchParams.get('subjectId') ?? '';

	let resourceType = $state<NoteResourceType>('APONTAMENTOS');
	let courseId = $state(initialCourseId);
	let subjectId = $state(initialSubjectId);
	let title = $state('');
	let description = $state('');
	let attachedFiles = $state<File[]>([]);
	let formError = $state('');

	const coursesQuery = createQuery(() => ({
		queryKey: queryKeys.academic.courses(),
		queryFn: () => fetchCourses()
	}));

	const subjectsQuery = createQuery(() => ({
		queryKey: queryKeys.academic.subjects(courseId || undefined),
		queryFn: () => fetchSubjects(courseId || undefined)
	}));

	$effect(() => {
		const courses = coursesQuery.data ?? [];
		if (!courseId && courses.length > 0) {
			courseId = courses[0].id;
		}
	});

	$effect(() => {
		const subjects = subjectsQuery.data ?? [];
		if (subjects.length > 0 && !subjects.some((s) => s.id === subjectId)) {
			subjectId = subjects[0].id;
		}
	});

	const createNoteMutation = createMutation(() => ({
		mutationFn: createNote,
		onSuccess: async (created) => {
			await queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
			if (initialRequestId) {
				await queryClient.invalidateQueries({
					queryKey: queryKeys.notes.requestNotes(initialRequestId)
				});
			}
			showToast(created.kind === 'request' ? 'Pedido publicado.' : 'Apontamento publicado.');
			goto(`/apontamentos/${created.id}${created.kind === 'request' ? '?tipo=pedido' : ''}`);
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível publicar.';
		}
	}));

	function handleFilesSelected(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const list = input.files;
		if (!list || list.length === 0) return;
		attachedFiles = [...attachedFiles, ...Array.from(list)];
		input.value = '';
	}

	function removeFile(index: number) {
		attachedFiles = attachedFiles.filter((_, idx) => idx !== index);
	}

	let submitted = $state(false);

	function validate(): Record<string, string> {
		const found: Record<string, string> = {};
		if (!subjectId) found.subject = 'Seleciona a disciplina.';
		if (title.trim().length < 7) found.title = 'O título deve ter pelo menos 7 caracteres.';
		if (!description.trim()) found.description = 'Indica uma breve descrição.';
		if (resourceType === 'APONTAMENTOS') {
			const filesError =
				attachedFiles.length === 0
					? 'Anexa pelo menos um ficheiro (PDF, JPEG, PNG ou WebP).'
					: validateNoteFiles(attachedFiles);
			if (filesError) found.files = filesError;
		}
		return found;
	}

	let errors = $derived(submitted ? validate() : {});

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const form = event.currentTarget as HTMLFormElement;
		formError = '';
		submitted = true;
		if (Object.keys(errors).length > 0) {
			await tick();
			form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
			return;
		}

		createNoteMutation.mutate({
			resourceType,
			subjectId,
			title,
			description,
			requestId: resourceType === 'APONTAMENTOS' && initialRequestId ? initialRequestId : undefined,
			files: resourceType === 'PEDIDO' ? [] : attachedFiles
		});
	}
</script>

<svelte:head>
	<title>Partilhar ou pedir · Apontamentos · UNIPVC Hub</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex items-center gap-3">
		<a
			href="/apontamentos"
			aria-label="Voltar aos apontamentos"
			class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-2 bg-surface text-text transition hover:border-yellow"
		>
			<ArrowLeft class="h-4 w-4" />
		</a>
		<p class="text-[11px] font-bold tracking-[0.16em] text-yellow uppercase">
			APONTAMENTOS &nbsp;/&nbsp; PUBLICAR
		</p>
	</div>

	<header class="space-y-1">
		<h1 class="text-3xl font-bold tracking-tight text-text">
			{initialRequestId ? 'Responder ao pedido' : 'Partilhar ou pedir apontamentos'}
		</h1>
		<p class="text-sm text-text-muted">
			{initialRequestId
				? 'Partilha os teus apontamentos com quem fez o pedido.'
				: 'Publica apontamentos com ficheiros ou faz um pedido para uma disciplina.'}
		</p>
	</header>

	<form
		class="space-y-5 rounded-2xl border border-gray-2 bg-surface p-6"
		onsubmit={handleSubmit}
	>
		{#if !initialRequestId}
			<div class="space-y-2">
				<span class="block text-xs font-medium text-text-muted">O que queres fazer?</span>
				<div class="grid grid-cols-2 gap-2">
					{#each NOTE_RESOURCE_TYPES as option}
						<button
							type="button"
							onclick={() => (resourceType = option)}
							class="cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-bold transition {resourceType === option
								? noteTypeBadgeClass(option)
								: 'border-gray-2 bg-bg text-text-muted hover:text-text'}"
						>
							{option}
						</button>
					{/each}
				</div>
			</div>
		{/if}

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="space-y-1.5">
				<label for="note-course" class="block text-xs font-medium text-text-muted">
					Curso *
				</label>
				<div class="relative">
					<select
						id="note-course"
						bind:value={courseId}
						class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
					>
						{#each coursesQuery.data ?? [] as course}
							<option value={course.id}>{course.name}</option>
						{/each}
					</select>
					<ChevronDown
						class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
					/>
				</div>
			</div>

			<div class="space-y-1.5">
				<label for="note-subject" class="block text-xs font-medium text-text-muted">
					Disciplina *
				</label>
				<div class="relative">
					<select
						id="note-subject"
						bind:value={subjectId}
						aria-invalid={Boolean(errors.subject)}
						class="w-full appearance-none rounded-xl border border-gray-2 bg-bg px-4 py-3 pr-10 text-sm text-text focus:border-yellow focus:outline-none"
					>
						{#each subjectsQuery.data ?? [] as subject}
							<option value={subject.id}>
								{subject.name} ({academicYearLabel(subject.curricularYear)})
							</option>
						{/each}
					</select>
					<ChevronDown
						class="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
					/>
				</div>
				<FieldError message={errors.subject} />
			</div>
		</div>

		<div class="space-y-1.5">
			<label for="note-title" class="block text-xs font-medium text-text-muted">
				Título (7 a 100 caracteres) *
			</label>
			<input
				id="note-title"
				type="text"
				maxlength="100"
				bind:value={title}
				aria-invalid={Boolean(errors.title)}
				placeholder={resourceType === 'PEDIDO'
					? 'Ex.: Alguém tem o resumo do capítulo 4?'
					: 'Ex.: Resumo de normalização e SQL'}
				class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none aria-invalid:border-danger"
			/>
			<FieldError message={errors.title} />
		</div>

		<div class="space-y-1.5">
			<label for="note-description" class="block text-xs font-medium text-text-muted">
				Descrição *
			</label>
			<textarea
				id="note-description"
				rows="4"
				maxlength="1000"
				bind:value={description}
				aria-invalid={Boolean(errors.description)}
				placeholder="Descreve os temas abrangidos ou o que precisas."
				class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none aria-invalid:border-danger"
			></textarea>
			<FieldError message={errors.description} />
		</div>

		{#if resourceType !== 'PEDIDO'}
			<div class="space-y-2">
				<span class="block text-xs font-medium text-text-muted">
					Ficheiros (PDF, JPEG, PNG, WebP) *
				</span>
				<label
					for="new-note-files"
					class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-2 bg-bg px-4 py-4 text-xs font-medium text-text-muted transition hover:border-yellow hover:text-text"
				>
					<Paperclip class="h-4 w-4 text-yellow" />
					<span>Anexar PDF ou imagens</span>
					<input
						id="new-note-files"
						type="file"
						accept="application/pdf,image/jpeg,image/png,image/webp"
						multiple
						onchange={handleFilesSelected}
						aria-invalid={Boolean(errors.files)}
						class="sr-only"
					/>
				</label>

				{#if attachedFiles.length > 0}
					<ul class="space-y-1.5 pt-1">
						{#each attachedFiles as file, index}
							<li
								class="flex items-center justify-between gap-2 rounded-xl border border-gray-2 bg-bg px-3.5 py-2 text-xs"
							>
								<span class="truncate text-text">
									{file.name}
									<span class="text-text-muted">({formatFileSize(file.size)})</span>
								</span>
								<button
									type="button"
									onclick={() => removeFile(index)}
									aria-label={`Remover ${file.name}`}
									class="cursor-pointer text-text-muted transition hover:text-danger"
								>
									<X class="h-4 w-4" />
								</button>
							</li>
						{/each}
					</ul>
				{/if}
				<FieldError message={errors.files} />
			</div>
		{/if}

		<FieldError message={formError} />

		<div class="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-end">
			<a
				href="/apontamentos"
				class="inline-flex items-center justify-center rounded-xl border border-gray-2 bg-bg px-5 py-3 text-sm font-semibold text-text-muted transition hover:border-yellow hover:text-text"
			>
				Cancelar
			</a>
			<button
				type="submit"
				disabled={createNoteMutation.isPending}
				class="inline-flex cursor-pointer items-center justify-center rounded-xl bg-yellow px-6 py-3 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60"
			>
				{createNoteMutation.isPending ? 'A publicar...' : 'Publicar'}
			</button>
		</div>
	</form>
</div>
