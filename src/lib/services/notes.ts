import { http, isApiConfigured, type PaginatedResponse } from '$lib/http/client';
import { academicYearLabel, fetchCourses, fetchSubjects } from '$lib/services/academic';
import type { Course, NoteFile, NoteRequest, NoteResourceType, Subject } from '$lib/types/domain';

const STORAGE_KEY = 'unipvchub_notes';

export const NOTE_RESOURCE_TYPES: NoteResourceType[] = ['APONTAMENTOS', 'SOLICITAÇÃO'];

interface ApiNoteAttachment {
	id: string;
	originalName: string;
	mimeType: string;
	size: number;
}

interface ApiNote {
	_id?: string;
	id?: string;
	authorId?: string;
	subjectId: string;
	title: string;
	description: string;
	status?: 'published' | 'unavailable';
	attachments?: ApiNoteAttachment[];
	created_at?: string;
}

interface ApiNoteRequest {
	_id?: string;
	id?: string;
	authorId?: string;
	subjectId: string;
	title: string;
	description: string;
	active?: boolean;
	created_at?: string;
}

export interface NotesFilterParams {
	page?: number;
	limit?: number;
	search?: string;
	courseId?: string;
	subjectId?: string;
	resourceType?: NoteResourceType | '';
}

export interface CreateNotePayload {
	resourceType: NoteResourceType;
	subjectId: string;
	subjectName?: string;
	courseName?: string;
	yearLabel?: string;
	title: string;
	description: string;
	requestId?: string;
	files?: File[];
}

function mimeToFormat(mimeType: string, filename: string): string {
	if (mimeType === 'application/pdf') return 'PDF';
	if (mimeType.startsWith('image/')) return mimeType.replace('image/', '').toUpperCase();
	const ext = filename.split('.').pop();
	return ext ? ext.toUpperCase() : 'FILE';
}

function mapAttachment(att: ApiNoteAttachment): NoteFile {
	return {
		id: att.id,
		name: att.originalName,
		format: mimeToFormat(att.mimeType, att.originalName),
		mimeType: att.mimeType,
		sizeLabel: formatFileSize(att.size)
	};
}

function mapApiResource(
	raw: ApiNote | ApiNoteRequest,
	kind: 'note' | 'request',
	subjectMap: Map<string, Subject>,
	courseMap: Map<string, Course>
): NoteRequest {
	const subject = subjectMap.get(raw.subjectId);
	const course = subject ? courseMap.get(subject.courseId) : undefined;
	const attachments = kind === 'note' ? ((raw as ApiNote).attachments ?? []).map(mapAttachment) : [];

	return {
		id: raw._id ?? raw.id ?? '',
		kind,
		authorId: raw.authorId,
		subjectId: raw.subjectId,
		courseId: subject?.courseId,
		subject: subject?.name ?? 'Disciplina',
		course: course?.name ?? 'Curso IPVC',
		year: subject ? academicYearLabel(subject.curricularYear) : '',
		title: raw.title,
		description: raw.description,
		resourceType: kind === 'request' ? 'SOLICITAÇÃO' : 'APONTAMENTOS',
		files: attachments,
		createdAt: raw.created_at
	};
}

const ACADEMIC_CACHE_TTL = 5 * 60_000;
let academicMapsCache: {
	expiresAt: number;
	value: { subjectMap: Map<string, Subject>; courseMap: Map<string, Course> };
} | null = null;
let academicMapsPending: Promise<{
	subjectMap: Map<string, Subject>;
	courseMap: Map<string, Course>;
}> | null = null;

async function loadAcademicMaps(): Promise<{
	subjectMap: Map<string, Subject>;
	courseMap: Map<string, Course>;
}> {
	if (academicMapsCache && Date.now() < academicMapsCache.expiresAt) {
		return academicMapsCache.value;
	}
	if (!academicMapsPending) {
		academicMapsPending = Promise.all([
			fetchCourses().catch(() => [] as Course[]),
			fetchSubjects().catch(() => [] as Subject[])
		])
			.then(([courses, subjects]) => {
				const value = {
					courseMap: new Map(courses.map((c) => [c.id, c])),
					subjectMap: new Map(subjects.map((s) => [s.id, s]))
				};
				academicMapsCache = { expiresAt: Date.now() + ACADEMIC_CACHE_TTL, value };
				return value;
			})
			.finally(() => {
				academicMapsPending = null;
			});
	}
	return academicMapsPending;
}

