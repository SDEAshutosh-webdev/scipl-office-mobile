export type NetworkConnectionType = 'wifi' | 'cellular' | 'ethernet' | 'none' | 'unknown';

export interface NetworkState {
  isConnected: boolean;
  isInternetReachable: boolean;
  type: NetworkConnectionType;
}

export type NetworkStateListener = (state: NetworkState) => void;
