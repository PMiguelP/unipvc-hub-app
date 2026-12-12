import { COURSES, INSTITUTIONS } from '$lib/data/academic';
import { http, isApiConfigured, type PaginatedResponse } from '$lib/http/client';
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

const MOCK_SCHOOLS: School[] = INSTITUTIONS.map((name, idx) => ({
	id: `school-${idx + 1}`,
	name,
	code: `IPVC${idx + 1}`,
	active: true
}));

const MOCK_COURSES: Course[] = COURSES.map((name, idx) => ({
	id: `course-${idx + 1}`,
	name,
	code: `CRS${idx + 1}`,
	schoolId: MOCK_SCHOOLS[0].id,
	degree: 'Licenciatura',
	active: true
}));

export async function fetchSchools(): Promise<School[]> {
	if (isApiConfigured()) {
		const res = await http.get<PaginatedResponse<ApiSchool>>('/schools', {
			params: { page: 1, limit: 100 }
		});
		return res.data.map(mapSchool);
	}
	return MOCK_SCHOOLS;
}

export async function fetchSchoolById(id: string): Promise<School | null> {
	if (!id) return null;
	if (isApiConfigured()) {
		try {
			const raw = await http.get<ApiSchool>(`/schools/${id}`);
			return mapSchool(raw);
		} catch {
			return null;
		}
	}
	return MOCK_SCHOOLS.find((s) => s.id === id) ?? null;
}

export async function fetchCourses(schoolId?: string): Promise<Course[]> {
	if (isApiConfigured()) {
		const res = await http.get<PaginatedResponse<ApiCourse>>('/courses', {
			params: { page: 1, limit: 100, schoolId }
		});
		return res.data.map(mapCourse);
	}
	if (!schoolId) return MOCK_COURSES;
	const filtered = MOCK_COURSES.filter((c) => c.schoolId === schoolId);
	return filtered.length > 0 ? filtered : MOCK_COURSES;
}

export async function fetchCourseById(id: string): Promise<Course | null> {
	if (!id) return null;
	if (isApiConfigured()) {
		try {
			const raw = await http.get<ApiCourse>(`/courses/${id}`);
			return mapCourse(raw);
		} catch {
			return null;
		}
	}
	return MOCK_COURSES.find((c) => c.id === id) ?? null;
}

export async function fetchSubjects(courseId?: string): Promise<Subject[]> {
	if (isApiConfigured()) {
		const res = await http.get<PaginatedResponse<ApiSubject>>('/subjects', {
			params: { page: 1, limit: 100, courseId }
		});
		return res.data.map(mapSubject);
	}
	return [];
}
