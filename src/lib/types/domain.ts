export interface AcademicProfile {
	institution: string;
	course: string;
	year: string;
	isErasmus: boolean;
}

export interface UserProfile {
	id: string;
	name: string;
	email: string;
	initials: string;
	profileCompleted: boolean;
	academic: AcademicProfile;
}

export type NoiseLevel = 'Baixo' | 'Médio' | 'Alto';
export type WifiQuality = 'Médio' | 'Bom' | 'Excelente';
export type OccupancyStatus = 'Tranquilo' | 'Moderado' | 'Movimentado';

export interface SpaceTable {
	id: string;
	code: string;
	occupied: boolean;
}

export interface Space {
	id: string;
	name: string;
	subtitle: string;
	floor: string;
	block: 'A' | 'B' | 'C' | 'D';
	occupancy: number;
	status: OccupancyStatus;
	noise: NoiseLevel;
	wifi: WifiQuality;
	tables: SpaceTable[];
}

export type ListingType = 'VENDA' | 'DOAÇÃO' | 'TROCA' | 'EMPRÉSTIMO';
export type ListingCategory = 'Livros' | 'Material' | 'Vestuário' | 'Tecnologia';

export interface MarketplaceItem {
	id: string;
	title: string;
	subtitle: string;
	description: string;
	type: ListingType;
	category: ListingCategory;
	price: number | null;
	condition: string;
	availability: string;
	meetupLocation: string;
	imageUrl?: string;
}

export interface NoteFile {
	id: string;
	name: string;
	format: string;
	sizeLabel: string;
	url?: string;
}

export type NoteResourceType = 'APONTAMENTOS' | 'RESUMO' | 'FICHAS' | 'SOLICITAÇÃO';

export interface NoteRequest {
	id: string;
	subject: string;
	title: string;
	course: string;
	year: string;
	resourceType: NoteResourceType;
	files: NoteFile[];
}
