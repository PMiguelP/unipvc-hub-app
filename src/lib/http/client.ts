export class HttpError extends Error {
	status: number;
	data: unknown;

	constructor(status: number, message: string, data?: unknown) {
		super(message);
		this.name = 'HttpError';
		this.status = status;
		this.data = data;
	}
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
	params?: Record<string, string | number | boolean | undefined>;
	headers?: Record<string, string>;
	body?: unknown;
	signal?: AbortSignal;
}

const TOKEN_STORAGE_KEY = 'unipvchub_token';

export function getAuthToken(): string | null {
	if (typeof window === 'undefined') return null;
	return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string | null): void {
	if (typeof window === 'undefined') return;
	if (token) {
		window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
	} else {
		window.localStorage.removeItem(TOKEN_STORAGE_KEY);
	}
}

export function isApiConfigured(): boolean {
	return Boolean(import.meta.env.VITE_API_URL);
}

function buildUrl(path: string, params?: RequestOptions['params']): string {
	const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
	const cleanPath = path.startsWith('/') ? path : `/${path}`;
	const url = new URL(`${base}${cleanPath}`, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');

	if (params) {
		for (const [key, value] of Object.entries(params)) {
			if (value !== undefined && value !== '') {
				url.searchParams.set(key, String(value));
			}
		}
	}

	return base ? url.toString() : `${url.pathname}${url.search}`;
}

async function request<T>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
	const headers = new Headers(options.headers);
	const token = getAuthToken();

	if (token && !headers.has('Authorization')) {
		headers.set('Authorization', `Bearer ${token}`);
	}

	let body: BodyInit | undefined;
	if (options.body instanceof FormData) {
		body = options.body;
	} else if (options.body !== undefined) {
		headers.set('Content-Type', 'application/json');
		body = JSON.stringify(options.body);
	}

	const response = await fetch(buildUrl(path, options.params), {
		method,
		headers,
		body,
		signal: options.signal
	});

	const contentType = response.headers.get('content-type') ?? '';
	const isJson = contentType.includes('application/json');
	const payload = isJson ? await response.json().catch(() => null) : await response.text().catch(() => '');

	if (!response.ok) {
		const message =
			typeof payload === 'object' && payload !== null && 'message' in payload
				? String((payload as { message: unknown }).message)
				: response.statusText || 'Erro no pedido HTTP';
		throw new HttpError(response.status, message, payload);
	}

	return payload as T;
}

export const http = {
	get: <T>(path: string, options?: Omit<RequestOptions, 'body'>) => request<T>('GET', path, options),
	post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
		request<T>('POST', path, { ...options, body }),
	put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
		request<T>('PUT', path, { ...options, body }),
	patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
		request<T>('PATCH', path, { ...options, body }),
	delete: <T>(path: string, options?: Omit<RequestOptions, 'body'>) => request<T>('DELETE', path, options)
};
