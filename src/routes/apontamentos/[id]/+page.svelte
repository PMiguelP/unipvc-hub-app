<script lang="ts">
	import { page } from '$app/state';
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import {
		ArrowLeft,
		Calendar,
		CheckCircle2,
		Download,
		FileText,
		GraduationCap,
		Paperclip,
		Upload
	} from 'lucide-svelte';
	import { queryKeys } from '$lib/query/client';
	import {
		addNoteFile,
		fetchNoteById,
		formatFileSize,
		noteTypeBadgeClass
	} from '$lib/services/notes';
	import type { NoteFile } from '$lib/types/domain';

	const queryClient = useQueryClient();
	let noteId = $derived(page.params.id ?? '');

	const noteQuery = createQuery(() => ({
		queryKey: queryKeys.notes.detail(noteId),
		queryFn: () => fetchNoteById(noteId),
		enabled: Boolean(noteId)
	}));

	let fileName = $state('');
	let fileFormat = $state('PDF');
	let fileSizeLabel = $state('');
	let fileUrl = $state('');
	let uploadError = $state('');
	let uploadSuccess = $state('');
	let downloadFeedback = $state('');

	const addFileMutation = createMutation(() => ({
		mutationFn: () =>
			addNoteFile(noteId, {
				name: fileName,
				format: fileFormat,
				sizeLabel: fileSizeLabel || '—',
				url: fileUrl
			}),
		onSuccess: async (updated) => {
			queryClient.setQueryData(queryKeys.notes.detail(noteId), updated);
			await queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
			fileName = '';
			fileFormat = 'PDF';
			fileSizeLabel = '';
			fileUrl = '';
			uploadSuccess = 'Ficheiro adicionado ao recurso.';
		},
		onError: (err: Error) => {
			uploadError = err.message || 'Não foi possível adicionar o ficheiro.';
		}
	}));

	function handleFileSelected(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		fileName = file.name;
		const ext = file.name.split('.').pop();
		fileFormat = ext ? ext.toUpperCase() : 'PDF';
		fileSizeLabel = formatFileSize(file.size);
		uploadError = '';
		uploadSuccess = '';
	}

	function handleAddFile(event: SubmitEvent) {
		event.preventDefault();
		uploadError = '';
		uploadSuccess = '';
		if (!fileName.trim()) {
			uploadError = 'Seleciona um ficheiro ou indica o nome do documento.';
			return;
		}
		addFileMutation.mutate();
	}

	function handleDownload(file: NoteFile) {
		if (file.url) {
			window.open(file.url, '_blank', 'noopener,noreferrer');
			return;
		}
		downloadFeedback = `Modo demonstração: "${file.name}" disponível assim que a API de ficheiros estiver ligada.`;
	}
</script>

