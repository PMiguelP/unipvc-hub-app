<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
	import {
		ArrowLeft,
		ArrowRight,
		Calendar,
		CheckCircle2,
		Download,
		Eye,
		FileText,
		GraduationCap,
		Paperclip,
		Plus,
		Trash2,
		Upload,
		X
	} from 'lucide-svelte';
	import { ConfirmDialog } from '$lib/components/ui';
	import { validateNoteFiles } from '$lib/files';
	import { queryKeys } from '$lib/query/client';
	import {
		addNoteAttachments,
		deleteNoteResource,
		downloadNoteZip,
		fetchNoteById,
		fetchRequestAssociatedNotes,
		formatFileSize,
		isOwnNoteRequest,
		noteTypeBadgeClass,
		previewNoteAttachment,
		removeNoteAttachment
	} from '$lib/services/notes';
	import { fetchProfile } from '$lib/services/profile';
	import { showToast } from '$lib/toast.svelte';
	import type { NoteFile } from '$lib/types/domain';

	const queryClient = useQueryClient();
	let noteId = $derived(page.params.id ?? '');
	let kindHint = $derived<'request' | undefined>(
		page.url.searchParams.get('tipo') === 'pedido' ? 'request' : undefined
	);

	const noteQuery = createQuery(() => ({
		queryKey: queryKeys.notes.detail(noteId, kindHint),
		queryFn: () => fetchNoteById(noteId, kindHint),
		enabled: Boolean(noteId)
	}));

	const profileQuery = createQuery(() => ({
		queryKey: queryKeys.profile.me,
		queryFn: fetchProfile
	}));

	const requestNotesQuery = createQuery(() => ({
		queryKey: queryKeys.notes.requestNotes(noteId),
		queryFn: () => fetchRequestAssociatedNotes(noteId),
		enabled: Boolean(noteId && noteQuery.data?.kind === 'request')
	}));

	const requestOwnerQuery = createQuery(() => ({
		queryKey: queryKeys.notes.requestOwner(noteId),
		queryFn: () => isOwnNoteRequest(noteId),
		enabled: noteQuery.data?.kind === 'request'
	}));

	let isOwner = $derived(
		noteQuery.data?.kind === 'request'
			? requestOwnerQuery.data === true
			: Boolean(noteQuery.data?.authorId && noteQuery.data.authorId === profileQuery.data?.id)
	);

	let selectedFiles = $state<File[]>([]);
	let uploadError = $state('');
	let uploadSuccess = $state('');
	let actionError = $state('');
	let downloadingZip = $state(false);
	let confirmingDelete = $state(false);
	let fileToRemove = $state<NoteFile | null>(null);

	const addFilesMutation = createMutation(() => ({
		mutationFn: (files: File[]) => addNoteAttachments(noteId, files),
		onSuccess: async (updated) => {
			queryClient.setQueryData(queryKeys.notes.detail(noteId, kindHint), updated);
			await queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
			selectedFiles = [];
			uploadSuccess = 'Anexos adicionados com sucesso.';
		},
		onError: (err: Error) => {
			uploadError = err.message || 'Não foi possível adicionar os ficheiros.';
		}
	}));

	const removeAttachmentMutation = createMutation(() => ({
		mutationFn: (attachmentId: string) => removeNoteAttachment(noteId, attachmentId),
		onSuccess: async (updated) => {
			queryClient.setQueryData(queryKeys.notes.detail(noteId, kindHint), updated);
			await queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
		},
		onError: (err: Error) => {
			actionError = err.message || 'Não foi possível remover o anexo.';
		}
	}));

	const deleteMutation = createMutation(() => ({
		mutationFn: () => deleteNoteResource(noteId, noteQuery.data?.kind ?? 'note'),
		onSuccess: async () => {
			showToast(noteQuery.data?.kind === 'request' ? 'Pedido desativado.' : 'Apontamento eliminado.');
			await goto('/apontamentos');
			await queryClient.invalidateQueries({ queryKey: queryKeys.notes.all });
			await queryClient.invalidateQueries({ queryKey: queryKeys.overview });
		},
		onError: (err: Error) => {
			actionError = err.message || 'Não foi possível eliminar.';
		}
	}));

	function handleFileSelected(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const list = Array.from(input.files ?? []);
		if (list.length === 0) return;
		selectedFiles = [...selectedFiles, ...list];
		input.value = '';
		uploadError = '';
		uploadSuccess = '';
	}

	function handleAddFiles(event: SubmitEvent) {
		event.preventDefault();
		uploadError = '';
		uploadSuccess = '';
		if (selectedFiles.length === 0) {
			uploadError = 'Seleciona pelo menos um ficheiro.';
			return;
		}
		uploadError = validateNoteFiles(selectedFiles, noteQuery.data?.files);
		if (uploadError) return;
		addFilesMutation.mutate(selectedFiles);
	}

	async function handlePreview(file: NoteFile) {
		actionError = '';
		try {
			await previewNoteAttachment(noteId, file.id);
		} catch (err) {
			actionError = err instanceof Error ? err.message : 'Não foi possível abrir a pré-visualização.';
		}
	}

	async function handleDownloadZip(attachmentIds?: string[]) {
		actionError = '';
		downloadingZip = true;
		try {
			await downloadNoteZip(noteId, attachmentIds);
		} catch (err) {
			actionError = err instanceof Error ? err.message : 'Não foi possível descarregar o ZIP.';
		} finally {
			downloadingZip = false;
		}
	}
