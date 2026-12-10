<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { ArrowLeft, ChevronDown, Paperclip, X } from 'lucide-svelte';
	import { ACADEMIC_YEARS, COURSES } from '$lib/data/academic';
	import { queryKeys } from '$lib/query/client';
	import { getStoredUser } from '$lib/services/auth';
	import {
		createNote,
		formatFileSize,
		NOTE_RESOURCE_TYPES,
		noteTypeBadgeClass
	} from '$lib/services/notes';
	import type { NoteFile, NoteResourceType } from '$lib/types/domain';

	const queryClient = useQueryClient();
	const user = getStoredUser();

	let resourceType = $state<NoteResourceType>('APONTAMENTOS');
	let subject = $state('');
	let title = $state('');
	let course = $state(user?.academic.course ?? COURSES[0]);
	let year = $state(user?.academic.year ?? ACADEMIC_YEARS[0]);
	let attachedFiles = $state<Omit<NoteFile, 'id'>[]>([]);
	let formError = $state('');

	const createNoteMutation = createMutation(() => ({
		mutationFn: createNote,
		onSuccess: async (created) => {
			await queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
			goto(`/apontamentos/${created.id}`);
		},
		onError: (err: Error) => {
			formError = err.message || 'Não foi possível publicar o recurso.';
		}
	}));

	function handleFilesSelected(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const list = input.files;
		if (!list || list.length === 0) return;

		const added: Omit<NoteFile, 'id'>[] = Array.from(list).map((file) => {
			const ext = file.name.split('.').pop();
			return {
				name: file.name,
				format: ext ? ext.toUpperCase() : 'PDF',
				sizeLabel: formatFileSize(file.size)
			};
		});

		attachedFiles = [...attachedFiles, ...added];
		input.value = '';
	}

	function removeFile(index: number) {
		attachedFiles = attachedFiles.filter((_, idx) => idx !== index);
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';

		if (!subject.trim()) {
			formError = 'Indica o nome da disciplina.';
			return;
		}
		if (!title.trim()) {
			formError = 'Indica o título do recurso ou pedido.';
			return;
		}

		createNoteMutation.mutate({
			resourceType,
			subject,
			title,
			course,
			year,
			files: resourceType === 'SOLICITAÇÃO' ? [] : attachedFiles
		});
	}
</script>

<svelte:head>
	<title>Novo recurso · Apontamentos · UniPVC Hub</title>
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
			APONTAMENTOS &nbsp;/&nbsp; NOVO RECURSO
		</p>
	</div>

	<header class="space-y-1">
		<h1 class="text-3xl font-bold tracking-tight text-text">Partilhar ou pedir recurso</h1>
		<p class="text-sm text-text-muted">
			Adiciona apontamentos, resumos, fichas ou cria uma solicitação para o teu curso.
		</p>
	</header>

	<form
		class="space-y-5 rounded-2xl border border-gray-2 bg-surface p-6"
		onsubmit={handleSubmit}
	>
		<div class="space-y-2">
			<span class="block text-xs font-medium text-text-muted">Tipo de recurso</span>
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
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

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="space-y-1.5">
				<label for="note-subject" class="block text-xs font-medium text-text-muted">
					Disciplina *
				</label>
				<input
					id="note-subject"
					type="text"
					bind:value={subject}
					placeholder="Ex.: Bases de Dados"
					class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
				/>
			</div>

			<div class="space-y-1.5">
				<label for="note-title" class="block text-xs font-medium text-text-muted">
					Título *
				</label>
				<input
					id="note-title"
					type="text"
					bind:value={title}
					placeholder={resourceType === 'SOLICITAÇÃO'
						? 'Ex.: Alguém tem o resumo do capítulo 4?'
						: 'Ex.: Resumo de normalização e SQL'}
					class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-3 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
				/>
			</div>
		</div>

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="space-y-1.5">
				<label for="note-course" class="block text-xs font-medium text-text-muted">
					Curso
				</label>
				<div class="relative">
					<select
						id="note-course"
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
				<label for="note-year" class="block text-xs font-medium text-text-muted">
					Ano curricular
				</label>
				<div class="relative">
					<select
						id="note-year"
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

		{#if resourceType !== 'SOLICITAÇÃO'}
			<div class="space-y-2">
				<span class="block text-xs font-medium text-text-muted">Ficheiros (opcional)</span>
				<label
					for="new-note-files"
					class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-2 bg-bg px-4 py-4 text-xs font-medium text-text-muted transition hover:border-yellow hover:text-text"
				>
					<Paperclip class="h-4 w-4 text-yellow" />
					<span>Anexar PDF, DOCX, PPTX ou ZIP</span>
					<input
						id="new-note-files"
						type="file"
						multiple
						onchange={handleFilesSelected}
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
									<span class="text-text-muted">({file.format} · {file.sizeLabel})</span>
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
			</div>
		{/if}

		{#if formError}
			<p class="text-xs font-medium text-danger" role="alert">{formError}</p>
		{/if}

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
				{createNoteMutation.isPending ? 'A publicar...' : 'Publicar recurso'}
			</button>
		</div>
	</form>
</div>
