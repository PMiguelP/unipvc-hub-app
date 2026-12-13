import { QueryClient } from '@tanstack/svelte-query';

export function createAppQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 60_000,
				gcTime: 5 * 60_000,
				retry: 1,
				refetchOnWindowFocus: false
			}
		}
	});
}

export const queryKeys = {
	auth: {
		session: ['auth', 'session'] as const
	},
	academic: {
		schools: ['academic', 'schools'] as const,
		courses: (schoolId?: string) => ['academic', 'courses', schoolId ?? 'all'] as const,
		subjects: (courseId?: string) => ['academic', 'subjects', courseId ?? 'all'] as const
	},
	overview: ['overview'] as const,
	spaces: {
		all: ['spaces'] as const,
		list: (filters?: { search?: string; filter?: string }) => ['spaces', 'list', filters ?? {}] as const,
		detail: (id: string) => ['spaces', 'detail', id] as const,
		floorplan: (id: string) => ['spaces', 'floorplan', id] as const
	},
	marketplace: {
		all: ['marketplace'] as const,
		list: (filters?: { search?: string; kind?: string; category?: string; type?: string }) =>
			['marketplace', 'list', filters ?? {}] as const,
		detail: (id: string) => ['marketplace', 'detail', id] as const,
		conversations: ['marketplace', 'conversations'] as const,
		messages: (conversationId: string) => ['marketplace', 'messages', conversationId] as const
	},
	notes: {
		all: ['notes'] as const,
		list: (filters?: {
			search?: string;
			courseId?: string;
			subjectId?: string;
			resourceType?: string;
		}) => ['notes', 'list', filters ?? {}] as const,
		detail: (id: string, kind?: string) => ['notes', 'detail', id, kind ?? 'auto'] as const,
		requestNotes: (requestId: string) => ['notes', 'requestNotes', requestId] as const
	},
	profile: {
		me: ['profile', 'me'] as const
	}
};
