import type { Handle } from '@sveltejs/kit';

const API_TARGET = (import.meta.env.VITE_API_TARGET || 'http://localhost:3000').replace(/\/+$/, '');
const REQUEST_HEADERS = ['accept', 'authorization', 'content-type'];
const RESPONSE_HEADERS = ['content-type', 'content-disposition', 'content-security-policy'];

function pickHeaders(source: Headers, names: string[]): Headers {
	const headers = new Headers();
	for (const name of names) {
		const value = source.get(name);
		if (value) headers.set(name, value);
	}
	return headers;
}

// A API não tem CORS, por isso os pedidos do browser passam por /api.
export const handle: Handle = async ({ event, resolve }) => {
	const { pathname, search } = event.url;
	if (!pathname.startsWith('/api/')) return resolve(event);

	const { method, headers, body, signal } = event.request;
	try {
		const response = await fetch(`${API_TARGET}${pathname.slice('/api'.length)}${search}`, {
			method,
			headers: pickHeaders(headers, REQUEST_HEADERS),
			body,
			signal,
			duplex: 'half'
		} as RequestInit);
		return new Response(response.body, {
			status: response.status,
			headers: pickHeaders(response.headers, RESPONSE_HEADERS)
		});
	} catch {
		return Response.json(
			{ message: 'O servidor não está disponível. Tenta novamente dentro de momentos.' },
			{ status: 502 }
		);
	}
};
