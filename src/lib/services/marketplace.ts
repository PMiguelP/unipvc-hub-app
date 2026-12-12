import { io, type Socket } from 'socket.io-client';
import { getAuthToken, http, isApiConfigured, type PaginatedResponse } from '$lib/http/client';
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

const STORAGE_KEY = 'unipvchub_marketplace_items';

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
	const kindLabel = raw.kind === 'request' ? 'Pedido' : 'Oferta';

	return {
		id: raw.id ?? raw._id ?? '',
		ownerUsername: raw.owner?.username,
		kind: raw.kind,
		type: API_TO_TYPE[raw.type] ?? 'VENDA',
		category,
		title: raw.title,
		subtitle: [kindLabel, category, conditionLabel].filter(Boolean).join(' · '),
		description: raw.description,
		price: raw.priceCents != null ? raw.priceCents / 100 : null,
		condition: conditionLabel,
		rawCondition: raw.condition,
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

const DEFAULT_MOCK_ITEMS: MarketplaceItem[] = [
	{
		id: 'livro-algoritmos',
		ownerUsername: 'estudante.ei',
		kind: 'offer',
		title: 'Introdução a Algoritmos e Estruturas de Dados',
		subtitle: 'Oferta · Livros · Como novo',
		description:
			'Livro em excelente estado, sem sublinhados nem páginas dobradas. Ideal para as unidades curriculares de Algoritmia e Estruturas de Dados.',
		type: 'VENDA',
		category: 'Livros',
		price: 15,
		condition: 'Como novo',
		rawCondition: 'like-new',
		availability: 'Ativo',
		meetupLocation: 'Publicado por estudante.ei',
		images: [],
		status: 'active'
	},
	{
		id: 'calculadora-casio-991',
		ownerUsername: 'ana.silva',
		kind: 'offer',
		title: 'Calculadora Científica Casio fx-991EX',
		subtitle: 'Oferta · Material académico · Bom estado',
		description:
			'Empresto durante a época de avaliações ou para testes pontuais de Cálculo e Álgebra. Entrego com capa protetora.',
		type: 'EMPRÉSTIMO',
		category: 'Material académico',
		price: null,
		condition: 'Bom estado',
		rawCondition: 'good',
		availability: 'Ativo',
		meetupLocation: 'Publicado por ana.silva',
		images: [],
		status: 'active'
	},
	{
		id: 'bata-laboratorio-m',
		ownerUsername: 'joao.costa',
		kind: 'offer',
		title: 'Bata de Laboratório (Tamanho M)',
		subtitle: 'Oferta · Outro · Bom estado',
		description:
			'Terminei as disciplinas laboratoriais e prefiro doar a quem precise este semestre. Lavada e pronta a usar.',
		type: 'DOAÇÃO',
		category: 'Outro',
		price: null,
		condition: 'Bom estado',
		rawCondition: 'good',
		availability: 'Ativo',
		meetupLocation: 'Publicado por joao.costa',
		images: [],
		status: 'active'
	}
];

function loadMockItems(): MarketplaceItem[] {
	if (typeof window === 'undefined') return DEFAULT_MOCK_ITEMS;
	const raw = window.localStorage.getItem(STORAGE_KEY);
	if (!raw) return DEFAULT_MOCK_ITEMS;
	try {
		const parsed = JSON.parse(raw) as MarketplaceItem[];
		return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MOCK_ITEMS;
	} catch {
		return DEFAULT_MOCK_ITEMS;
	}
}

function saveMockItems(items: MarketplaceItem[]): void {
	if (typeof window === 'undefined') return;
	window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function delay(ms = 200): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchMarketplaceItems(
	params?: MarketplaceFilterParams
): Promise<MarketplaceItem[]> {
	if (isApiConfigured()) {
		const res = await http.get<PaginatedResponse<ApiListing>>('/marketplace/listings', {
			params: {
				page: 1,
				limit: 50,
				search: params?.search?.trim() || undefined,
				kind: params?.kind || undefined,
				category: params?.category ? CATEGORY_TO_API[params.category] : undefined,
				type: params?.type ? TYPE_TO_API[params.type] : undefined
			}
		});
		return res.data.map(mapApiListing);
	}

	const items = loadMockItems();
	const q = (params?.search ?? '').trim().toLowerCase();
	const kind = params?.kind ?? '';
	const category = params?.category ?? '';
	const type = params?.type ?? '';

	return items.filter((item) => {
		if (
			q &&
			!item.title.toLowerCase().includes(q) &&
			!item.subtitle.toLowerCase().includes(q) &&
			!item.description.toLowerCase().includes(q)
		) {
			return false;
		}
		if (kind && item.kind !== kind) return false;
		if (category && item.category !== category) return false;
		if (type && item.type !== type) return false;
		return true;
	});
}

export async function fetchMarketplaceItemById(id: string): Promise<MarketplaceItem> {
	if (isApiConfigured()) {
		const raw = await http.get<ApiListing>(`/marketplace/listings/${id}`);
		return mapApiListing(raw);
	}

	const found = loadMockItems().find((item) => item.id === id);
	if (!found) {
		throw new Error('Artigo não encontrado.');
	}
	return found;
}

export async function createMarketplaceItem(
	payload: CreateMarketplaceItemPayload
): Promise<MarketplaceItem> {
	if (isApiConfigured()) {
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

	await delay();
	const items = loadMockItems();
	const slug = payload.title
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/(^-|-$)/g, '')
		.slice(0, 32);

	const conditionLabel =
		payload.kind === 'offer' && payload.condition ? API_TO_CONDITION[payload.condition] : null;
	const created: MarketplaceItem = {
		id: `${slug || 'artigo'}-${Date.now().toString(36)}`,
		kind: payload.kind,
		title: payload.title.trim(),
		subtitle: [payload.kind === 'request' ? 'Pedido' : 'Oferta', payload.category, conditionLabel]
			.filter(Boolean)
			.join(' · '),
		description: payload.description.trim(),
		type: payload.type,
		category: payload.category,
		price: payload.kind === 'offer' && payload.type === 'VENDA' ? payload.price : null,
		condition: conditionLabel,
		rawCondition: payload.condition ?? null,
		availability: 'Ativo',
		meetupLocation: 'Campus IPVC',
		images: [],
		status: 'active'
	};

	saveMockItems([created, ...items]);
	return created;
}

export async function completeMarketplaceItem(id: string): Promise<void> {
	if (isApiConfigured()) {
		await http.post<void>(`/marketplace/listings/${id}/complete`);
		return;
	}
	await delay();
}

export async function removeMarketplaceItem(id: string): Promise<void> {
	if (isApiConfigured()) {
		await http.delete<void>(`/marketplace/listings/${id}`);
		return;
	}
	await delay();
	saveMockItems(loadMockItems().filter((item) => item.id !== id));
}

export async function fetchMarketplaceImageUrl(imagePath: string): Promise<string> {
	const blob = await http.getBlob(imagePath);
	return URL.createObjectURL(blob);
}

export async function openMarketplaceConversation(listingId: string): Promise<{ id: string }> {
	if (isApiConfigured()) {
		return http.post<{ id: string }>(`/marketplace/listings/${listingId}/conversations`);
	}
	await delay();
	return { id: `mock-conv-${listingId}` };
}

export async function fetchMarketplaceConversations(): Promise<MarketplaceConversation[]> {
	if (isApiConfigured()) {
		const res = await http.get<PaginatedResponse<ApiConversation>>('/marketplace/conversations', {
			params: { page: 1, limit: 50 }
		});
		return res.data.map((c) => ({
			id: c.id ?? c._id ?? '',
			otherUsername: c.otherUsername,
			listing: c.listing,
			updatedAt: c.updated_at
		}));
	}
	return [];
}

export async function fetchConversationMessages(
	conversationId: string
): Promise<MarketplaceMessage[]> {
	if (isApiConfigured()) {
		const res = await http.get<PaginatedResponse<ApiMessage>>(
			`/marketplace/conversations/${conversationId}/messages`,
			{ params: { page: 1, limit: 100 } }
		);
		return res.data.map(mapApiMessage);
	}
	return [];
}

let sharedChatSocket: Socket | null = null;

function getMarketplaceSocket(): Socket | null {
	if (typeof window === 'undefined' || !isApiConfigured()) return null;
	const token = getAuthToken();
	if (!token) return null;

	if (!sharedChatSocket) {
		sharedChatSocket = io('/marketplace', {
			auth: { token },
			transports: ['websocket', 'polling']
		});
	} else {
		sharedChatSocket.auth = { token };
		if (!sharedChatSocket.connected) {
			sharedChatSocket.connect();
		}
	}
	return sharedChatSocket;
}

export function subscribeMarketplaceChat(handlers: {
	onMessage?: (message: MarketplaceMessage) => void;
	onError?: (message: string) => void;
}): () => void {
	const socket = getMarketplaceSocket();
	if (!socket) return () => {};

	const onNew = (raw: ApiMessage) => handlers.onMessage?.(mapApiMessage(raw));
	const onErr = (payload: { message?: string }) =>
		handlers.onError?.(payload?.message ?? 'Não foi possível enviar a mensagem.');

	socket.on('message:new', onNew);
	socket.on('message:error', onErr);

	return () => {
		socket.off('message:new', onNew);
		socket.off('message:error', onErr);
	};
}

export async function sendMarketplaceMessage(
	conversationId: string,
	text: string
): Promise<void> {
	if (!isApiConfigured()) {
		await delay();
		return;
	}

	const socket = getMarketplaceSocket();
	if (!socket) {
		throw new Error('Inicia sessão para enviar mensagens.');
	}

	if (!socket.connected) {
		await new Promise<void>((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error('Chat em tempo real indisponível.')), 5000);
			socket.once('connect', () => {
				clearTimeout(timer);
				resolve();
			});
			socket.once('connect_error', (err) => {
				clearTimeout(timer);
				reject(new Error(err.message || 'Falha na autenticação do chat.'));
			});
		});
	}

	socket.emit('message:send', { conversationId, text: text.trim() });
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

export function formatListingPrice(item: MarketplaceItem): string {
	if (item.kind === 'request') {
		return item.type === 'VENDA' ? 'Procura comprar' : item.type === 'DOAÇÃO' ? 'Pedido' : 'Empréstimo';
	}
	if (item.type === 'VENDA' && item.price !== null) {
		return `${item.price.toFixed(item.price % 1 === 0 ? 0 : 2)} €`;
	}
	if (item.type === 'DOAÇÃO') return 'Gratuito';
	return 'Empréstimo';
}
