import { http } from '$lib/http/client';
import {
	academicYearLabel,
	fetchCourseById,
	fetchSchoolById,
	parseAcademicYear
} from '$lib/services/academic';
import { makeInitials, saveUser } from '$lib/services/auth';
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
			institution: school?.name ?? '',
			courseId: raw.courseId,
			course: course?.name ?? '',
			academicYear,
			year: academicYear ? academicYearLabel(academicYear) : '',
			isErasmus: raw.isErasmus ?? false
		}
	};
}

export async function fetchProfile(): Promise<UserProfile> {
	const raw = await http.get<ApiUserProfile>('/users/me');
	const mapped = await mapApiUser(raw);
	saveUser(mapped);
	return mapped;
}

export async function createProfile(payload: CreateProfilePayload): Promise<UserProfile> {
	const raw = await http.post<ApiUserProfile>('/users/me', {
		courseId: payload.courseId,
		academicYear: payload.academicYear,
		isErasmus: payload.isErasmus
	});
	const mapped = await mapApiUser(raw);
	saveUser(mapped);
	return mapped;
}

export async function updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
	const dto: { courseId?: string; academicYear?: number; isErasmus?: boolean } = {
		isErasmus: payload.academic.isErasmus,
		academicYear: parseAcademicYear(payload.academic.academicYear ?? payload.academic.year)
	};
	if (payload.academic.courseId) {
		dto.courseId = payload.academic.courseId;
	}

	const raw = await http.patch<ApiUserProfile>('/users/me', dto);
	const mapped = await mapApiUser(raw);
	saveUser(mapped);
	return mapped;
}
