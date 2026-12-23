import { http } from '$lib/http/client';
import {
	academicYearLabel,
	fetchCourseById,
	fetchSchoolById
} from '$lib/services/academic';
import { makeInitials, saveUser } from '$lib/services/auth';
import type { AcademicStatus, UserProfile } from '$lib/types/domain';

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

export interface ProfilePayload {
	courseId: string;
	academicYear: number;
	isErasmus: boolean;
}

async function mapApiUser(raw: ApiUserProfile): Promise<UserProfile> {
	const course = raw.courseId ? await fetchCourseById(raw.courseId) : null;
	const school = course?.schoolId ? await fetchSchoolById(course.schoolId) : null;
	const academicYear = raw.academicYear;

	return {
		id: raw._id ?? raw.id ?? raw.keycloakId ?? 'me',
		name: raw.username,
		email: raw.email,
		initials: makeInitials(raw.username),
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

async function storeProfile(raw: ApiUserProfile): Promise<UserProfile> {
	const user = await mapApiUser(raw);
	saveUser(user);
	return user;
}

export async function fetchProfile(): Promise<UserProfile> {
	return storeProfile(await http.get<ApiUserProfile>('/users/me'));
}

export async function createProfile(payload: ProfilePayload): Promise<UserProfile> {
	return storeProfile(await http.post<ApiUserProfile>('/users/me', payload));
}

export async function updateProfile(payload: ProfilePayload): Promise<UserProfile> {
	return storeProfile(await http.patch<ApiUserProfile>('/users/me', payload));
}
