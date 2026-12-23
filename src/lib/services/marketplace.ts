import { infiniteQueryOptions } from '@tanstack/svelte-query';
import { http, type PaginatedResponse } from '$lib/http/client';
import { ensureSocketConnected, getNamespaceSocket } from '$lib/http/socket';
import { queryKeys } from '$lib/query/client';
import type {
	ApiListingCategory,
	ApiListingCondition,
	ApiListingType,
	ListingCategory,
	ListingKind,
	ListingStatus,
	ListingType,
	MarketplaceConversation,
	MarketplaceItem,
	MarketplaceMessage
} from '$lib/types/domain';

export const LISTING_TYPES: ListingType[] = ['VENDA', 'DOAÇÃO', 'EMPRÉSTIMO'];
export const LISTING_CATEGORIES: ListingCategory[] = [
	'Livros',
	'Tecnologia',
	'Material académico',
	'Mobiliário',
	'Outro'
];

export const ITEM_CONDITIONS: { value: ApiListingCondition; label: string }[] = [
	{ value: 'new', label: 'Novo' },
	{ value: 'like-new', label: 'Como novo' },
	{ value: 'good', label: 'Bom estado' },
	{ value: 'fair', label: 'Razoável' },
	{ value: 'needs-repair', label: 'Para reparar' }
];

interface ApiListing {
	id?: string;
	_id?: string;
	owner?: { username: string };
	kind: ListingKind;
	type: ApiListingType;
	title: string;
	description: string;
	category: ApiListingCategory;
	condition: ApiListingCondition | null;
	priceCents: number | null;
	images?: string[];
	status?: ListingStatus;
	created_at?: string;
}

interface ApiConversation {
	id?: string;
	_id?: string;
	otherUsername: string;
	listing: { id: string; title: string; status: ListingStatus } | null;
	updated_at: string;
}

interface ApiMessage {
	id?: string;
	_id?: string;
	conversationId?: string;
	senderId: string;
	text: string;
	created_at: string;
}

const TYPE_TO_API: Record<ListingType, ApiListingType> = {
	VENDA: 'sale',
	DOAÇÃO: 'donation',
	EMPRÉSTIMO: 'loan'
};

const API_TO_TYPE: Record<ApiListingType, ListingType> = {
	sale: 'VENDA',
	donation: 'DOAÇÃO',
	loan: 'EMPRÉSTIMO'
};

const CATEGORY_TO_API: Record<ListingCategory, ApiListingCategory> = {
	Livros: 'books',
	Tecnologia: 'electronics',
	'Material académico': 'academic-material',
	Mobiliário: 'furniture',
	Outro: 'other'
};

const API_TO_CATEGORY: Record<ApiListingCategory, ListingCategory> = {
	books: 'Livros',
	electronics: 'Tecnologia',
	'academic-material': 'Material académico',
	furniture: 'Mobiliário',
	other: 'Outro'
};

const API_TO_CONDITION: Record<ApiListingCondition, string> = {
	new: 'Novo',
	'like-new': 'Como novo',
	good: 'Bom estado',
	fair: 'Razoável',
	'needs-repair': 'Para reparar'
};

export interface MarketplaceFilterParams {
	page?: number;
	limit?: number;
	search?: string;
	kind?: ListingKind | '';
	category?: ListingCategory | '';
	type?: ListingType | '';
}

export interface CreateMarketplaceItemPayload {
	kind: ListingKind;
	type: ListingType;
	category: ListingCategory;
	title: string;
	description: string;
	price: number | null;
	condition?: ApiListingCondition;
	images?: File[];
}

