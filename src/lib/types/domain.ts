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

export type SpaceReportDates = Partial<
	Record<'occupancy' | 'noise' | 'wifi' | 'status', string | null>
>;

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
	reportedAt: SpaceReportDates;
	lastReportedAt: string | null;
	status: OccupancyStatus;
	noise: NoiseLevel;
	wifi: WifiQuality;
	tables: SpaceTable[];
}

export type ListingKind = 'offer' | 'request';
export type ApiListingType = 'sale' | 'donation' | 'loan';
export type ApiListingCategory =
	| 'books'
	| 'electronics'
	| 'academic-material'
	| 'furniture'
	| 'other';
export type ApiListingCondition = 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
export type ListingStatus = 'active' | 'completed' | 'removed';

export type ListingType = 'VENDA' | 'DOAÇÃO' | 'EMPRÉSTIMO';
export type ListingCategory =
	| 'Livros'
	| 'Tecnologia'
	| 'Material académico'
	| 'Mobiliário'
	| 'Outro';

export interface MarketplaceItem {
	id: string;
	ownerUsername?: string;
	kind: ListingKind;
	type: ListingType;
	category: ListingCategory;
	title: string;
	subtitle: string;
	description: string;
	price: number | null;
	condition: string | null;
	rawCondition?: ApiListingCondition | null;
	availability: string;
	meetupLocation: string;
	images: string[];
	status?: ListingStatus;
	createdAt?: string;
}

export interface MarketplaceMessage {
	id: string;
	conversationId?: string;
	senderId: string;
	text: string;
	createdAt: string;
}

export interface MarketplaceConversation {
	id: string;
	otherUsername: string;
	listing: { id: string; title: string; status: ListingStatus } | null;
	updatedAt: string;
}

export interface NoteFile {
	id: string;
	name: string;
	format: string;
	mimeType?: string;
	sizeLabel: string;
	url?: string;
}

export type NoteResourceType = 'APONTAMENTOS' | 'SOLICITAÇÃO';

export interface NoteRequest {
	id: string;
	kind: 'note' | 'request';
	authorId?: string;
	subjectId?: string;
	courseId?: string;
	subject: string;
	title: string;
	description: string;
	course: string;
	year: string;
	resourceType: NoteResourceType;
	files: NoteFile[];
	createdAt?: string;
}
