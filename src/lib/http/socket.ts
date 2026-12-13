import { io, type Socket } from 'socket.io-client';
import { getAuthToken } from '$lib/http/client';

const sockets = new Map<string, Socket>();

export function getNamespaceSocket(namespace: '/spaces' | '/marketplace'): Socket | null {
	if (typeof window === 'undefined') return null;
	const token = getAuthToken();
	if (!token) return null;

	let socket = sockets.get(namespace);
	if (!socket) {
		socket = io(namespace, {
			auth: { token },
			transports: ['websocket', 'polling']
		});
		sockets.set(namespace, socket);
	} else {
		socket.auth = { token };
		if (!socket.connected) {
			socket.connect();
		}
	}
	return socket;
}

export async function ensureSocketConnected(socket: Socket, timeoutMs = 5000): Promise<void> {
	if (socket.connected) return;
	await new Promise<void>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error('Ligação em tempo real indisponível.')), timeoutMs);
		socket.once('connect', () => {
			clearTimeout(timer);
			resolve();
		});
		socket.once('connect_error', (err) => {
			clearTimeout(timer);
			reject(new Error(err.message || 'Falha na autenticação em tempo real.'));
		});
	});
}

export function disconnectAllSockets(): void {
	for (const socket of sockets.values()) {
		socket.disconnect();
	}
	sockets.clear();
}
