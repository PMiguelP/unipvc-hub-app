import { http, isApiConfigured, type PaginatedResponse } from '$lib/http/client';
import { fetchSpaces } from '$lib/services/spaces';

export interface CampusOverview {
	recommendedSpace: {
		id: string;
		name: string;
		subtitle: string;
		occupancy: number;
	} | null;
	stats: {
		averageOccupancy: number;
		marketplaceItems: number;
		noteResources: number;
	};
}

const MOCK_OVERVIEW: CampusOverview = {
	recommendedSpace: {
		id: 'sala-estudo-a2',
		name: 'Sala de Estudo A2',
		subtitle: 'Sala de estudo · piso 2',
		occupancy: 35
	},
	stats: {
		averageOccupancy: 61,
		marketplaceItems: 3,
		noteResources: 2
	}
};

export async function fetchOverview(): Promise<CampusOverview> {
	if (!isApiConfigured()) {
		return MOCK_OVERVIEW;
	}

	const [spacesRes, listingsRes, notesRes, requestsRes] = await Promise.all([
		fetchSpaces({ page: 1, limit: 100 }).catch(() => null),
		http
			.get<PaginatedResponse<unknown>>('/marketplace/listings', { params: { page: 1, limit: 1 } })
			.catch(() => null),
		http
			.get<PaginatedResponse<unknown>>('/notes', { params: { page: 1, limit: 1 } })
			.catch(() => null),
		http
			.get<PaginatedResponse<unknown>>('/note-requests', { params: { page: 1, limit: 1 } })
			.catch(() => null)
	]);
	const spaces = spacesRes?.data ?? [];

	const openSpaces = spaces.filter((s) => s.status !== 'Fechado');
	const sorted = [...(openSpaces.length > 0 ? openSpaces : spaces)].sort((a, b) => {
		const aHas = a.rawOccupancy != null ? 0 : 1;
		const bHas = b.rawOccupancy != null ? 0 : 1;
		if (aHas !== bHas) return aHas - bHas;
		return a.occupancy - b.occupancy;
	});
	const best = sorted[0] ?? null;

	const withOccupancy = spaces.filter((s) => s.rawOccupancy != null);
	const averageOccupancy =
		withOccupancy.length > 0
			? Math.round(withOccupancy.reduce((acc, s) => acc + s.occupancy, 0) / withOccupancy.length)
			: 0;

	return {
		recommendedSpace: best
			? {
					id: best.id,
					name: best.name,
					subtitle: best.subtitle,
					occupancy: best.occupancy
				}
			: null,
		stats: {
			averageOccupancy,
			marketplaceItems: listingsRes?.meta.total ?? 0,
			noteResources: (notesRes?.meta.total ?? 0) + (requestsRes?.meta.total ?? 0)
		}
	};
}