<svelte:head>
	<title>{noteQuery.data?.subject ?? 'Detalhes do recurso'} · UniPVC Hub</title>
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
			DETALHES DO RECURSO
		</p>
	</div>

	{#if noteQuery.isPending}
		<div class="h-40 animate-pulse rounded-2xl bg-surface"></div>
		<div class="h-32 animate-pulse rounded-2xl bg-surface"></div>
	{:else if noteQuery.error}
		<div class="rounded-2xl border border-danger/30 bg-surface p-6 text-center">
			<p class="text-sm font-semibold text-text">Recurso não encontrado.</p>
			<a
				href="/apontamentos"
				class="mt-4 inline-flex items-center gap-2 rounded-xl bg-yellow px-4 py-2 text-xs font-semibold text-bg-deep"
			>
				Voltar aos apontamentos
			</a>
		</div>
	{:else if noteQuery.data}
		{@const note = noteQuery.data}

		<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-6">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<span
					class="rounded-full border px-3 py-0.5 text-[11px] font-bold tracking-wide {noteTypeBadgeClass(
						note.resourceType
					)}"
				>
					{note.resourceType}
				</span>
				<span class="text-xs text-text-muted">
					{note.files.length}
					{note.files.length === 1 ? 'ficheiro' : 'ficheiros'}
				</span>
			</div>

			<header class="space-y-1">
				<p class="text-xs font-semibold text-yellow">{note.subject}</p>
				<h1 class="text-2xl font-bold tracking-tight text-text sm:text-3xl">
					{note.title}
				</h1>
			</header>

			<div class="grid gap-3 border-t border-gray-1 pt-4 sm:grid-cols-2">
				<div class="flex items-center gap-2.5 text-xs text-text-muted">
					<GraduationCap class="h-4 w-4 shrink-0 text-yellow" />
					<span>{note.course}</span>
				</div>
				<div class="flex items-center gap-2.5 text-xs text-text-muted">
					<Calendar class="h-4 w-4 shrink-0 text-yellow" />
					<span>{note.year}</span>
				</div>
			</div>
		</section>

		<section class="space-y-3">
			<h2 class="text-[11px] font-bold tracking-[0.16em] text-text-muted uppercase">
				FICHEIROS DISPONÍVEIS
			</h2>

			{#if downloadFeedback}
				<p
					class="rounded-xl border border-yellow/30 bg-yellow/10 px-4 py-3 text-xs text-yellow"
					role="status"
				>
					{downloadFeedback}
				</p>
			{/if}

			{#if note.files.length > 0}
				<div class="space-y-2.5">
					{#each note.files as file}
						<div
							class="flex flex-col justify-between gap-3 rounded-2xl border border-gray-2 bg-surface p-4 sm:flex-row sm:items-center"
						>
							<div class="flex min-w-0 items-center gap-3">
								<div
									class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bg text-yellow"
								>
									<FileText class="h-5 w-5" />
								</div>
								<div class="min-w-0">
									<p class="truncate text-sm font-semibold text-text">{file.name}</p>
									<p class="mt-0.5 text-xs text-text-muted">
										{file.format} &nbsp;·&nbsp; {file.sizeLabel}
									</p>
								</div>
							</div>

							<button
								type="button"
								onclick={() => handleDownload(file)}
								class="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-gray-2 bg-bg px-3.5 py-2 text-xs font-semibold text-text transition hover:border-yellow hover:text-yellow"
							>
								<Download class="h-3.5 w-3.5" />
								<span>Transferir</span>
							</button>
						</div>
					{/each}
				</div>
			{:else}
				<div class="rounded-2xl border border-gray-2 bg-surface p-6 text-center">
					<p class="text-sm font-medium text-text">Ainda não existem ficheiros anexados.</p>
					<p class="mt-1 text-xs text-text-muted">
						Se tens apontamentos ou fichas para esta disciplina, partilha abaixo.
					</p>
				</div>
			{/if}
		</section>

		<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-6">
			<div>
				<h2 class="text-base font-semibold text-text">Contribuir com ficheiro</h2>
				<p class="mt-0.5 text-xs text-text-muted">
					Anexa um documento ou indica um link para ajudar outros estudantes.
				</p>
			</div>

			{#if uploadSuccess}
				<div
					class="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-xs font-medium text-success"
					role="status"
				>
					<CheckCircle2 class="h-4 w-4 shrink-0" />
					<span>{uploadSuccess}</span>
				</div>
			{/if}

			<form class="space-y-4" onsubmit={handleAddFile}>
				<div class="space-y-1.5">
					<label for="note-file-picker" class="block text-xs font-medium text-text-muted">
						Escolher ficheiro do dispositivo (opcional)
					</label>
					<label
						for="note-file-picker"
						class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-2 bg-bg px-4 py-3 text-xs font-medium text-text-muted transition hover:border-yellow hover:text-text"
					>
						<Paperclip class="h-4 w-4 text-yellow" />
						<span>{fileName ? `Selecionado: ${fileName}` : 'Selecionar PDF, DOCX, ZIP...'}</span>
						<input
							id="note-file-picker"
							type="file"
							onchange={handleFileSelected}
							class="sr-only"
						/>
					</label>
				</div>

				<div class="grid gap-3 sm:grid-cols-3">
					<div class="space-y-1.5 sm:col-span-2">
						<label for="note-file-name" class="block text-xs font-medium text-text-muted">
							Nome do ficheiro *
						</label>
						<input
							id="note-file-name"
							type="text"
							bind:value={fileName}
							placeholder="Ex.: Ficha_Subredes_Resolvida.pdf"
							class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-2.5 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
						/>
					</div>

					<div class="space-y-1.5">
						<label for="note-file-format" class="block text-xs font-medium text-text-muted">
							Formato
						</label>
						<input
							id="note-file-format"
							type="text"
							bind:value={fileFormat}
							placeholder="PDF"
							class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-2.5 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
						/>
					</div>
				</div>

				<div class="space-y-1.5">
					<label for="note-file-url" class="block text-xs font-medium text-text-muted">
						Link externo (opcional)
					</label>
					<input
						id="note-file-url"
						type="url"
						bind:value={fileUrl}
						placeholder="https://..."
						class="w-full rounded-xl border border-gray-2 bg-bg px-4 py-2.5 text-sm text-text placeholder:text-gray-3 focus:border-yellow focus:outline-none"
					/>
				</div>

				{#if uploadError}
					<p class="text-xs font-medium text-danger" role="alert">{uploadError}</p>
				{/if}

				<button
					type="submit"
					disabled={addFileMutation.isPending}
					class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-yellow px-4 py-3 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
				>
					<Upload class="h-4 w-4" />
					<span>{addFileMutation.isPending ? 'A adicionar...' : 'Adicionar ficheiro'}</span>
				</button>
			</form>
		</section>
	{/if}
</div>
