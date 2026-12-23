import type { QueryClient } from '@tanstack/svelte-query';
import { fetchAllPages, http } from '$lib/http/client';
import { ensureSocketConnected, getNamespaceSocket } from '$lib/http/socket';
import { queryKeys } from '$lib/query/client';
import type {
	ApiNoiseLevel,
	ApiSpaceStatus,
	ApiWifiQuality,
	NoiseLevel,
	OccupancyStatus,
	Space,
	SpaceReportDates,
	SpaceTable,
	SpaceType,
	WifiQuality
} from '$lib/types/domain';

export type SpaceFilter = 'todos' | 'livres' | 'silencio' | 'wifi';

interface ApiSpace {
	_id?: string;
	id?: string;
	name: string;
	schoolId?: string | { _id?: string; id?: string };
	building?: string;
	floor?: number;
	imagePath?: string;
	type: SpaceType;
	occupancy?: number | null;
	noise?: ApiNoiseLevel | null;
	wifi?: ApiWifiQuality | null;
	status?: ApiSpaceStatus | null;
	reportedAt?: SpaceReportDates;
	active?: boolean;
}

export interface SpaceConditionsPayload {
	spaceId: string;
	occupancy?: number;
	noise?: ApiNoiseLevel;
	wifi?: ApiWifiQuality;
	status?: ApiSpaceStatus;
}

export interface SpaceConditionsEvent {
	spaceId: string;
	occupancy: number | null;
	noise: ApiNoiseLevel | null;
	wifi: ApiWifiQuality | null;
	status: ApiSpaceStatus | null;
	reportedAt?: SpaceReportDates;
}

export interface QuickReaction {
	id: string;
	label: string;
	hint?: string;
	payload: Omit<SpaceConditionsPayload, 'spaceId'>;
}

export const QUICK_OCCUPANCY_REACTIONS: QuickReaction[] = [
	{ id: 'empty', label: 'Vazia', hint: '10%', payload: { occupancy: 10, status: 'open' } },
	{ id: 'calm', label: 'Tranquila', hint: '35%', payload: { occupancy: 35, status: 'open' } },
	{ id: 'moderate', label: 'Moderada', hint: '60%', payload: { occupancy: 60, status: 'open' } },
	{ id: 'crowded', label: 'Lotada', hint: '90%', payload: { occupancy: 90, status: 'open' } }
];

export const QUICK_CONDITION_REACTIONS: QuickReaction[] = [
	{ id: 'noise-low', label: 'Silêncio', payload: { noise: 'low' } },
	{ id: 'noise-high', label: 'Barulho', payload: { noise: 'high' } },
	{ id: 'wifi-good', label: 'Wi-Fi forte', payload: { wifi: 'excellent' } },
	{ id: 'wifi-poor', label: 'Wi-Fi fraco', payload: { wifi: 'poor' } },
	{ id: 'status-open', label: 'Aberto', payload: { status: 'open' } },
	{ id: 'status-closed', label: 'Fechado', payload: { status: 'closed' } }
];

type ConditionsUpdateResult =
	| { ok: true; data: SpaceConditionsEvent }
	| { ok: false; error: { statusCode: number; message: string | string[] } };

const SPACE_TYPE_LABELS: Record<SpaceType, string> = {
	library: 'Biblioteca',
	study_room: 'Sala de estudo',
	computer_room: 'Laboratório'
};

function latestTimestamp(reportedAt: SpaceReportDates): string | null {
	const dates = Object.values(reportedAt).filter((date) => date != null);
	return dates.sort().at(-1) ?? null;
}

export function formatRelativeReport(iso?: string | null): string {
	if (!iso) return 'Sem reportes hoje';
	const ms = Date.parse(iso);
	if (Number.isNaN(ms)) return 'Sem reportes hoje';
	const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60_000));
	if (diffMin < 1) return 'Reportado agora';
	if (diffMin < 60) return `Reportado há ${diffMin} min`;
	return `Reportado há ${Math.floor(diffMin / 60)} h`;
}

function mapNoise(noise?: ApiNoiseLevel | null): NoiseLevel {
	if (noise === 'low') return 'Baixo';
	if (noise === 'medium') return 'Médio';
	if (noise === 'high') return 'Alto';
	return 'Sem registo';
}

