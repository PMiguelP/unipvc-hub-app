import { HttpError, http } from '$lib/http/client';
import {
	clearSession,
	getIdToken,
	getKeycloakConfig,
	saveSession,
	type SessionTokens,
	USER_KEY
} from '$lib/http/session';
import { disconnectAllSockets } from '$lib/http/socket';
import type { UserProfile } from '$lib/types/domain';

const PKCE_VERIFIER_KEY = 'unipvchub_pkce_verifier';
const PKCE_STATE_KEY = 'unipvchub_pkce_state';

function getRedirectUri(): string {
	const custom = (import.meta.env.VITE_KEYCLOAK_REDIRECT_URI ?? '').trim();
	return custom || `${window.location.origin}/auth/callback`;
}

export function isKeycloakConfigured(): boolean {
	return getKeycloakConfig() !== null;
}

export function getKeycloakAccountUrl(): string | null {
	const cfg = getKeycloakConfig();
	return cfg ? `${cfg.issuer}/account` : null;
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
	authUrl.searchParams.set('redirect_uri', getRedirectUri());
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
		redirect_uri: getRedirectUri(),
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

	const tokens = (await tokenRes.json()) as SessionTokens;
	if (!tokens.access_token) {
		throw new Error('Token de acesso em falta na resposta do Keycloak.');
	}

	saveSession(tokens);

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

export function saveUser(user: UserProfile): void {
	window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getStoredUser(): UserProfile | null {
	if (typeof window === 'undefined') return null;
	const raw = window.localStorage.getItem(USER_KEY);
	if (!raw) return null;
	try {
		return JSON.parse(raw) as UserProfile;
	} catch {
		return null;
	}
}

export function logout(): void {
	const cfg = getKeycloakConfig();
	const idToken = getIdToken();

	disconnectAllSockets();
	clearSession();

	if (cfg && idToken) {
		const logoutUrl = new URL(`${cfg.issuer}/protocol/openid-connect/logout`);
		logoutUrl.searchParams.set('id_token_hint', idToken);
		logoutUrl.searchParams.set('post_logout_redirect_uri', `${window.location.origin}/login`);
		window.location.assign(logoutUrl.toString());
	}
}
