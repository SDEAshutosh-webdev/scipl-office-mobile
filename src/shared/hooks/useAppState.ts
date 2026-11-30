import { useState, useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';

export function useAppState(): AppStateStatus {
  const initialState: AppStateStatus =
    AppState.currentState === 'background' || AppState.currentState === 'inactive'
      ? AppState.currentState
      : 'active';
  const [state, setState] = useState<AppStateStatus>(initialState);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      setState(nextState);
    });
    return () => {
      sub.remove();
    };
  }, []);

  return state;
}