</script>

<svelte:head>
	<title>{noteQuery.data?.subject ?? 'Detalhes do apontamento'} · UNIPVC Hub</title>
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
			{noteQuery.data?.kind === 'request' ? 'DETALHES DO PEDIDO' : 'DETALHES DO APONTAMENTO'}
		</p>
	</div>

	{#if noteQuery.isPending}
		<div class="h-40 animate-pulse rounded-2xl bg-surface"></div>
		<div class="h-32 animate-pulse rounded-2xl bg-surface"></div>
	{:else if noteQuery.error}
		<div class="rounded-2xl border border-danger/30 bg-surface p-6 text-center">
			<p class="text-sm font-semibold text-text">Apontamento não encontrado.</p>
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
				{#if note.kind === 'note'}
					<span class="text-xs text-text-muted">
						{note.files.length}
						{note.files.length === 1 ? 'ficheiro' : 'ficheiros'}
					</span>
				{/if}
			</div>

			<header class="space-y-1.5">
				<p class="text-xs font-semibold text-yellow">{note.subject}</p>
				<h1 class="text-2xl font-bold tracking-tight text-text sm:text-3xl">
					{note.title}
				</h1>
				{#if note.description}
					<p class="text-sm leading-relaxed text-text/90">{note.description}</p>
				{/if}
			</header>

			<div class="grid gap-3 border-t border-gray-1 pt-4 sm:grid-cols-2">
				<div class="flex items-center gap-2.5 text-xs text-text-muted">
					<GraduationCap class="h-4 w-4 shrink-0 text-yellow" />
					<span>{note.course}</span>
				</div>
				{#if note.year}
					<div class="flex items-center gap-2.5 text-xs text-text-muted">
						<Calendar class="h-4 w-4 shrink-0 text-yellow" />
						<span>{note.year}</span>
					</div>
				{/if}
			</div>

			{#if isOwner}
				<div class="border-t border-gray-1 pt-4">
					<button
						type="button"
						onclick={() => (confirmingDelete = true)}
						disabled={deleteMutation.isPending}
						class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 px-4 py-2 text-xs font-semibold text-danger transition hover:bg-danger/20 disabled:opacity-60"
					>
						<Trash2 class="h-4 w-4" />
						<span>{note.kind === 'request' ? 'Desativar pedido' : 'Eliminar apontamento'}</span>
					</button>
				</div>
			{/if}
		</section>

		{#if actionError}
			<p class="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger" role="alert">
				{actionError}
			</p>
		{/if}

		{#if note.kind === 'note'}
			<section class="space-y-3">
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-[11px] font-bold tracking-[0.16em] text-text-muted uppercase">
						FICHEIROS DISPONÍVEIS
					</h2>
					{#if note.files.length > 0}
						<button
							type="button"
							onclick={() => handleDownloadZip()}
							disabled={downloadingZip}
							class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-yellow px-3.5 py-1.5 text-xs font-semibold text-bg-deep transition hover:bg-amber disabled:opacity-60"
						>
							<Download class="h-3.5 w-3.5" />
							<span>{downloadingZip ? 'A preparar ZIP...' : 'Descarregar tudo (ZIP)'}</span>
						</button>
					{/if}
				</div>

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

								<div class="flex shrink-0 items-center gap-2">
									<button
										type="button"
										onclick={() => handlePreview(file)}
										class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-gray-2 bg-bg px-3 py-2 text-xs font-semibold text-text transition hover:border-yellow hover:text-yellow"
									>
										<Eye class="h-3.5 w-3.5" />
										<span>Ver</span>
									</button>
									<button
										type="button"
										onclick={() => handleDownloadZip([file.id])}
										disabled={downloadingZip}
										class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-gray-2 bg-bg px-3 py-2 text-xs font-semibold text-text transition hover:border-yellow hover:text-yellow disabled:opacity-60"
									>
										<Download class="h-3.5 w-3.5" />
										<span>ZIP</span>
									</button>
									{#if isOwner && note.files.length > 1}
										<button
											type="button"
											onclick={() => (fileToRemove = file)}
											aria-label={`Eliminar ${file.name}`}
											class="inline-flex cursor-pointer items-center justify-center rounded-xl border border-gray-2 bg-bg p-2 text-text-muted transition hover:border-danger hover:text-danger"
										>
											<Trash2 class="h-3.5 w-3.5" />
										</button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<div class="rounded-2xl border border-gray-2 bg-surface p-6 text-center">
						<p class="text-sm font-medium text-text">Sem ficheiros anexados.</p>
					</div>
				{/if}
			</section>

			{#if isOwner}
				<section class="space-y-4 rounded-2xl border border-gray-2 bg-surface p-6">
					<div>
						<h2 class="text-base font-semibold text-text">Adicionar anexos</h2>
						<p class="mt-0.5 text-xs text-text-muted">
							Envia ficheiros adicionais (PDF, JPEG, PNG ou WebP).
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

					<form class="space-y-4" onsubmit={handleAddFiles}>
						<label
							for="note-file-picker"
							class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-2 bg-bg px-4 py-3 text-xs font-medium text-text-muted transition hover:border-yellow hover:text-text"
						>
							<Paperclip class="h-4 w-4 text-yellow" />
							<span>
								{selectedFiles.length > 0
									? `${selectedFiles.length} ficheiro(s) selecionado(s)`
									: 'Selecionar PDF ou imagens'}
							</span>
							<input
								id="note-file-picker"
								type="file"
								accept="application/pdf,image/jpeg,image/png,image/webp"
								multiple
								onchange={handleFileSelected}
								class="sr-only"
							/>
						</label>

						{#if selectedFiles.length > 0}
							<ul class="space-y-1.5">
								{#each selectedFiles as file}
									<li
										class="flex items-center justify-between gap-2 rounded-xl border border-gray-2 bg-bg px-3 py-2 text-xs text-text"
									>
										<span class="truncate">
											{file.name}
											<span class="text-text-muted">({formatFileSize(file.size)})</span>
										</span>
										<button
											type="button"
											onclick={() => {
												selectedFiles = selectedFiles.filter((f) => f !== file);
												uploadError = '';
											}}
											aria-label={`Retirar ${file.name}`}
											class="cursor-pointer text-text-muted transition hover:text-danger"
										>
											<X class="h-3.5 w-3.5" />
										</button>
									</li>
								{/each}
							</ul>
						{/if}

						{#if uploadError}
							<p class="text-xs font-medium text-danger" role="alert">{uploadError}</p>
						{/if}

						<button
							type="submit"
							disabled={addFilesMutation.isPending}
							class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-yellow px-4 py-3 text-sm font-semibold text-bg-deep transition hover:bg-amber disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
						>
							<Upload class="h-4 w-4" />
							<span>{addFilesMutation.isPending ? 'A enviar...' : 'Enviar anexos'}</span>
						</button>
					</form>
				</section>
			{/if}
		{:else}
			<section class="space-y-3">
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-[11px] font-bold tracking-[0.16em] text-text-muted uppercase">
						APONTAMENTOS ASSOCIADOS
					</h2>
					<a
						href={`/apontamentos/novo?requestId=${note.id}&subjectId=${note.subjectId ?? ''}&courseId=${note.courseId ?? ''}`}
						class="inline-flex items-center gap-1.5 rounded-xl bg-yellow px-3.5 py-1.5 text-xs font-semibold text-bg-deep transition hover:bg-amber"
					>
						<Plus class="h-3.5 w-3.5" />
						<span>Responder com apontamento</span>
					</a>
				</div>

				{#if requestNotesQuery.data && requestNotesQuery.data.length > 0}
					<div class="space-y-2.5">
						{#each requestNotesQuery.data as reply}
							<a
								href={`/apontamentos/${reply.id}`}
								class="flex items-center justify-between gap-3 rounded-2xl border border-gray-2 bg-surface p-4 transition hover:border-yellow"
							>
								<div class="min-w-0">
									<p class="truncate text-sm font-semibold text-text">{reply.title}</p>
									<p class="mt-0.5 text-xs text-text-muted">
										{reply.files.length} {reply.files.length === 1 ? 'ficheiro' : 'ficheiros'}
									</p>
								</div>
								<ArrowRight class="h-4 w-4 shrink-0 text-text-muted" />
							</a>
						{/each}
					</div>
				{:else}
					<div class="rounded-2xl border border-gray-2 bg-surface p-6 text-center">
						<p class="text-sm font-medium text-text">Ainda ninguém respondeu a este pedido.</p>
						<p class="mt-1 text-xs text-text-muted">
							Tens apontamentos para {note.subject}? Publica e associa diretamente.
						</p>
					</div>
				{/if}
			</section>
		{/if}
	{/if}
</div>

{#if confirmingDelete}
	{@const isRequest = noteQuery.data?.kind === 'request'}
	<ConfirmDialog
		title={isRequest ? 'Desativar este pedido?' : 'Eliminar este apontamento?'}
		description={isRequest
			? 'O pedido deixa de aparecer aos outros estudantes.'
			: 'O apontamento e os ficheiros deixam de estar disponíveis.'}
		confirmLabel={isRequest ? 'Desativar' : 'Eliminar'}
		onconfirm={() => deleteMutation.mutate()}
		oncancel={() => (confirmingDelete = false)}
	/>
{:else if fileToRemove}
	{@const file = fileToRemove}
	<ConfirmDialog
		title="Eliminar este ficheiro?"
		description={`«${file.name}» deixa de estar disponível neste apontamento.`}
		confirmLabel="Eliminar"
		onconfirm={() => removeAttachmentMutation.mutate(file.id)}
		oncancel={() => (fileToRemove = null)}
	/>
{/if}
