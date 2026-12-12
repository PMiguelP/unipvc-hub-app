export interface School {
	id: string;
	name: string;
	code: string;
	active: boolean;
}

export type CourseDegree = 'CTeSP' | 'Licenciatura' | 'Mestrado' | 'Doutoramento';

export interface Course {
	id: string;
	name: string;
	code: string;
	schoolId: string;
	degree: CourseDegree;
	active: boolean;
}

export interface Subject {
	id: string;
	name: string;
	courseId: string;
	curricularYear: number;
	semester: 1 | 2;
	active: boolean;
}

export type AcademicStatus = 'pending' | 'active' | 'alumni';

export interface AcademicProfile {
	schoolId?: string;
	institution: string;
	courseId?: string;
	course: string;
	academicYear?: number;
	year: string;
	isErasmus: boolean;
}

export interface UserProfile {
	id: string;
	name: string;
	email: string;
	initials: string;
	profileCompleted: boolean;
	academicStatus?: AcademicStatus;
	academic: AcademicProfile;
}

export type SpaceType = 'library' | 'study_room' | 'computer_room';
export type ApiNoiseLevel = 'low' | 'medium' | 'high';
export type ApiWifiQuality = 'poor' | 'medium' | 'good' | 'excellent';
export type ApiSpaceStatus = 'open' | 'closed';

export type NoiseLevel = 'Baixo' | 'Médio' | 'Alto' | 'Sem registo';
export type WifiQuality = 'Fraco' | 'Médio' | 'Bom' | 'Excelente' | 'Sem registo';
export type OccupancyStatus = 'Tranquilo' | 'Moderado' | 'Movimentado' | 'Fechado' | 'Sem dados';

export interface SpaceTable {
	id: string;
	code: string;
	occupied: boolean;
}

export interface Space {
	id: string;
	schoolId?: string;
	type?: SpaceType;
	building?: string;
	imagePath?: string;
	name: string;
	subtitle: string;
	floor: string;
	block: 'A' | 'B' | 'C' | 'D';
	occupancy: number;
	rawOccupancy?: number | null;
	rawNoise?: ApiNoiseLevel | null;
	rawWifi?: ApiWifiQuality | null;
	rawStatus?: ApiSpaceStatus | null;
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
