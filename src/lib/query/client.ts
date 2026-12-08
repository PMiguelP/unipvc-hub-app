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
	overview: ['overview'] as const,
	spaces: {
		all: ['spaces'] as const,
		list: (filters?: { search?: string; filter?: string }) => ['spaces', 'list', filters ?? {}] as const,
		detail: (id: string) => ['spaces', 'detail', id] as const,
		floorplan: (id: string) => ['spaces', 'floorplan', id] as const
	},
	marketplace: {
		all: ['marketplace'] as const,
		list: (filters?: { search?: string; category?: string; type?: string }) =>
			['marketplace', 'list', filters ?? {}] as const,
		detail: (id: string) => ['marketplace', 'detail', id] as const
	},
	notes: {
		all: ['notes'] as const,
		list: (filters?: { search?: string; course?: string; year?: string }) =>
			['notes', 'list', filters ?? {}] as const,
		detail: (id: string) => ['notes', 'detail', id] as const
	},
	profile: {
		me: ['profile', 'me'] as const
	}
};
