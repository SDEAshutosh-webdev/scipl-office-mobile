import { useSyncStore } from '@/engines/sync/sync.service';

export function useNetworkStatus(): { isOnline: boolean } {
  const isOnline = useSyncStore((s) => s.isOnline);
  return { isOnline };
}
