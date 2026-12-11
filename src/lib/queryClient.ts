import { QueryClient } from '@tanstack/react-query'

/**
 * In-memory TanStack Query client.
 * Explicitly NOT persisted to localStorage or IndexedDB so personal purchase
 * records and retrieved voucher credentials never touch browser persistent storage.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        if (error instanceof Error && /unauthorized|forbidden|offline/i.test(error.message)) {
          return false
        }
        return failureCount < 1
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
})
