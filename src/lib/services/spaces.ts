import { io, type Socket } from 'socket.io-client';
import { getAuthToken, http, isApiConfigured, type PaginatedResponse } from '$lib/http/client';
import type {
	ApiNoiseLevel,
	ApiSpaceStatus,
	ApiWifiQuality,
	NoiseLevel,
	OccupancyStatus,
	Space,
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
	reportedAt?: Partial<Record<'occupancy' | 'noise' | 'wifi' | 'status', string | null>>;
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
	reportedAt?: Partial<Record<'occupancy' | 'noise' | 'wifi' | 'status', string | null>>;
	updated_at?: string;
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

function latestTimestamp(
	reportedAt?: Partial<Record<'occupancy' | 'noise' | 'wifi' | 'status', string | null>>,
	fallback?: string
): string | null {
	const dates = Object.values(reportedAt ?? {})
		.filter((v): v is string => typeof v === 'string' && v.length > 0)
		.map((v) => ({ raw: v, ms: Date.parse(v) }))
		.filter((d) => !Number.isNaN(d.ms))
		.sort((a, b) => b.ms - a.ms);
	if (dates.length > 0) return dates[0].raw;
	return fallback ?? null;
}

export function formatRelativeReport(iso?: string | null): string {
	if (!iso) return 'Sem reportes hoje';
	const ms = Date.parse(iso);
	if (Number.isNaN(ms)) return 'Sem reportes hoje';
	const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60_000));
	if (diffMin < 1) return 'Reportado agora';
	if (diffMin < 60) return `Reportado há ${diffMin} min`;
	const diffHours = Math.floor(diffMin / 60);
	return `Reportado há ${diffHours} h`;
}

type ConditionsUpdateResult =
	| { ok: true; data: SpaceConditionsEvent }
	| { ok: false; error: { statusCode: number; message: string | string[] } };

const SPACE_TYPE_LABELS: Record<SpaceType, string> = {
	library: 'Biblioteca',
	study_room: 'Sala de estudo',
	computer_room: 'Laboratório'
};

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
	const letter = (match?.[1] ?? match?.[2]) as 'A' | 'B' | 'C' | 'D' | undefined;
	return letter ?? 'A';
}