const DEFAULT_MOCK_NOTES: NoteRequest[] = [
	{
		id: 'algoritmos-estruturas-dados',
		kind: 'note',
		subject: 'Algoritmos e Estruturas de Dados',
		title: 'Apontamentos completos das aulas teóricas',
		description: 'Árvores binárias, grafos e análise assintótica de algoritmos.',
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
		id: 'redes-computadores-exames',
		kind: 'request',
		subject: 'Redes de Computadores',
		title: 'Pedido de fichas práticas resolvidas de sub-redes IPv4',
		description: 'Alguém tem as fichas de VLSM e encaminhamento resolvidas para o teste?',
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

export async function fetchNotes(
	params?: NotesFilterParams
): Promise<PaginatedResponse<NoteRequest>> {
	const page = params?.page ?? 1;
	const limit = params?.limit ?? 20;
	const q = (params?.search ?? '').trim().toLowerCase();
	const resourceType = params?.resourceType ?? '';

	if (isApiConfigured()) {
		const queryParams = {
			page,
			limit,
			courseId: params?.courseId || undefined,
			subjectId: params?.subjectId || undefined
		};

		const emptyPage = { data: [], meta: { page, limit, total: 0, totalPages: 0 } };
		const [{ subjectMap, courseMap }, notesRes, requestsRes] = await Promise.all([
			loadAcademicMaps(),
			resourceType === 'SOLICITAÇÃO'
				? Promise.resolve<PaginatedResponse<ApiNote>>(emptyPage)
				: http.get<PaginatedResponse<ApiNote>>('/notes', { params: queryParams }),
			resourceType === 'APONTAMENTOS'
				? Promise.resolve<PaginatedResponse<ApiNoteRequest>>(emptyPage)
				: http.get<PaginatedResponse<ApiNoteRequest>>('/note-requests', { params: queryParams })
		]);

		let combined = [
			...notesRes.data.map((n) => mapApiResource(n, 'note', subjectMap, courseMap)),
			...requestsRes.data.map((r) => mapApiResource(r, 'request', subjectMap, courseMap))
		].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

		if (q) {
			combined = combined.filter(
				(item) =>
					item.title.toLowerCase().includes(q) ||
					item.description.toLowerCase().includes(q) ||
					item.subject.toLowerCase().includes(q) ||
					item.course.toLowerCase().includes(q) ||
					item.files.some((f) => f.name.toLowerCase().includes(q))
			);
		}

		const total = notesRes.meta.total + requestsRes.meta.total;
		const totalPages = Math.max(notesRes.meta.totalPages, requestsRes.meta.totalPages);
		return {
			data: combined,
			meta: { page, limit, total, totalPages }
		};
	}

	const notes = loadMockNotes().filter((note) => {
		if (
			q &&
			!note.subject.toLowerCase().includes(q) &&
			!note.title.toLowerCase().includes(q) &&
			!note.course.toLowerCase().includes(q) &&
			!note.files.some((f) => f.name.toLowerCase().includes(q))
		) {
			return false;
		}
		if (resourceType && note.resourceType !== resourceType) return false;
		return true;
	});
	return { data: notes, meta: { page: 1, limit, total: notes.length, totalPages: 1 } };
}

export async function fetchNoteById(
	id: string,
	kindHint?: 'note' | 'request'
): Promise<NoteRequest> {
	if (isApiConfigured()) {
		const { subjectMap, courseMap } = await loadAcademicMaps();

		if (kindHint === 'request') {
			const raw = await http.get<ApiNoteRequest>(`/note-requests/${id}`);
			return mapApiResource(raw, 'request', subjectMap, courseMap);
		}

		try {
			const raw = await http.get<ApiNote>(`/notes/${id}`);
			return mapApiResource(raw, 'note', subjectMap, courseMap);
		} catch (err) {
			if (kindHint === 'note') throw err;
			const rawReq = await http.get<ApiNoteRequest>(`/note-requests/${id}`);
			return mapApiResource(rawReq, 'request', subjectMap, courseMap);
		}
	}

	const found = loadMockNotes().find((note) => note.id === id);
	if (!found) {
		throw new Error('Recurso não encontrado.');
	}
	return found;
}

export async function fetchRequestAssociatedNotes(requestId: string): Promise<NoteRequest[]> {
	if (!isApiConfigured()) return [];
	const [{ subjectMap, courseMap }, res] = await Promise.all([
		loadAcademicMaps(),
		http.get<PaginatedResponse<ApiNote>>(`/note-requests/${requestId}/notes`, {
			params: { page: 1, limit: 50 }
		})
	]);
	return res.data.map((n) => mapApiResource(n, 'note', subjectMap, courseMap));
}

export async function createNote(payload: CreateNotePayload): Promise<NoteRequest> {
	if (isApiConfigured()) {
		const { subjectMap, courseMap } = await loadAcademicMaps();

		if (payload.resourceType === 'SOLICITAÇÃO') {
			const raw = await http.post<ApiNoteRequest>('/note-requests', {
				title: payload.title.trim(),
				description: payload.description.trim(),
				subjectId: payload.subjectId
			});
			return mapApiResource(raw, 'request', subjectMap, courseMap);
		}

		const formData = new FormData();
		formData.append('title', payload.title.trim());
		formData.append('description', payload.description.trim());
		formData.append('subjectId', payload.subjectId);
		if (payload.requestId) {
			formData.append('requestId', payload.requestId);
		}
		for (const file of payload.files ?? []) {
			formData.append('files', file);
		}

		const raw = await http.post<ApiNote>('/notes', formData);
		return mapApiResource(raw, 'note', subjectMap, courseMap);
	}

	await delay();
	const notes = loadMockNotes();
	const created: NoteRequest = {
		id: `recurso-${Date.now().toString(36)}`,
		kind: payload.resourceType === 'SOLICITAÇÃO' ? 'request' : 'note',
		subjectId: payload.subjectId,
		subject: payload.subjectName || 'Disciplina',
		title: payload.title.trim(),
		description: payload.description.trim(),
		course: payload.courseName || 'Engenharia Informática',
		year: payload.yearLabel || '1.º ano',
		resourceType: payload.resourceType,
		files: (payload.files ?? []).map((f, idx) => ({
			id: `f-${Date.now().toString(36)}-${idx}`,
			name: f.name,
			format: mimeToFormat(f.type, f.name),
			mimeType: f.type,
			sizeLabel: formatFileSize(f.size)
		}))
	};

	saveMockNotes([created, ...notes]);
	return created;
}

export async function addNoteAttachments(noteId: string, files: File[]): Promise<NoteRequest> {
	if (isApiConfigured()) {
		const formData = new FormData();
		for (const file of files) {
			formData.append('files', file);
		}
		const [{ subjectMap, courseMap }, raw] = await Promise.all([
			loadAcademicMaps(),
			http.post<ApiNote>(`/notes/${noteId}/attachments`, formData)
		]);
		return mapApiResource(raw, 'note', subjectMap, courseMap);
	}

	await delay();
	const notes = loadMockNotes();
	const index = notes.findIndex((n) => n.id === noteId);
	if (index === -1) throw new Error('Recurso não encontrado.');

	const newFiles: NoteFile[] = files.map((f, idx) => ({
		id: `f-${Date.now().toString(36)}-${idx}`,
		name: f.name,
		format: mimeToFormat(f.type, f.name),
		mimeType: f.type,
		sizeLabel: formatFileSize(f.size)
	}));

	const updated: NoteRequest = {
		...notes[index],
		files: [...notes[index].files, ...newFiles]
	};
	const next = [...notes];
	next[index] = updated;
	saveMockNotes(next);
	return updated;
}

export async function removeNoteAttachment(
	noteId: string,
	attachmentId: string
): Promise<NoteRequest> {
	if (isApiConfigured()) {
		const [{ subjectMap, courseMap }, raw] = await Promise.all([
			loadAcademicMaps(),
			http.delete<ApiNote>(`/notes/${noteId}/attachments/${attachmentId}`)
		]);
		return mapApiResource(raw, 'note', subjectMap, courseMap);
	}
	await delay();
	const notes = loadMockNotes();
	const target = notes.find((n) => n.id === noteId);
	if (!target) throw new Error('Recurso não encontrado.');
	return { ...target, files: target.files.filter((f) => f.id !== attachmentId) };
}

export async function deleteNoteResource(id: string, kind: 'note' | 'request'): Promise<void> {
	if (isApiConfigured()) {
		await http.delete<void>(kind === 'request' ? `/note-requests/${id}` : `/notes/${id}`);
		return;
	}
	await delay();
	saveMockNotes(loadMockNotes().filter((n) => n.id !== id));
}

export async function previewNoteAttachment(noteId: string, attachmentId: string): Promise<void> {
	const blob = await http.getBlob(`/notes/${noteId}/attachments/${attachmentId}/preview`);
	const url = URL.createObjectURL(blob);
	window.open(url, '_blank', 'noopener,noreferrer');
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadNoteZip(noteId: string, attachmentIds?: string[]): Promise<void> {
	const blob = await http.postBlob(
		`/notes/${noteId}/download`,
		attachmentIds && attachmentIds.length > 0 ? { attachmentIds } : {}
	);
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = `apontamento-${noteId}.zip`;
	document.body.appendChild(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function noteTypeBadgeClass(type: NoteResourceType): string {
	switch (type) {
		case 'APONTAMENTOS':
			return 'bg-yellow/15 text-yellow border-yellow/30';
		case 'SOLICITAÇÃO':
			return 'bg-amber/15 text-amber border-amber/30';
	}
}

export function formatFileSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