function mapApiListing(raw: ApiListing): MarketplaceItem {
	const conditionLabel = raw.condition ? (API_TO_CONDITION[raw.condition] ?? raw.condition) : null;
	const category = API_TO_CATEGORY[raw.category] ?? 'Outro';

	return {
		id: raw.id ?? raw._id ?? '',
		ownerUsername: raw.owner?.username,
		kind: raw.kind,
		type: API_TO_TYPE[raw.type] ?? 'VENDA',
		category,
		title: raw.title,
		subtitle: [category, conditionLabel].filter(Boolean).join(' · '),
		description: raw.description,
		price: raw.priceCents != null ? raw.priceCents / 100 : null,
		condition: conditionLabel,
		availability: raw.status === 'completed' ? 'Concluído' : 'Ativo',
		meetupLocation: raw.owner?.username ? `Publicado por ${raw.owner.username}` : 'Campus IPVC',
		images: raw.images ?? [],
		status: raw.status ?? 'active',
		createdAt: raw.created_at
	};
}

function mapApiMessage(raw: ApiMessage): MarketplaceMessage {
	return {
		id: raw.id ?? raw._id ?? '',
		conversationId: raw.conversationId,
		senderId: raw.senderId,
		text: raw.text,
		createdAt: raw.created_at
	};
}

export async function fetchMarketplaceItems(
	params?: MarketplaceFilterParams
): Promise<PaginatedResponse<MarketplaceItem>> {
	const res = await http.get<PaginatedResponse<ApiListing>>('/marketplace/listings', {
		params: {
			page: params?.page ?? 1,
			limit: params?.limit ?? 20,
			search: params?.search?.trim() || undefined,
			kind: params?.kind || undefined,
			category: params?.category ? CATEGORY_TO_API[params.category] : undefined,
			type: params?.type ? TYPE_TO_API[params.type] : undefined
		}
	});
	return { data: res.data.map(mapApiListing), meta: res.meta };
}

export async function fetchMarketplaceItemById(id: string): Promise<MarketplaceItem> {
	const raw = await http.get<ApiListing>(`/marketplace/listings/${id}`);
	return mapApiListing(raw);
}

export async function createMarketplaceItem(
	payload: CreateMarketplaceItemPayload
): Promise<MarketplaceItem> {
	const formData = new FormData();
	formData.append('kind', payload.kind);
	formData.append('type', TYPE_TO_API[payload.type]);
	formData.append('title', payload.title.trim());
	formData.append('description', payload.description.trim());
	formData.append('category', CATEGORY_TO_API[payload.category]);

	if (payload.kind === 'offer') {
		if (payload.condition) {
			formData.append('condition', payload.condition);
		}
		if (payload.type === 'VENDA' && payload.price != null) {
			formData.append('priceCents', String(Math.round(payload.price * 100)));
		}
		for (const file of (payload.images ?? []).slice(0, 3)) {
			formData.append('images', file);
		}
	}

	const raw = await http.post<ApiListing>('/marketplace/listings', formData);
	return mapApiListing(raw);
}

export async function completeMarketplaceItem(id: string): Promise<void> {
	await http.post<void>(`/marketplace/listings/${id}/complete`);
}

export async function removeMarketplaceItem(id: string): Promise<void> {
	await http.delete<void>(`/marketplace/listings/${id}`);
}

export async function fetchMarketplaceImageUrl(imagePath: string): Promise<string> {
	const blob = await http.getBlob(imagePath);
	return URL.createObjectURL(blob);
}

export async function openMarketplaceConversation(listingId: string): Promise<{ id: string }> {
	return http.post<{ id: string }>(`/marketplace/listings/${listingId}/conversations`);
}

function mapApiConversation(raw: ApiConversation): MarketplaceConversation {
	return {
		id: raw.id ?? raw._id ?? '',
		otherUsername: raw.otherUsername,
		listing: raw.listing,
		updatedAt: raw.updated_at
	};
}

export async function fetchMarketplaceConversations(
	page = 1,
	limit = 20
): Promise<PaginatedResponse<MarketplaceConversation>> {
	const res = await http.get<PaginatedResponse<ApiConversation>>('/marketplace/conversations', {
		params: { page, limit }
	});
	return { data: res.data.map(mapApiConversation), meta: res.meta };
}