function mapWifi(wifi?: ApiWifiQuality | null): WifiQuality {
	if (wifi === 'poor') return 'Fraco';
	if (wifi === 'medium') return 'Médio';
	if (wifi === 'good') return 'Bom';
	if (wifi === 'excellent') return 'Excelente';
	return 'Sem registo';
}

function mapOccupancyStatus(
	occupancy?: number | null,
	spaceStatus?: ApiSpaceStatus | null
): OccupancyStatus {
	if (spaceStatus === 'closed') return 'Fechado';
	if (occupancy == null) return 'Sem dados';
	if (occupancy < 45) return 'Tranquilo';
	if (occupancy < 75) return 'Moderado';
	return 'Movimentado';
}

function extractBlock(building?: string): 'A' | 'B' | 'C' | 'D' {
	const match = building?.toUpperCase().match(/\b([ABCD])\b|([ABCD])$/);
	return ((match?.[1] ?? match?.[2]) as 'A' | 'B' | 'C' | 'D' | undefined) ?? 'A';
}

function formatFloor(floor?: number): string {
	if (floor === undefined || floor === null) return 'Piso 0';
	return floor === 0 ? 'R/C' : `Piso ${floor}`;
}

function deriveTables(id: string, occupancy: number): SpaceTable[] {
	const total = 6;
	const occupiedCount = Math.round((Math.max(0, Math.min(100, occupancy)) / 100) * total);
	return Array.from({ length: total }, (_, idx) => ({
		id: `${id}-t-${idx + 1}`,
		code: String(idx + 1).padStart(2, '0'),
		occupied: idx < occupiedCount
	}));
}

type SpaceConditions = Pick<ApiSpace, 'occupancy' | 'noise' | 'wifi' | 'status' | 'reportedAt'>;

function mapConditions(id: string, raw: SpaceConditions) {
	const occupancy = raw.occupancy ?? 0;
	const reportedAt = raw.reportedAt ?? {};
	return {
		occupancy,
		rawOccupancy: raw.occupancy ?? null,
		rawNoise: raw.noise ?? null,
		rawWifi: raw.wifi ?? null,
		rawStatus: raw.status ?? null,
		reportedAt,
		lastReportedAt: latestTimestamp(reportedAt),
		status: mapOccupancyStatus(raw.occupancy, raw.status),
		noise: mapNoise(raw.noise),
		wifi: mapWifi(raw.wifi),
		tables: deriveTables(id, occupancy)
	};
}

function mapApiSpace(raw: ApiSpace): Space {
	const id = raw._id ?? raw.id ?? '';
	const floor = formatFloor(raw.floor);
	const typeLabel = SPACE_TYPE_LABELS[raw.type] ?? 'Espaço';

	return {
		id,
		schoolId: typeof raw.schoolId === 'string' ? raw.schoolId : (raw.schoolId?._id ?? raw.schoolId?.id),
		type: raw.type,
		building: raw.building,
		imagePath: raw.imagePath,
		name: raw.name,
		subtitle: `${typeLabel} · ${floor.toLowerCase()}`,
		floor,
		block: extractBlock(raw.building),
		...mapConditions(id, raw)
	};
}

function applySpaceConditions(space: Space, event: SpaceConditionsEvent): Space {
	const isNewer = (field: keyof SpaceReportDates) =>
		(event.reportedAt?.[field] ?? '') >= (space.reportedAt[field] ?? '');
	const reportedAt = { ...space.reportedAt };
	for (const field of ['occupancy', 'noise', 'wifi', 'status'] as const) {
		if (isNewer(field)) reportedAt[field] = event.reportedAt?.[field];
	}

	return {
		...space,
		...mapConditions(space.id, {
			occupancy: isNewer('occupancy') ? event.occupancy : space.rawOccupancy,
			noise: isNewer('noise') ? event.noise : space.rawNoise,
			wifi: isNewer('wifi') ? event.wifi : space.rawWifi,
			status: isNewer('status') ? event.status : space.rawStatus,
			reportedAt
		})
	};
}

