import { http, isApiConfigured } from '$lib/http/client';
import type { OccupancyStatus, Space } from '$lib/types/domain';

export type SpaceFilter = 'todos' | 'livres' | 'silencio' | 'wifi';

const MOCK_SPACES: Space[] = [
	{
		id: 'biblioteca-central',
		name: 'Biblioteca Central',
		subtitle: 'Biblioteca · piso 1',
		floor: 'Piso 1',
		block: 'B',
		occupancy: 82,
		status: 'Movimentado',
		noise: 'Médio',
		wifi: 'Bom',
		tables: [
			{ id: 'bc-1', code: '01', occupied: true },
			{ id: 'bc-2', code: '02', occupied: true },
			{ id: 'bc-3', code: '03', occupied: true },
			{ id: 'bc-4', code: '04', occupied: true },
			{ id: 'bc-5', code: '05', occupied: true },
			{ id: 'bc-6', code: '06', occupied: false }
		]
	},
	{
		id: 'sala-estudo-a2',
		name: 'Sala de Estudo A2',
		subtitle: 'Sala de estudo · piso 2',
		floor: 'Piso 2',
		block: 'A',
		occupancy: 35,
		status: 'Tranquilo',
		noise: 'Baixo',
		wifi: 'Excelente',
		tables: [
			{ id: 'a2-1', code: '01', occupied: false },
			{ id: 'a2-2', code: '02', occupied: true },
			{ id: 'a2-3', code: '03', occupied: false },
			{ id: 'a2-4', code: '04', occupied: false },
			{ id: 'a2-5', code: '05', occupied: true },
			{ id: 'a2-6', code: '06', occupied: false }
		]
	},
	{
		id: 'sala-informatica-b1',
		name: 'Sala de Informática B1',
		subtitle: 'Laboratório · piso 1',
		floor: 'Piso 1',
		block: 'C',
		occupancy: 67,
		status: 'Moderado',
		noise: 'Médio',
		wifi: 'Médio',
		tables: [
			{ id: 'b1-1', code: '01', occupied: true },
			{ id: 'b1-2', code: '02', occupied: true },
			{ id: 'b1-3', code: '03', occupied: false },
			{ id: 'b1-4', code: '04', occupied: true },
			{ id: 'b1-5', code: '05', occupied: true },
			{ id: 'b1-6', code: '06', occupied: false }
		]
	}
];

export async function fetchSpaces(params?: {
	search?: string;
	filter?: SpaceFilter;
	block?: string;
}): Promise<Space[]> {
	if (isApiConfigured()) {
		return http.get<Space[]>('/spaces', { params });
	}

	const q = (params?.search ?? '').trim().toLowerCase();
	const filter = params?.filter ?? 'todos';
	const block = params?.block ?? '';

	return MOCK_SPACES.filter((space) => {
		if (q && !space.name.toLowerCase().includes(q) && !space.subtitle.toLowerCase().includes(q)) {
			return false;
		}
		if (block && space.block !== block) return false;
		if (filter === 'livres' && space.occupancy >= 50) return false;
		if (filter === 'silencio' && space.noise !== 'Baixo') return false;
		if (filter === 'wifi' && space.wifi !== 'Excelente' && space.wifi !== 'Bom') return false;
		return true;
	});
}

export async function fetchSpaceById(id: string): Promise<Space> {
	if (isApiConfigured()) {
		return http.get<Space>(`/spaces/${id}`);
	}

	const found = MOCK_SPACES.find((s) => s.id === id);
	if (!found) {
		throw new Error('Espaço não encontrado.');
	}
	return found;
}

export function statusColorClass(status: OccupancyStatus): {
	badge: string;
	bar: string;
	text: string;
} {
	if (status === 'Tranquilo') {
		return {
			badge: 'bg-success/15 text-success border-success/30',
			bar: 'bg-success',
			text: 'text-success'
		};
	}
	if (status === 'Moderado') {
		return {
			badge: 'bg-yellow/15 text-yellow border-yellow/30',
			bar: 'bg-yellow',
			text: 'text-yellow'
		};
	}
	return {
		badge: 'bg-amber/15 text-amber border-amber/30',
		bar: 'bg-amber',
		text: 'text-amber'
	};
}
