import { http, type PaginatedResponse } from '$lib/http/client';
import { averageOccupancy, fetchSpaces } from '$lib/services/spaces';

export interface CampusOverview {
	recommendedSpace: {
		id: string;
		name: string;
		subtitle: string;
		occupancy: number;
	} | null;
	stats: {
		averageOccupancy: string;
		marketplaceItems: number;
		noteResources: number;
	};
}

export async function fetchOverview(): Promise<CampusOverview> {
	const [spaces, listingsRes, notesRes, requestsRes] = await Promise.all([
		fetchSpaces().catch(() => []),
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

	const openSpaces = spaces.filter((s) => s.status !== 'Fechado');
	const sorted = [...(openSpaces.length > 0 ? openSpaces : spaces)].sort((a, b) => {
		const aHas = a.rawOccupancy != null ? 0 : 1;
		const bHas = b.rawOccupancy != null ? 0 : 1;
		if (aHas !== bHas) return aHas - bHas;
		return a.occupancy - b.occupancy;
	});
	const best = sorted[0] ?? null;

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
			averageOccupancy: averageOccupancy(spaces),
			marketplaceItems: listingsRes?.meta.total ?? 0,
			noteResources: (notesRes?.meta.total ?? 0) + (requestsRes?.meta.total ?? 0)
		}
	};
}
