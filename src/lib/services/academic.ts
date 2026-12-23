import { http, type PaginatedResponse } from '$lib/http/client';
import type { Course, CourseDegree, School, Subject } from '$lib/types/domain';

interface ApiSchool {
	_id?: string;
	id?: string;
	name: string;
	code: string;
	active: boolean;
}

interface ApiCourse {
	_id?: string;
	id?: string;
	name: string;
	code: string;
	schoolId: string | { _id?: string; id?: string };
	degree: CourseDegree;
	active: boolean;
}

interface ApiSubject {
	_id?: string;
	id?: string;
	name: string;
	courseId: string | { _id?: string; id?: string };
	curricularYear: number;
	semester: 1 | 2;
	active: boolean;
}

export const ACADEMIC_YEAR_OPTIONS = [1, 2, 3, 4, 5, 6] as const;

export function academicYearLabel(year: number): string {
	return `${year}.º ano`;
}

export function parseAcademicYear(value?: string | number): number {
	if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 6) {
		return value;
	}
	if (typeof value === 'string') {
		const match = value.match(/\d+/);
		if (match) {
			const parsed = Number(match[0]);
			if (parsed >= 1 && parsed <= 6) return parsed;
		}
	}
	return 1;
}

function extractId(ref: string | { _id?: string; id?: string } | undefined): string {
	if (!ref) return '';
	if (typeof ref === 'string') return ref;
	return ref._id ?? ref.id ?? '';
}

function mapSchool(raw: ApiSchool): School {
	return {
		id: raw._id ?? raw.id ?? '',
		name: raw.name,
		code: raw.code,
		active: raw.active
	};
}

function mapCourse(raw: ApiCourse): Course {
	return {
		id: raw._id ?? raw.id ?? '',
		name: raw.name,
		code: raw.code,
		schoolId: extractId(raw.schoolId),
		degree: raw.degree,
		active: raw.active
	};
}

function mapSubject(raw: ApiSubject): Subject {
	return {
		id: raw._id ?? raw.id ?? '',
		name: raw.name,
		courseId: extractId(raw.courseId),
		curricularYear: raw.curricularYear,
		semester: raw.semester,
		active: raw.active
	};
}

// Os dados académicos raramente mudam: cada registo só é pedido uma vez.
function cacheById<T>(load: (id: string) => Promise<T>): (id: string) => Promise<T | null> {
	const cache = new Map<string, Promise<T | null>>();
	return (id) => {
		let entry = cache.get(id);
		if (!entry) {
			entry = load(id).catch(() => {
				cache.delete(id);
				return null;
			});
			cache.set(id, entry);
		}
		return entry;
	};
}

export async function fetchSchools(): Promise<School[]> {
	const res = await http.get<PaginatedResponse<ApiSchool>>('/schools', {
		params: { page: 1, limit: 100 }
	});
	return res.data.map(mapSchool);
}

export const fetchSchoolById = cacheById(async (id) =>
	mapSchool(await http.get<ApiSchool>(`/schools/${id}`))
);

export async function fetchCourses(schoolId?: string): Promise<Course[]> {
	const res = await http.get<PaginatedResponse<ApiCourse>>('/courses', {
		params: { page: 1, limit: 100, schoolId }
	});
	return res.data.map(mapCourse);
}

export const fetchCourseById = cacheById(async (id) =>
	mapCourse(await http.get<ApiCourse>(`/courses/${id}`))
);

export const fetchSubjectById = cacheById(async (id) =>
	mapSubject(await http.get<ApiSubject>(`/subjects/${id}`))
);

export async function fetchSubjects(courseId?: string): Promise<Subject[]> {
	const res = await http.get<PaginatedResponse<ApiSubject>>('/subjects', {
		params: { page: 1, limit: 100, courseId }
	});
	return res.data.map(mapSubject);
}
