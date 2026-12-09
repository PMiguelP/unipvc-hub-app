import { http, isApiConfigured } from '$lib/http/client';
import type { ListingCategory, ListingType, MarketplaceItem } from '$lib/types/domain';

const STORAGE_KEY = 'unipvchub_marketplace_items';

export const LISTING_TYPES: ListingType[] = ['VENDA', 'DOAÇÃO', 'TROCA', 'EMPRÉSTIMO'];
export const LISTING_CATEGORIES: ListingCategory[] = [
	'Livros',
	'Material',
	'Vestuário',
	'Tecnologia'
];

export const ITEM_CONDITIONS = ['Novo', 'Como novo', 'Bom estado', 'Usado'] as const;

export interface MarketplaceFilterParams {
	search?: string;
	category?: ListingCategory | '';
	type?: ListingType | '';
}

export interface CreateMarketplaceItemPayload {
	title: string;
	subtitle?: string;
	description: string;
	type: ListingType;
	category: ListingCategory;
	price: number | null;
	condition: string;
	availability: string;
	meetupLocation: string;
	imageUrl?: string;
}

const DEFAULT_MOCK_ITEMS: MarketplaceItem[] = [
	{
		id: 'livro-algoritmos',
		title: 'Introdução a Algoritmos e Estruturas de Dados',
		subtitle: 'Edição revista · 2.º ano EI',
		description:
			'Livro em excelente estado, sem sublinhados nem páginas dobradas. Ideal para as unidades curriculares de Algoritmia e Estruturas de Dados.',
		type: 'VENDA',
		category: 'Livros',
		price: 15,
		condition: 'Como novo',
		availability: 'Imediata',
		meetupLocation: 'Biblioteca Central · Piso 1'
	},
	{
		id: 'calculadora-casio-991',
		title: 'Calculadora Científica Casio fx-991EX',
		subtitle: 'Empréstimo para época de exames',
		description:
			'Empresto durante a época de avaliações ou para testes pontuais de Cálculo e Álgebra. Entrego com capa protetora.',
		type: 'EMPRÉSTIMO',
		category: 'Material',
		price: null,
		condition: 'Bom estado',
		availability: 'Dias úteis, 09h–18h',
		meetupLocation: 'Sala de Estudo A2'
	},
	{
		id: 'bata-laboratorio-m',
		title: 'Bata de Laboratório (Tamanho M)',
		subtitle: 'Algodão branco · pouco uso',
		description:
			'Terminei as disciplinas laboratoriais e prefiro doar a quem precise este semestre. Lavada e pronta a usar.',
		type: 'DOAÇÃO',
		category: 'Vestuário',
		price: null,
		condition: 'Bom estado',
		availability: 'A combinar',
		meetupLocation: 'Átrio do Bloco B'
	},
	{
		id: 'hub-usbc-hdmi',
		title: 'Adaptador USB-C para HDMI + 3x USB',
		subtitle: 'Troco por rato ergonómico ou suporte portátil',
		description:
			'Hub metálico compatível com portátil e tablet, usado apenas num projeto de grupo. Procuro trocar por acessório de secretária.',
		type: 'TROCA',
		category: 'Tecnologia',
		price: null,
		condition: 'Como novo',
		availability: 'Imediata',
		meetupLocation: 'Sala de Informática B1'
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
		return http.get<MarketplaceItem[]>('/marketplace', {
			params: {
				search: params?.search,
				category: params?.category,
				type: params?.type
			}
		});
	}

	const items = loadMockItems();
	const q = (params?.search ?? '').trim().toLowerCase();
	const category = params?.category ?? '';
	const type = params?.type ?? '';

	return items.filter((item) => {
		if (
			q &&
			!item.title.toLowerCase().includes(q) &&
			!item.subtitle.toLowerCase().includes(q) &&
			!item.description.toLowerCase().includes(q) &&
			!item.meetupLocation.toLowerCase().includes(q)
		) {
			return false;
		}
		if (category && item.category !== category) return false;
		if (type && item.type !== type) return false;
		return true;
	});
}

export async function fetchMarketplaceItemById(id: string): Promise<MarketplaceItem> {
	if (isApiConfigured()) {
		return http.get<MarketplaceItem>(`/marketplace/${id}`);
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
		return http.post<MarketplaceItem>('/marketplace', payload);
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

	const created: MarketplaceItem = {
		id: `${slug || 'artigo'}-${Date.now().toString(36)}`,
		title: payload.title.trim(),
		subtitle: payload.subtitle?.trim() || `${payload.category} · ${payload.condition}`,
		description: payload.description.trim(),
		type: payload.type,
		category: payload.category,
		price: payload.type === 'VENDA' ? payload.price : null,
		condition: payload.condition,
		availability: payload.availability.trim() || 'A combinar',
		meetupLocation: payload.meetupLocation.trim(),
		imageUrl: payload.imageUrl?.trim() || undefined
	};

	saveMockItems([created, ...items]);
	return created;
}

export async function contactSeller(itemId: string, message: string): Promise<{ ok: boolean }> {
	if (isApiConfigured()) {
		return http.post<{ ok: boolean }>(`/marketplace/${itemId}/contact`, { message });
	}

	await delay();
	return { ok: true };
}

export function listingTypeBadgeClass(type: ListingType): string {
	switch (type) {
		case 'VENDA':
			return 'bg-yellow/15 text-yellow border-yellow/30';
		case 'DOAÇÃO':
			return 'bg-success/15 text-success border-success/30';
		case 'TROCA':
			return 'bg-info/15 text-info border-info/30';
		case 'EMPRÉSTIMO':
			return 'bg-amber/15 text-amber border-amber/30';
	}
}

export function formatListingPrice(item: MarketplaceItem): string {
	if (item.type === 'VENDA' && item.price !== null) {
		return `${item.price.toFixed(item.price % 1 === 0 ? 0 : 2)} €`;
	}
	if (item.type === 'DOAÇÃO') return 'Gratuito';
	if (item.type === 'TROCA') return 'Troca';
	return 'Empréstimo';
}
