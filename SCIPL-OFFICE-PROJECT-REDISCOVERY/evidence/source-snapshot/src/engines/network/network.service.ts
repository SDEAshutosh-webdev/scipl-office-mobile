import { NetworkState, NetworkStateListener } from './network.types';
import { syncService } from '@/engines/sync/sync.service';

class NetworkService {
  private currentState: NetworkState = {
    isConnected: true,
    isInternetReachable: true,
    type: 'wifi',
  };

  private listeners: Set<NetworkStateListener> = new Set();

  public getState(): NetworkState {
    return { ...this.currentState };
  }

  public subscribe(listener: NetworkStateListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.currentState });
    return () => this.listeners.delete(listener);
  }

  public setConnectionState(isConnected: boolean, isReachable: boolean = true): void {
    const changed =
      this.currentState.isConnected !== isConnected ||
      this.currentState.isInternetReachable !== isReachable;

    this.currentState = {
      ...this.currentState,
      isConnected,
      isInternetReachable: isConnected ? isReachable : false,
      type: isConnected ? 'wifi' : 'none',
    };

    if (changed) {
      this.notify();
      if (isConnected && isReachable) {
        // Automatically attempt to drain offline sync queue on reconnection
        syncService.drainQueue().catch(() => {});
      }
    }
  }

  private notify(): void {
    this.listeners.forEach((l) => l({ ...this.currentState }));
  }
}

export const networkService = new NetworkService();
