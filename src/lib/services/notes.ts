import { http, isApiConfigured } from '$lib/http/client';
import type { NoteFile, NoteRequest, NoteResourceType } from '$lib/types/domain';

const STORAGE_KEY = 'unipvchub_notes';

export const NOTE_RESOURCE_TYPES: NoteResourceType[] = [
	'APONTAMENTOS',
	'RESUMO',
	'FICHAS',
	'SOLICITAÇÃO'
];

export interface NotesFilterParams {
	search?: string;
	course?: string;
	year?: string;
	resourceType?: NoteResourceType | '';
}

export interface CreateNotePayload {
	subject: string;
	title: string;
	course: string;
	year: string;
	resourceType: NoteResourceType;
	files?: Omit<NoteFile, 'id'>[];
}

export interface AddNoteFilePayload {
	name: string;
	format: string;
	sizeLabel: string;
	url?: string;
}

const DEFAULT_MOCK_NOTES: NoteRequest[] = [
	{
		id: 'algoritmos-estruturas-dados',
		subject: 'Algoritmos e Estruturas de Dados',
		title: 'Apontamentos completos das aulas teóricas',
		course: 'Engenharia Informática',
		year: '2.º ano',
		resourceType: 'APONTAMENTOS',
		files: [
			{
				id: 'f-aed-1',
				name: 'AED_Arvores_Grafos.pdf',
				format: 'PDF',
				sizeLabel: '2.4 MB'
			},
			{
				id: 'f-aed-2',
				name: 'AED_Complexidade_Exercicios.pdf',
				format: 'PDF',
				sizeLabel: '1.1 MB'
			}
		]
	},
	{
		id: 'contabilidade-financeira-resumo',
		subject: 'Contabilidade Financeira I',
		title: 'Resumo para frequência — Balanço e DR',
		course: 'Gestão',
		year: '1.º ano',
		resourceType: 'RESUMO',
		files: [
			{
				id: 'f-cf-1',
				name: 'Resumo_Frequencia_CF1.pdf',
				format: 'PDF',
				sizeLabel: '860 KB'
			}
		]
	},
	{
		id: 'redes-computadores-exames',
		subject: 'Redes de Computadores',
		title: 'Pedido de fichas práticas resolvidas de sub-redes IPv4',
		course: 'Engenharia Informática',
		year: '3.º ano',
		resourceType: 'SOLICITAÇÃO',
		files: []
	}
];

function loadMockNotes(): NoteRequest[] {
	if (typeof window === 'undefined') return DEFAULT_MOCK_NOTES;
	const raw = window.localStorage.getItem(STORAGE_KEY);
	if (!raw) return DEFAULT_MOCK_NOTES;
	try {
		const parsed = JSON.parse(raw) as NoteRequest[];
		return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MOCK_NOTES;
	} catch {
		return DEFAULT_MOCK_NOTES;
	}
}

function saveMockNotes(notes: NoteRequest[]): void {
	if (typeof window === 'undefined') return;
	window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function delay(ms = 200): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchNotes(params?: NotesFilterParams): Promise<NoteRequest[]> {
	if (isApiConfigured()) {
		return http.get<NoteRequest[]>('/notes', {
			params: {
				search: params?.search,
				course: params?.course,
				year: params?.year,
				resourceType: params?.resourceType
			}
		});
	}

	const notes = loadMockNotes();
	const q = (params?.search ?? '').trim().toLowerCase();
	const course = params?.course ?? '';
	const year = params?.year ?? '';
	const resourceType = params?.resourceType ?? '';

	return notes.filter((note) => {
		if (
			q &&
			!note.subject.toLowerCase().includes(q) &&
			!note.title.toLowerCase().includes(q) &&
			!note.course.toLowerCase().includes(q) &&
			!note.files.some((f) => f.name.toLowerCase().includes(q))
		) {
			return false;
		}
		if (course && note.course !== course) return false;
		if (year && note.year !== year) return false;
		if (resourceType && note.resourceType !== resourceType) return false;
		return true;
	});
}

export async function fetchNoteById(id: string): Promise<NoteRequest> {
	if (isApiConfigured()) {
		return http.get<NoteRequest>(`/notes/${id}`);
	}

	const found = loadMockNotes().find((note) => note.id === id);
	if (!found) {
		throw new Error('Recurso não encontrado.');
	}
	return found;
}

export async function createNote(payload: CreateNotePayload): Promise<NoteRequest> {
	if (isApiConfigured()) {
		return http.post<NoteRequest>('/notes', payload);
	}

	await delay();
	const notes = loadMockNotes();
	const slug = `${payload.subject}-${payload.title}`
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/(^-|-$)/g, '')
		.slice(0, 36);

	const created: NoteRequest = {
		id: `${slug || 'recurso'}-${Date.now().toString(36)}`,
		subject: payload.subject.trim(),
		title: payload.title.trim(),
		course: payload.course,
		year: payload.year,
		resourceType: payload.resourceType,
		files: (payload.files ?? []).map((f, idx) => ({
			...f,
			id: `f-${Date.now().toString(36)}-${idx}`
		}))
	};

	saveMockNotes([created, ...notes]);
	return created;
}

export async function addNoteFile(
	noteId: string,
	payload: AddNoteFilePayload
): Promise<NoteRequest> {
	if (isApiConfigured()) {
		return http.post<NoteRequest>(`/notes/${noteId}/files`, payload);
	}

	await delay();
	const notes = loadMockNotes();
	const index = notes.findIndex((n) => n.id === noteId);
	if (index === -1) {
		throw new Error('Recurso não encontrado.');
	}

	const newFile: NoteFile = {
		id: `f-${Date.now().toString(36)}`,
		name: payload.name.trim(),
		format: payload.format.trim().toUpperCase() || 'PDF',
		sizeLabel: payload.sizeLabel.trim() || '—',
		url: payload.url?.trim() || undefined
	};

	const updated: NoteRequest = {
		...notes[index],
		files: [...notes[index].files, newFile]
	};

	const next = [...notes];
	next[index] = updated;
	saveMockNotes(next);
	return updated;
}

export function noteTypeBadgeClass(type: NoteResourceType): string {
	switch (type) {
		case 'APONTAMENTOS':
			return 'bg-yellow/15 text-yellow border-yellow/30';
		case 'RESUMO':
			return 'bg-success/15 text-success border-success/30';
		case 'FICHAS':
			return 'bg-info/15 text-info border-info/30';
		case 'SOLICITAÇÃO':
			return 'bg-amber/15 text-amber border-amber/30';
	}
}

export function formatFileSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
