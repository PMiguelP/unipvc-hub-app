import { http, isApiConfigured } from '$lib/http/client';
import { ACADEMIC_YEARS, COURSES, INSTITUTIONS } from '$lib/data/academic';
import {
	academicYearLabel,
	fetchCourseById,
	fetchSchoolById,
	parseAcademicYear
} from '$lib/services/academic';
import { getStoredUser, makeInitials, saveUser } from '$lib/services/auth';
import type { AcademicProfile, AcademicStatus, UserProfile } from '$lib/types/domain';

interface ApiUserProfile {
	_id?: string;
	id?: string;
	keycloakId?: string;
	username: string;
	email: string;
	courseId?: string;
	academicYear?: number;
	isErasmus?: boolean;
	academicStatus?: AcademicStatus;
}

export interface CreateProfilePayload {
	courseId: string;
	academicYear: number;
	isErasmus: boolean;
	institution?: string;
	course?: string;
	schoolId?: string;
}

export interface UpdateProfilePayload {
	name?: string;
	email?: string;
	academic: AcademicProfile;
}

const DEFAULT_PROFILE: UserProfile = {
	id: 'stu-1',
	name: 'Estudante IPVC',
	email: 'estudante@ipvc.pt',
	initials: 'EI',
	profileCompleted: true,
	academicStatus: 'active',
	academic: {
		schoolId: 'school-1',
		institution: INSTITUTIONS[0],
		courseId: 'course-1',
		course: COURSES[0],
		academicYear: 2,
		year: ACADEMIC_YEARS[1],
		isErasmus: false
	}
};

function delay(ms = 200): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mapApiUser(raw: ApiUserProfile): Promise<UserProfile> {
	const course = raw.courseId ? await fetchCourseById(raw.courseId) : null;
	const school = course?.schoolId ? await fetchSchoolById(course.schoolId) : null;
	const academicYear = raw.academicYear;
	const profileCompleted = Boolean(
		raw.courseId &&
			typeof academicYear === 'number' &&
			academicYear >= 1 &&
			academicYear <= 6 &&
			typeof raw.isErasmus === 'boolean'
	);

	return {
		id: raw._id ?? raw.id ?? raw.keycloakId ?? 'me',
		name: raw.username,
		email: raw.email,
		initials: makeInitials(raw.username),
		profileCompleted,
		academicStatus: raw.academicStatus,
		academic: {
			schoolId: school?.id ?? course?.schoolId,
			institution: school?.name ?? INSTITUTIONS[0],
			courseId: raw.courseId,
			course: course?.name ?? '',
			academicYear,
			year: academicYear ? academicYearLabel(academicYear) : '',
			isErasmus: raw.isErasmus ?? false
		}
	};
}

export async function fetchProfile(): Promise<UserProfile> {
	if (isApiConfigured()) {
		const raw = await http.get<ApiUserProfile>('/users/me');
		const mapped = await mapApiUser(raw);
		saveUser(mapped);
		return mapped;
	}

	return getStoredUser() ?? DEFAULT_PROFILE;
}

export async function createProfile(payload: CreateProfilePayload): Promise<UserProfile> {
	if (isApiConfigured()) {
		const raw = await http.post<ApiUserProfile>('/users/me', {
			courseId: payload.courseId,
			academicYear: payload.academicYear,
			isErasmus: payload.isErasmus
		});
		const mapped = await mapApiUser(raw);
		saveUser(mapped);
		return mapped;
	}

	await delay();
	const current = getStoredUser() ?? DEFAULT_PROFILE;
	const updated: UserProfile = {
		...current,
		profileCompleted: true,
		academic: {
			schoolId: payload.schoolId,
			institution: payload.institution ?? current.academic.institution,
			courseId: payload.courseId,
			course: payload.course ?? current.academic.course,
			academicYear: payload.academicYear,
			year: academicYearLabel(payload.academicYear),
			isErasmus: payload.isErasmus
		}
	};
	saveUser(updated);
	return updated;
}

export async function updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
	if (isApiConfigured()) {
		const dto: { courseId?: string; academicYear?: number; isErasmus?: boolean } = {
			isErasmus: payload.academic.isErasmus
		};
		if (payload.academic.courseId) {
			dto.courseId = payload.academic.courseId;
		}
		const yearNum = parseAcademicYear(payload.academic.academicYear ?? payload.academic.year);
		dto.academicYear = yearNum;

		const raw = await http.patch<ApiUserProfile>('/users/me', dto);
		const mapped = await mapApiUser(raw);
		saveUser(mapped);
		return mapped;
	}

	await delay();
	const current = getStoredUser() ?? DEFAULT_PROFILE;
	const name = (payload.name ?? current.name).trim();
	const email = (payload.email ?? current.email).trim();
	const yearNum = parseAcademicYear(payload.academic.academicYear ?? payload.academic.year);

	const updated: UserProfile = {
		...current,
		name,
		email,
		initials: makeInitials(name),
		profileCompleted: true,
		academic: {
			...payload.academic,
			academicYear: yearNum,
			year: academicYearLabel(yearNum)
		}
	};

	saveUser(updated);
	return updated;
}
