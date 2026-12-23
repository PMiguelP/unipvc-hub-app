import { http, type PaginatedResponse } from '$lib/http/client';
import { averageOccupancy, fetchSpaces } from '$lib/services/spaces';
import type { Space } from '$lib/types/domain';

export interface CampusOverview {
	recommendedSpace: Space | null;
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

	const [recommendedSpace = null] = spaces
		.filter((space) => space.status !== 'Fechado' && space.rawOccupancy != null)
		.sort((a, b) => a.occupancy - b.occupancy);

	return {
		recommendedSpace,
		stats: {
			averageOccupancy: averageOccupancy(spaces),
			marketplaceItems: listingsRes?.meta.total ?? 0,
			noteResources: (notesRes?.meta.total ?? 0) + (requestsRes?.meta.total ?? 0)
		}
	};
}