export const conversationsQueryOptions = infiniteQueryOptions({
	queryKey: queryKeys.marketplace.conversations,
	initialPageParam: 1,
	queryFn: ({ pageParam }) => fetchMarketplaceConversations(pageParam, 20),
	getNextPageParam: (last) =>
		last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined
});

export async function fetchMarketplaceConversationById(
	id: string
): Promise<MarketplaceConversation> {
	return mapApiConversation(await http.get<ApiConversation>(`/marketplace/conversations/${id}`));
}

export async function fetchConversationMessages(
	conversationId: string,
	page = 1,
	limit = 30
): Promise<PaginatedResponse<MarketplaceMessage>> {
	const res = await http.get<PaginatedResponse<ApiMessage>>(
		`/marketplace/conversations/${conversationId}/messages`,
		{ params: { page, limit } }
	);
	return { data: res.data.map(mapApiMessage), meta: res.meta };
}

export function subscribeMarketplaceChat(handlers: {
	onMessage: (message: MarketplaceMessage) => void;
	onReload: () => void;
}): () => void {
	const socket = getNamespaceSocket('/marketplace');
	if (!socket) return () => {};

	const { onReload } = handlers;
	const onNew = (raw: ApiMessage) => handlers.onMessage(mapApiMessage(raw));
	socket.on('message:new', onNew);
	socket.on('connect', onReload);

	return () => {
		socket.off('message:new', onNew);
		socket.off('connect', onReload);
	};
}

export async function sendMarketplaceMessage(conversationId: string, text: string): Promise<void> {
	const socket = getNamespaceSocket('/marketplace');
	if (!socket) {
		throw new Error('Inicia sessão para enviar mensagens.');
	}

	await ensureSocketConnected(socket);

	// A API não confirma o envio: a mensagem guardada volta em message:new.
	await new Promise<void>((resolve, reject) => {
		const finish = (error?: string) => {
			clearTimeout(timer);
			socket.off('message:new', onNew);
			socket.off('message:error', onError);
			if (error) reject(new Error(error));
			else resolve();
		};
		const onNew = (message: ApiMessage) => {
			if (message.conversationId === conversationId && message.text === text) finish();
		};
		const onError = (payload: { message?: string }) =>
			finish(payload?.message ?? 'Não foi possível enviar a mensagem.');
		const timer = setTimeout(
			() => finish('Sem resposta do servidor. Confirma o histórico antes de repetir.'),
			5000
		);
		socket.on('message:new', onNew);
		socket.on('message:error', onError);
		socket.emit('message:send', { conversationId, text });
	});
}

export function listingTypeBadgeClass(type: ListingType): string {
	switch (type) {
		case 'VENDA':
			return 'bg-yellow/15 text-yellow border-yellow/30';
		case 'DOAÇÃO':
			return 'bg-success/15 text-success border-success/30';
		case 'EMPRÉSTIMO':
			return 'bg-amber/15 text-amber border-amber/30';
	}
}

export function listingKindLabel(kind: ListingKind): string {
	return kind === 'request' ? 'PROCURO' : 'OFEREÇO';
}

export function listingKindBadgeClass(kind: ListingKind): string {
	return kind === 'request' ? 'bg-info text-white border-info' : 'bg-yellow text-bg-deep border-yellow';
}

export function listingTypeLabel(type: ListingType, kind: ListingKind): string {
	return type === 'VENDA' && kind === 'request' ? 'COMPRA' : type;
}

export function formatListingPrice(item: MarketplaceItem): string {
	if (item.kind === 'request') {
		if (item.type === 'VENDA') return 'Quer comprar';
		return item.type === 'DOAÇÃO' ? 'Procura doação' : 'Pede emprestado';
	}
	if (item.type === 'VENDA' && item.price !== null) {
		return item.price.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
	}
	if (item.type === 'DOAÇÃO') return 'Gratuito';
	return 'Empréstimo';
}
