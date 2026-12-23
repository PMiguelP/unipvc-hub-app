import type { MarketplaceConversation } from '$lib/types/domain';

// A API não guarda o que já foi lido, por isso fica guardado neste dispositivo.
interface ReadState {
	since: string;
	conversations: Record<string, string>;
}

let state = $state<ReadState>({ since: '', conversations: {} });

let storageKey = '';

export function loadReadState(userId: string): void {
	storageKey = `unipvchub_lidas_${userId}`;
	const saved = localStorage.getItem(storageKey);
	state = saved ? JSON.parse(saved) : { since: new Date().toISOString(), conversations: {} };
	if (!saved) localStorage.setItem(storageKey, JSON.stringify(state));
}

export function isUnread(conversation: MarketplaceConversation): boolean {
	const readAt = state.conversations[conversation.id] ?? state.since;
	return readAt !== '' && conversation.updatedAt > readAt;
}

export function markAsRead(conversation: MarketplaceConversation): void {
	if (!isUnread(conversation)) return;
	state.conversations[conversation.id] = conversation.updatedAt;
	localStorage.setItem(storageKey, JSON.stringify(state));
}
