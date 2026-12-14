import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // 2 minutes
      gcTime: 1000 * 60 * 15, // 15 minutes
      retry: (failureCount, error) => {
        const err = error as { status?: number; kind?: string } | null;
        const status = err?.status;
        if (
          err?.kind === 'config' ||
          err?.kind === 'network' ||
          err?.kind === 'not_implemented' ||
          err?.kind === 'dev_mock_blocked'
        ) {
          return false;
        }
        if (status === 0 || status === 404 || status === 501) {
          return false;
        }
        if (typeof status === 'number' && status >= 400 && status < 500 && status !== 408 && status !== 429) {
          return false;
        }
        return failureCount < 1;
      },
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
});
