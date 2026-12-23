import { io, type Socket } from 'socket.io-client';
import { getAuthToken, getFreshToken } from '$lib/http/session';

const SOCKET_URL = (import.meta.env.VITE_API_TARGET || 'http://localhost:3000').replace(/\/+$/, '');
const sockets = new Map<string, Socket>();

export function getNamespaceSocket(namespace: '/spaces' | '/marketplace'): Socket | null {
	if (typeof window === 'undefined' || !getAuthToken()) return null;

	let socket = sockets.get(namespace);
	if (!socket) {
		socket = io(`${SOCKET_URL}${namespace}`, {
			auth: (send) => {
				getFreshToken()
					.catch(() => getAuthToken())
					.then((token) => send({ token }));
			},
			transports: ['websocket']
		});
		sockets.set(namespace, socket);
	} else if (!socket.active) {
		socket.connect();
	}
	return socket;
}

export async function ensureSocketConnected(socket: Socket, timeoutMs = 5000): Promise<void> {
	if (socket.connected) return;
	await new Promise<void>((resolve, reject) => {
		const finish = (error?: Error) => {
			clearTimeout(timer);
			socket.off('connect', onConnect);
			socket.off('connect_error', onError);
			if (error) reject(error);
			else resolve();
		};
		const onConnect = () => finish();
		const onError = (error: Error) =>
			finish(new Error(error.message || 'Falha na autenticação em tempo real.'));
		const timer = setTimeout(
			() => finish(new Error('Ligação em tempo real indisponível.')),
			timeoutMs
		);
		socket.on('connect', onConnect);
		socket.on('connect_error', onError);
	});
}

// A API valida o token usado na ligação, por isso é preciso ligar de novo quando muda.
export function reconnectAllSockets(): void {
	for (const socket of sockets.values()) {
		socket.disconnect().connect();
	}
}

export function disconnectAllSockets(): void {
	for (const socket of sockets.values()) {
		socket.disconnect();
	}
	sockets.clear();
}