export function updateCachedSpace(queryClient: QueryClient, event: SpaceConditionsEvent): void {
	queryClient.setQueryData<Space>(queryKeys.spaces.detail(event.spaceId), (space) =>
		space ? applySpaceConditions(space, event) : space
	);
	queryClient.setQueryData<Space[]>(queryKeys.spaces.list, (spaces) =>
		spaces?.map((space) => (space.id === event.spaceId ? applySpaceConditions(space, event) : space))
	);
}

function normalizeText(value: string): string {
	return value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();
}

export function filterSpaces(
	spaces: Space[],
	{ search, filter, block }: { search: string; filter: SpaceFilter; block: string }
): Space[] {
	const term = normalizeText(search.trim());

	return spaces.filter((space) => {
		if (term && !normalizeText(`${space.name} ${space.building ?? ''}`).includes(term)) return false;
		if (block && space.block !== block) return false;
		if (filter === 'livres') {
			return space.status !== 'Fechado' && space.rawOccupancy != null && space.occupancy < 50;
		}
		if (filter === 'silencio') return space.noise === 'Baixo';
		if (filter === 'wifi') return space.wifi === 'Excelente' || space.wifi === 'Bom';
		return true;
	});
}

export function averageOccupancy(spaces: Space[]): string {
	const reported = spaces.filter((space) => space.rawOccupancy != null);
	if (reported.length === 0) return '—';
	const total = reported.reduce((sum, space) => sum + space.occupancy, 0);
	return `${Math.round(total / reported.length)}%`;
}

export function formatOccupancy(space: Space): string {
	if (space.rawOccupancy != null) return `${space.occupancy}% ocupado`;
	return space.lastReportedAt ? 'Ocupação por reportar' : 'Sem reportes hoje';
}

export async function fetchSpaces(): Promise<Space[]> {
	const spaces = await fetchAllPages<ApiSpace>('/spaces');
	return spaces.map(mapApiSpace);
}

export async function fetchSpaceById(id: string): Promise<Space> {
	const raw = await http.get<ApiSpace>(`/spaces/${id}`);
	return mapApiSpace(raw);
}

export function subscribeSpacesRealtime(handlers: {
	onConditionsChanged: (event: SpaceConditionsEvent) => void;
	onReload: () => void;
}): () => void {
	const socket = getNamespaceSocket('/spaces');
	if (!socket) return () => {};

	const { onConditionsChanged, onReload } = handlers;
	socket.on('space:conditionsChanged', onConditionsChanged);
	socket.on('spaces:dayChanged', onReload);
	socket.on('connect', onReload);

	return () => {
		socket.off('space:conditionsChanged', onConditionsChanged);
		socket.off('spaces:dayChanged', onReload);
		socket.off('connect', onReload);
	};
}

export async function updateSpaceConditions(
	payload: SpaceConditionsPayload
): Promise<SpaceConditionsEvent> {
	const socket = getNamespaceSocket('/spaces');
	if (!socket) {
		throw new Error('Inicia sessão para atualizar as condições do espaço.');
	}

	await ensureSocketConnected(socket);

	return new Promise<SpaceConditionsEvent>((resolve, reject) => {
		socket
			.timeout(5000)
			.emit('space:updateConditions', payload, (err: Error | null, res?: ConditionsUpdateResult) => {
				if (err) {
					reject(new Error('Sem resposta do servidor ao atualizar condições.'));
					return;
				}
				if (!res || !res.ok) {
					const msg = res?.error?.message;
					reject(
						new Error(
							Array.isArray(msg)
								? msg.join(' ')
								: (msg ?? 'Não foi possível atualizar as condições do espaço.')
						)
					);
					return;
				}
				resolve(res.data);
			});
	});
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
	if (status === 'Fechado') {
		return {
			badge: 'bg-danger/15 text-danger border-danger/30',
			bar: 'bg-danger',
			text: 'text-danger'
		};
	}
	if (status === 'Sem dados') {
		return {
			badge: 'bg-gray-2/40 text-text-muted border-gray-2',
			bar: 'bg-gray-3',
			text: 'text-text-muted'
		};
	}
	return {
		badge: 'bg-amber/15 text-amber border-amber/30',
		bar: 'bg-amber',
		text: 'text-amber'
	};
}
