import { http, isApiConfigured, setAuthToken } from '$lib/http/client';
import type { AcademicProfile, UserProfile } from '$lib/types/domain';

const USER_STORAGE_KEY = 'unipvchub_user';

export interface LoginPayload {
	email: string;
	password: string;
}

export interface RegisterPayload {
	name: string;
	email: string;
	password: string;
}

export interface RecoveryPayload {
	identifier: string;
}

export interface ResetPasswordPayload {
	token?: string;
	password: string;
	logoutOtherDevices: boolean;
}

export interface AuthResponse {
	token: string;
	user: UserProfile;
}

export function makeInitials(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return 'EU';
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function saveUser(user: UserProfile | null): void {
	if (typeof window === 'undefined') return;
	if (user) {
		window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
	} else {
		window.localStorage.removeItem(USER_STORAGE_KEY);
	}
}

export function getStoredUser(): UserProfile | null {
	if (typeof window === 'undefined') return null;
	const raw = window.localStorage.getItem(USER_STORAGE_KEY);
	if (!raw) return null;
	try {
		return JSON.parse(raw) as UserProfile;
	} catch {
		return null;
	}
}

function delay(ms = 250): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function login(payload: LoginPayload): Promise<AuthResponse> {
	if (isApiConfigured()) {
		const res = await http.post<AuthResponse>('/auth/login', payload);
		setAuthToken(res.token);
		saveUser(res.user);
		return res;
	}

	await delay();
	const existing = getStoredUser();
	const user: UserProfile =
		existing && existing.email.toLowerCase() === payload.email.toLowerCase()
			? existing
			: {
					id: 'stu-1',
					name: payload.email.split('@')[0].replace(/[._-]+/g, ' '),
					email: payload.email.trim(),
					initials: makeInitials(payload.email.split('@')[0]),
					profileCompleted: false,
					academic: {
						institution: 'Instituto Politécnico de Viana do Castelo',
						course: 'Engenharia Informática',
						year: '2.º ano',
						isErasmus: false
					}
				};

	const token = `mock-token-${Date.now()}`;
	setAuthToken(token);
	saveUser(user);
	return { token, user };
}

export async function register(payload: RegisterPayload): Promise<AuthResponse> {
	if (isApiConfigured()) {
		const res = await http.post<AuthResponse>('/auth/register', payload);
		setAuthToken(res.token);
		saveUser(res.user);
		return res;
	}

	await delay();
	const user: UserProfile = {
		id: `stu-${Date.now()}`,
		name: payload.name.trim(),
		email: payload.email.trim(),
		initials: makeInitials(payload.name),
		profileCompleted: false,
		academic: {
			institution: 'Instituto Politécnico de Viana do Castelo',
			course: 'Engenharia Informática',
			year: '2.º ano',
			isErasmus: false
		}
	};

	const token = `mock-token-${Date.now()}`;
	setAuthToken(token);
	saveUser(user);
	return { token, user };
}

export async function requestPasswordRecovery(payload: RecoveryPayload): Promise<{ ok: boolean }> {
	if (isApiConfigured()) {
		return http.post<{ ok: boolean }>('/auth/forgot-password', payload);
	}

	await delay();
	return { ok: true };
}

export async function resetPassword(payload: ResetPasswordPayload): Promise<{ ok: boolean }> {
	if (isApiConfigured()) {
		return http.post<{ ok: boolean }>('/auth/reset-password', payload);
	}

	await delay();
	if (payload.logoutOtherDevices) {
		setAuthToken(null);
	}
	return { ok: true };
}

export async function completeAcademicProfile(academic: AcademicProfile): Promise<UserProfile> {
	if (isApiConfigured()) {
		const user = await http.put<UserProfile>('/profile/academic', academic);
		saveUser(user);
		return user;
	}

	await delay();
	const current = getStoredUser() ?? {
		id: 'stu-1',
		name: 'Estudante IPVC',
		email: 'estudante@unipvc.pt',
		initials: 'EU',
		profileCompleted: false,
		academic
	};

	const updated: UserProfile = {
		...current,
		academic,
		profileCompleted: true
	};
	saveUser(updated);
	return updated;
}

export function logout(): void {
	setAuthToken(null);
	saveUser(null);
}
