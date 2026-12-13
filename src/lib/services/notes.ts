import { http, type PaginatedResponse } from '$lib/http/client';
import { academicYearLabel, fetchCourses, fetchSubjects } from '$lib/services/academic';
import type { Course, NoteFile, NoteRequest, NoteResourceType, Subject } from '$lib/types/domain';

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

export async function fetchNotes(
	params?: NotesFilterParams
): Promise<PaginatedResponse<NoteRequest>> {
	const page = params?.page ?? 1;
	const limit = params?.limit ?? 20;
	const q = (params?.search ?? '').trim().toLowerCase();
	const resourceType = params?.resourceType ?? '';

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

	return {
		data: combined,
		meta: {
			page,
			limit,
			total: notesRes.meta.total + requestsRes.meta.total,
			totalPages: Math.max(notesRes.meta.totalPages, requestsRes.meta.totalPages)
		}
	};
}

export async function fetchNoteById(
	id: string,
	kindHint?: 'note' | 'request'
): Promise<NoteRequest> {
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

export async function fetchRequestAssociatedNotes(requestId: string): Promise<NoteRequest[]> {
	const [{ subjectMap, courseMap }, res] = await Promise.all([
		loadAcademicMaps(),
		http.get<PaginatedResponse<ApiNote>>(`/note-requests/${requestId}/notes`, {
			params: { page: 1, limit: 50 }
		})
	]);
	return res.data.map((n) => mapApiResource(n, 'note', subjectMap, courseMap));
}

export async function createNote(payload: CreateNotePayload): Promise<NoteRequest> {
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

export async function addNoteAttachments(noteId: string, files: File[]): Promise<NoteRequest> {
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

export async function removeNoteAttachment(
	noteId: string,
	attachmentId: string
): Promise<NoteRequest> {
	const [{ subjectMap, courseMap }, raw] = await Promise.all([
		loadAcademicMaps(),
		http.delete<ApiNote>(`/notes/${noteId}/attachments/${attachmentId}`)
	]);
	return mapApiResource(raw, 'note', subjectMap, courseMap);
}

export async function deleteNoteResource(id: string, kind: 'note' | 'request'): Promise<void> {
	await http.delete<void>(kind === 'request' ? `/note-requests/${id}` : `/notes/${id}`);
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
