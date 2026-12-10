import { http, isApiConfigured } from '$lib/http/client';
import { ACADEMIC_YEARS, COURSES, INSTITUTIONS } from '$lib/data/academic';
import { getStoredUser, makeInitials, saveUser } from '$lib/services/auth';
import type { AcademicProfile, UserProfile } from '$lib/types/domain';

export interface UpdateProfilePayload {
	name: string;
	email: string;
	academic: AcademicProfile;
}

const DEFAULT_PROFILE: UserProfile = {
	id: 'stu-1',
	name: 'Estudante IPVC',
	email: 'estudante@ipvc.pt',
	initials: 'EI',
	profileCompleted: true,
	academic: {
		institution: INSTITUTIONS[0],
		course: COURSES[0],
		year: ACADEMIC_YEARS[1],
		isErasmus: false
	}
};

function delay(ms = 200): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchProfile(): Promise<UserProfile> {
	if (isApiConfigured()) {
		const user = await http.get<UserProfile>('/profile/me');
		saveUser(user);
		return user;
	}

	return getStoredUser() ?? DEFAULT_PROFILE;
}

export async function updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
	if (isApiConfigured()) {
		const user = await http.put<UserProfile>('/profile/me', payload);
		saveUser(user);
		return user;
	}

	await delay();
	const current = getStoredUser() ?? DEFAULT_PROFILE;
	const name = payload.name.trim();
	const email = payload.email.trim();

	const updated: UserProfile = {
		...current,
		name,
		email,
		initials: makeInitials(name),
		profileCompleted: true,
		academic: payload.academic
	};

	saveUser(updated);
	return updated;
}