function formatFloor(floor?: number): string {
	if (floor === undefined || floor === null) return 'Piso 0';
	if (floor === 0) return 'R/C';
	return `Piso ${floor}`;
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

function mapApiSpace(raw: ApiSpace): Space {
	const id = raw._id ?? raw.id ?? '';
	const schoolId =
		typeof raw.schoolId === 'string'
			? raw.schoolId
			: (raw.schoolId?._id ?? raw.schoolId?.id ?? undefined);
	const floor = formatFloor(raw.floor);
	const typeLabel = SPACE_TYPE_LABELS[raw.type] ?? 'Espaço';
	const occupancy = raw.occupancy ?? 0;

	return {
		id,
		schoolId,
		type: raw.type,
		building: raw.building,
		imagePath: raw.imagePath,
		name: raw.name,
		subtitle: `${typeLabel} · ${floor.toLowerCase()}`,
		floor,
		block: extractBlock(raw.building),
		occupancy,
		rawOccupancy: raw.occupancy ?? null,
		rawNoise: raw.noise ?? null,
		rawWifi: raw.wifi ?? null,
		rawStatus: raw.status ?? null,
		lastReportedAt: latestTimestamp(raw.reportedAt),
		status: mapOccupancyStatus(raw.occupancy, raw.status),
		noise: mapNoise(raw.noise),
		wifi: mapWifi(raw.wifi),
		tables: deriveTables(id, occupancy)
	};
}

export function applySpaceConditions(space: Space, event: SpaceConditionsEvent): Space {
	const occupancy = event.occupancy ?? 0;
	return {
		...space,
		occupancy,
		rawOccupancy: event.occupancy,
		rawNoise: event.noise,
		rawWifi: event.wifi,
		rawStatus: event.status,
		lastReportedAt: latestTimestamp(event.reportedAt, event.updated_at ?? new Date().toISOString()),
		status: mapOccupancyStatus(event.occupancy, event.status),
		noise: mapNoise(event.noise),
		wifi: mapWifi(event.wifi),
		tables: deriveTables(space.id, occupancy)
	};
}

const MOCK_SPACES: Space[] = [
	{
		id: 'biblioteca-central',
		name: 'Biblioteca Central',
		subtitle: 'Biblioteca · piso 1',
		floor: 'Piso 1',
		block: 'B',
		occupancy: 82,
		rawOccupancy: 82,
		rawNoise: 'medium',
		rawWifi: 'good',
		rawStatus: 'open',
		status: 'Movimentado',
		noise: 'Médio',
		wifi: 'Bom',
		tables: deriveTables('biblioteca-central', 82)
	},
	{
		id: 'sala-estudo-a2',
		name: 'Sala de Estudo A2',
		subtitle: 'Sala de estudo · piso 2',
		floor: 'Piso 2',
		block: 'A',
		occupancy: 35,
		rawOccupancy: 35,
		rawNoise: 'low',
		rawWifi: 'excellent',
		rawStatus: 'open',
		status: 'Tranquilo',
		noise: 'Baixo',
		wifi: 'Excelente',
		tables: deriveTables('sala-estudo-a2', 35)
	},
	{
		id: 'sala-informatica-b1',
		name: 'Sala de Informática B1',
		subtitle: 'Laboratório · piso 1',
		floor: 'Piso 1',
		block: 'C',
		occupancy: 67,
		rawOccupancy: 67,
		rawNoise: 'medium',
		rawWifi: 'medium',
		rawStatus: 'open',
		status: 'Moderado',
		noise: 'Médio',
		wifi: 'Médio',
		tables: deriveTables('sala-informatica-b1', 67)
	}
];

function filterSpacesClientSide(
	spaces: Space[],
	params?: { search?: string; filter?: SpaceFilter; block?: string },
	skipSearch = false
): Space[] {
	const q = (params?.search ?? '').trim().toLowerCase();
	const filter = params?.filter ?? 'todos';
	const block = params?.block ?? '';

	return spaces.filter((space) => {
		if (
			!skipSearch &&
			q &&
			!space.name.toLowerCase().includes(q) &&
			!space.subtitle.toLowerCase().includes(q)
		) {
			return false;
		}
		if (block && space.block !== block) return false;
		if (filter === 'livres' && (space.status === 'Fechado' || space.occupancy >= 50)) return false;
		if (filter === 'silencio' && space.noise !== 'Baixo') return false;
		if (filter === 'wifi' && space.wifi !== 'Excelente' && space.wifi !== 'Bom') return false;
		return true;
	});
}

export async function fetchSpaces(params?: {
	search?: string;
	filter?: SpaceFilter;
	block?: string;
	schoolId?: string;
	type?: SpaceType;
}): Promise<Space[]> {
	if (isApiConfigured()) {
		const res = await http.get<PaginatedResponse<ApiSpace>>('/spaces', {
			params: {
				page: 1,
				limit: 100,
				search: params?.search?.trim() || undefined,
				schoolId: params?.schoolId,
				type: params?.type
			}
		});
		return filterSpacesClientSide(res.data.map(mapApiSpace), params, true);
	}

	return filterSpacesClientSide(MOCK_SPACES, params);
}

export async function fetchSpaceById(id: string): Promise<Space> {
	if (isApiConfigured()) {
		const raw = await http.get<ApiSpace>(`/spaces/${id}`);
		return mapApiSpace(raw);
	}

	const found = MOCK_SPACES.find((s) => s.id === id);
	if (!found) {
		throw new Error('Espaço não encontrado.');
	}
	return found;
}

let sharedSocket: Socket | null = null;

function getSpacesSocket(): Socket | null {
	if (typeof window === 'undefined' || !isApiConfigured()) return null;
	const token = getAuthToken();
	if (!token) return null;

	if (!sharedSocket) {
		sharedSocket = io('/spaces', {
			auth: { token },
			transports: ['websocket', 'polling']
		});
	} else {
		sharedSocket.auth = { token };
		if (!sharedSocket.connected) {
			sharedSocket.connect();
		}
	}
	return sharedSocket;
}

export function subscribeSpacesRealtime(handlers: {
	onConditionsChanged?: (event: SpaceConditionsEvent) => void;
	onDayChanged?: () => void;
}): () => void {
	const socket = getSpacesSocket();
	if (!socket) return () => {};

	const onChanged = (event: SpaceConditionsEvent) => handlers.onConditionsChanged?.(event);
	const onReset = () => handlers.onDayChanged?.();

	socket.on('space:conditionsChanged', onChanged);
	socket.on('spaces:dayChanged', onReset);

	return () => {
		socket.off('space:conditionsChanged', onChanged);
		socket.off('spaces:dayChanged', onReset);
	};
}

export async function updateSpaceConditions(
	payload: SpaceConditionsPayload
): Promise<SpaceConditionsEvent> {
	if (!isApiConfigured()) {
		return {
			spaceId: payload.spaceId,
			occupancy: payload.occupancy ?? null,
			noise: payload.noise ?? null,
			wifi: payload.wifi ?? null,
			status: payload.status ?? null
		};
	}

	const socket = getSpacesSocket();
	if (!socket) {
		throw new Error('Inicia sessão para atualizar as condições do espaço.');
	}

	if (!socket.connected) {
		await new Promise<void>((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error('Ligação em tempo real indisponível.')), 5000);
			socket.once('connect', () => {
				clearTimeout(timer);
				resolve();
			});
			socket.once('connect_error', (err) => {
				clearTimeout(timer);
				reject(new Error(err.message || 'Falha na autenticação em tempo real.'));
			});
		});
	}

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
