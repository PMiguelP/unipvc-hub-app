import { http, isApiConfigured } from '$lib/http/client';

export interface CampusOverview {
	recommendedSpace: {
		id: string;
		name: string;
		subtitle: string;
		occupancy: number;
	};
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
		marketplaceItems: 4,
		noteResources: 3
	}
};

export async function fetchOverview(): Promise<CampusOverview> {
	if (isApiConfigured()) {
		return http.get<CampusOverview>('/overview');
	}
	return MOCK_OVERVIEW;
}
