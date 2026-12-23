const TOKEN_KEY = 'unipvchub_token';
const REFRESH_TOKEN_KEY = 'unipvchub_refresh_token';
const ID_TOKEN_KEY = 'unipvchub_id_token';
export const USER_KEY = 'unipvchub_user';
const REFRESH_MARGIN_MS = 30_000;

export interface SessionTokens {
	access_token: string;
	refresh_token?: string;
	id_token?: string;
}

let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let pendingRefresh: Promise<string | null> | null = null;
let onTokenRenewed: () => void = () => {};

export function getKeycloakConfig(): { issuer: string; clientId: string } | null {
	const issuer = (import.meta.env.VITE_KEYCLOAK_ISSUER ?? '').trim().replace(/\/+$/, '');
	const clientId = (import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? '').trim();
	return issuer && clientId ? { issuer, clientId } : null;
}

export function getAuthToken(): string | null {
	if (typeof window === 'undefined') return null;
	return localStorage.getItem(TOKEN_KEY) || (import.meta.env.VITE_DEV_TOKEN ?? '').trim() || null;
}

export function getIdToken(): string | null {
	return localStorage.getItem(ID_TOKEN_KEY);
}

export function saveSession(tokens: SessionTokens): void {
	localStorage.setItem(TOKEN_KEY, tokens.access_token);
	if (tokens.refresh_token) localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
	if (tokens.id_token) localStorage.setItem(ID_TOKEN_KEY, tokens.id_token);
	scheduleRefresh();
}

export function clearSession(): void {
	clearTimeout(refreshTimer);
	for (const key of [TOKEN_KEY, REFRESH_TOKEN_KEY, ID_TOKEN_KEY, USER_KEY]) {
		localStorage.removeItem(key);
	}
}

export function expireSession(): void {
	clearSession();
	window.location.assign('/login?sessao=expirada');
}

export function startSession(handler: () => void): void {
	onTokenRenewed = handler;
	scheduleRefresh();
	// Outro separador pode renovar a sessão primeiro.
	window.addEventListener('storage', (event) => {
		if (event.key === TOKEN_KEY && event.newValue) {
			scheduleRefresh();
			onTokenRenewed();
		}
	});
}

function millisecondsLeft(token: string): number {
	try {
		const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
		const { exp } = JSON.parse(atob(payload)) as { exp: number };
		return exp * 1000 - Date.now();
	} catch {
		return 0;
	}
}

function scheduleRefresh(): void {
	clearTimeout(refreshTimer);
	const token = getAuthToken();
	if (!token || !localStorage.getItem(REFRESH_TOKEN_KEY)) return;
	const delay = Math.max(1_000, millisecondsLeft(token) - REFRESH_MARGIN_MS / 2);
	refreshTimer = setTimeout(() => void getFreshToken().catch(() => {}), delay);
}

export async function getFreshToken(): Promise<string | null> {
	const token = getAuthToken();
	if (!token || millisecondsLeft(token) > REFRESH_MARGIN_MS) return token;
	pendingRefresh ??= refreshToken(token).finally(() => {
		pendingRefresh = null;
	});
	return pendingRefresh;
}

async function refreshToken(currentToken: string): Promise<string | null> {
	const config = getKeycloakConfig();
	const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
	if (!config || !refreshToken) return currentToken;

	const response = await fetch(`${config.issuer}/protocol/openid-connect/token`, {
		method: 'POST',
		body: new URLSearchParams({
			grant_type: 'refresh_token',
			client_id: config.clientId,
			refresh_token: refreshToken
		})
	});
	if (response.status === 400 || response.status === 401) {
		expireSession();
		return null;
	}
	if (!response.ok) throw new Error('Não foi possível renovar a sessão. Tenta novamente.');

	const tokens = (await response.json()) as SessionTokens;
	saveSession(tokens);
	onTokenRenewed();
	return tokens.access_token;
}
