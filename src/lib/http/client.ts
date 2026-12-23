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

export interface PaginationMeta {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
}

export interface PaginatedResponse<T> {
	data: T[];
	meta: PaginationMeta;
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
	if (typeof window !== 'undefined') {
		const stored = window.localStorage.getItem(TOKEN_STORAGE_KEY);
		if (stored) return stored;
	}
	const devToken = (import.meta.env.VITE_DEV_TOKEN ?? '').trim();
	return devToken || null;
}

export function setAuthToken(token: string | null): void {
	if (typeof window === 'undefined') return;
	if (token) {
		window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
	} else {
		window.localStorage.removeItem(TOKEN_STORAGE_KEY);
	}
}

export function buildApiUrl(path: string, params?: RequestOptions['params']): string {
	const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
	const cleanPath = path.startsWith('/') ? path : `/${path}`;
	const url = new URL(
		`${base}${cleanPath}`,
		typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
	);

	if (params) {
		for (const [key, value] of Object.entries(params)) {
			if (value !== undefined && value !== '') {
				url.searchParams.set(key, String(value));
			}
		}
	}

	return base && /^https?:\/\//i.test(base) ? url.toString() : `${url.pathname}${url.search}`;
}

function extractErrorMessage(payload: unknown, fallback: string): string {
	if (typeof payload === 'object' && payload !== null && 'message' in payload) {
		const msg = (payload as { message: unknown }).message;
		if (Array.isArray(msg)) {
			return msg.map(String).join(' ');
		}
		if (typeof msg === 'string' && msg.trim()) {
			return msg;
		}
	}
	return fallback || 'Erro no pedido HTTP';
}

function prepareRequest(options: RequestOptions): { headers: Headers; body: BodyInit | undefined } {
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

	return { headers, body };
}

async function request<T>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
	const { headers, body } = prepareRequest(options);
	const response = await fetch(buildApiUrl(path, options.params), {
		method,
		headers,
		body,
		signal: options.signal
	});

	if (response.status === 204) {
		return undefined as T;
	}

	const contentType = response.headers.get('content-type') ?? '';
	const isJson = contentType.includes('application/json');
	const payload = isJson
		? await response.json().catch(() => null)
		: await response.text().catch(() => '');

	if (!response.ok) {
		throw new HttpError(response.status, extractErrorMessage(payload, response.statusText), payload);
	}

	return payload as T;
}

async function requestBlob(
	method: 'GET' | 'POST',
	path: string,
	options: RequestOptions = {}
): Promise<Blob> {
	const { headers, body } = prepareRequest(options);
	const response = await fetch(buildApiUrl(path, options.params), {
		method,
		headers,
		body,
		signal: options.signal
	});

	if (!response.ok) {
		const contentType = response.headers.get('content-type') ?? '';
		const payload = contentType.includes('application/json')
			? await response.json().catch(() => null)
			: await response.text().catch(() => '');
		throw new HttpError(response.status, extractErrorMessage(payload, response.statusText), payload);
	}

	return response.blob();
}

export async function fetchAllPages<T>(
	path: string,
	params?: RequestOptions['params']
): Promise<T[]> {
	const items: T[] = [];
	let page = 1;
	let totalPages = 1;
	do {
		const res = await http.get<PaginatedResponse<T>>(path, {
			params: { ...params, page, limit: 100 }
		});
		items.push(...res.data);
		totalPages = res.meta.totalPages;
		page += 1;
	} while (page <= totalPages);
	return items;
}

export const http = {
	get: <T>(path: string, options?: Omit<RequestOptions, 'body'>) => request<T>('GET', path, options),
	post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
		request<T>('POST', path, { ...options, body }),
	put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
		request<T>('PUT', path, { ...options, body }),
	patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
		request<T>('PATCH', path, { ...options, body }),
	delete: <T>(path: string, options?: Omit<RequestOptions, 'body'>) =>
		request<T>('DELETE', path, options),
	getBlob: (path: string, options?: Omit<RequestOptions, 'body'>) =>
		requestBlob('GET', path, options),
	postBlob: (path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
		requestBlob('POST', path, { ...options, body })
};
