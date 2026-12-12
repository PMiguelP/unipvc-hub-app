import { HttpError, http, isApiConfigured, setAuthToken } from '$lib/http/client';
import type { AcademicProfile, UserProfile } from '$lib/types/domain';

const USER_STORAGE_KEY = 'unipvchub_user';
const ID_TOKEN_KEY = 'unipvchub_id_token';
const REFRESH_TOKEN_KEY = 'unipvchub_refresh_token';
const PKCE_VERIFIER_KEY = 'unipvchub_pkce_verifier';
const PKCE_STATE_KEY = 'unipvchub_pkce_state';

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

interface KeycloakTokenResponse {
	access_token: string;
	refresh_token?: string;
	id_token?: string;
	expires_in?: number;
}

function getKeycloakConfig(): { issuer: string; clientId: string; redirectUri: string } | null {
	const issuer = (import.meta.env.VITE_KEYCLOAK_ISSUER ?? '').trim().replace(/\/+$/, '');
	const clientId = (import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? '').trim();
	if (!issuer || !clientId) return null;

	const customRedirect = (import.meta.env.VITE_KEYCLOAK_REDIRECT_URI ?? '').trim();
	const redirectUri =
		customRedirect ||
		(typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '');

	return { issuer, clientId, redirectUri };
}

export function isKeycloakConfigured(): boolean {
	return getKeycloakConfig() !== null;
}

function toBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomString(byteLength = 32): string {
	const bytes = new Uint8Array(byteLength);
	crypto.getRandomValues(bytes);
	return toBase64Url(bytes);
}

async function computeCodeChallenge(verifier: string): Promise<string> {
	const data = new TextEncoder().encode(verifier);
	const digest = await crypto.subtle.digest('SHA-256', data);
	return toBase64Url(new Uint8Array(digest));
}

export async function startKeycloakLogin(options?: { registration?: boolean }): Promise<void> {
	const cfg = getKeycloakConfig();
	if (!cfg || typeof window === 'undefined') {
		throw new Error('Autenticação Keycloak não está configurada.');
	}

	const verifier = generateRandomString(48);
	const challenge = await computeCodeChallenge(verifier);
	const state = generateRandomString(24);

	window.sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
	window.sessionStorage.setItem(PKCE_STATE_KEY, state);

	const authUrl = new URL(`${cfg.issuer}/protocol/openid-connect/auth`);
	authUrl.searchParams.set('client_id', cfg.clientId);
	authUrl.searchParams.set('redirect_uri', cfg.redirectUri);
	authUrl.searchParams.set('response_type', 'code');
	authUrl.searchParams.set('scope', 'openid profile email');
	authUrl.searchParams.set('code_challenge', challenge);
	authUrl.searchParams.set('code_challenge_method', 'S256');
	authUrl.searchParams.set('state', state);
	if (options?.registration) {
		authUrl.searchParams.set('kc_action', 'register');
	}

	window.location.assign(authUrl.toString());
}

export async function handleKeycloakCallback(
	params: URLSearchParams
): Promise<{ profileCompleted: boolean }> {
	const cfg = getKeycloakConfig();
	if (!cfg || typeof window === 'undefined') {
		throw new Error('Autenticação Keycloak não está configurada.');
	}

	const errParam = params.get('error');
	if (errParam) {
		throw new Error(params.get('error_description') || `Erro de autenticação (${errParam}).`);
	}

	const code = params.get('code');
	const state = params.get('state');
	const expectedState = window.sessionStorage.getItem(PKCE_STATE_KEY);
	const verifier = window.sessionStorage.getItem(PKCE_VERIFIER_KEY);

	window.sessionStorage.removeItem(PKCE_STATE_KEY);
	window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);

	if (!code || !verifier || !state || state !== expectedState) {
		throw new Error('Sessão de autenticação inválida ou expirada. Tenta entrar novamente.');
	}

	const body = new URLSearchParams({
		grant_type: 'authorization_code',
		client_id: cfg.clientId,
		code,
		redirect_uri: cfg.redirectUri,
		code_verifier: verifier
	});

	const tokenRes = await fetch(`${cfg.issuer}/protocol/openid-connect/token`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: body.toString()
	});

	if (!tokenRes.ok) {
		throw new Error('Não foi possível concluir a troca de credenciais no Keycloak.');
	}

	const tokens = (await tokenRes.json()) as KeycloakTokenResponse;
	if (!tokens.access_token) {
		throw new Error('Token de acesso em falta na resposta do Keycloak.');
	}

	setAuthToken(tokens.access_token);
	if (tokens.id_token) window.localStorage.setItem(ID_TOKEN_KEY, tokens.id_token);
	if (tokens.refresh_token) window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);

	if (!isApiConfigured()) {
		return { profileCompleted: true };
	}

	try {
		const raw = await http.get<{
			courseId?: string;
			academicYear?: number;
			isErasmus?: boolean;
		}>('/users/me');
		const completed = Boolean(
			raw.courseId &&
				typeof raw.academicYear === 'number' &&
				raw.academicYear >= 1 &&
				raw.academicYear <= 6 &&
				typeof raw.isErasmus === 'boolean'
		);
		return { profileCompleted: completed };
	} catch (err) {
		if (err instanceof HttpError && err.status === 404) {
			return { profileCompleted: false };
		}
		throw err;
	}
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

export async function requestPasswordRecovery(_payload: RecoveryPayload): Promise<{ ok: boolean }> {
	await delay();
	return { ok: true };
}

export async function resetPassword(payload: ResetPasswordPayload): Promise<{ ok: boolean }> {
	await delay();
	if (payload.logoutOtherDevices) {
		setAuthToken(null);
	}
	return { ok: true };
}

export async function completeAcademicProfile(academic: AcademicProfile): Promise<UserProfile> {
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
	const cfg = getKeycloakConfig();
	const idToken =
		typeof window !== 'undefined' ? window.localStorage.getItem(ID_TOKEN_KEY) : null;

	setAuthToken(null);
	saveUser(null);
	if (typeof window !== 'undefined') {
		window.localStorage.removeItem(ID_TOKEN_KEY);
		window.localStorage.removeItem(REFRESH_TOKEN_KEY);
	}

	if (cfg && idToken && typeof window !== 'undefined') {
		const logoutUrl = new URL(`${cfg.issuer}/protocol/openid-connect/logout`);
		logoutUrl.searchParams.set('id_token_hint', idToken);
		logoutUrl.searchParams.set('post_logout_redirect_uri', `${window.location.origin}/login`);
		window.location.assign(logoutUrl.toString());
	}
}
