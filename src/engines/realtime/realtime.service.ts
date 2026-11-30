import { queryClient } from '@/core/query/client';
import { queryKeys } from '@/core/query/keys';
import { appConfig } from '@/core/config';
import { useNotificationStore } from '../notifications/notification.service';
import { useFeedbackStore } from '../feedback/feedback.service';
import { SignalREvent } from '@/contracts/models';

export type ConnectionStatus =
  | 'Disconnected'
  | 'Connecting'
  | 'Connected'
  | 'Reconnecting'
  | 'Unavailable';

export interface IRealtimeTransportProvider {
  connect: (params: {
    workspaceId: string;
    onEvent: (event: SignalREvent) => void;
    onDisconnect: () => void;
  }) => Promise<void>;
  disconnect: () => Promise<void> | void;
}

class RealtimeService {
  private status: ConnectionStatus = 'Disconnected';
  private currentWorkspaceId: string = '1';
  private connectionGeneration = 0;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private connectTimer: NodeJS.Timeout | null = null;
  private listeners: Array<(event: SignalREvent) => void> = [];
  private provider: IRealtimeTransportProvider | null = null;

  public setTransportProvider(provider: IRealtimeTransportProvider | null): void {
    if (this.provider && this.provider !== provider) {
      this.connectionGeneration++;
      const prev = this.provider;
      this.provider = null;
      if (this.connectTimer) {
        clearTimeout(this.connectTimer);
        this.connectTimer = null;
      }
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.status = 'Disconnected';
      void Promise.resolve(prev.disconnect()).catch(() => undefined);
    }
    this.provider = provider;
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  public connect(workspaceId: string, isInternalReconnect: boolean = false): void {
    if (this.connectTimer) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const gen = ++this.connectionGeneration;
    this.currentWorkspaceId = workspaceId;
    this.status = isInternalReconnect ? 'Reconnecting' : 'Connecting';
    if (!isInternalReconnect) {
      this.reconnectAttempts = 0;
    }

    if (this.provider) {
      const activeProvider = this.provider;
      void activeProvider
        .connect({
          workspaceId,
          onEvent: (event) => {
            if (gen === this.connectionGeneration) {
              this.handleEvent(event);
            }
          },
          onDisconnect: () => {
            if (gen === this.connectionGeneration) {
              this.handleDisconnectRecovery();
            }
          },
        })
        .then(() => {
          if (gen === this.connectionGeneration && this.currentWorkspaceId === workspaceId) {
            this.status = 'Connected';
            this.reconnectAttempts = 0;
          }
        })
        .catch(() => {
          if (gen === this.connectionGeneration) {
            this.handleDisconnectRecovery();
          }
        });
      return;
    }

    // Never simulate successful production SignalR connectivity when no real provider is configured
    if (!appConfig.useMockApi) {
      this.status = 'Unavailable';
      return;
    }

    // Development-only mock transport connection
    this.connectTimer = setTimeout(() => {
      if (
        gen !== this.connectionGeneration ||
        this.currentWorkspaceId !== workspaceId ||
        this.status === 'Disconnected'
      ) {
        return;
      }
      this.status = 'Connected';
      this.reconnectAttempts = 0;
      this.connectTimer = null;
    }, 150);
    if (typeof (this.connectTimer as unknown as { unref?: () => void }).unref === 'function') {
      (this.connectTimer as unknown as { unref: () => void }).unref();
    }
  }

  public disconnect(): void {
    this.connectionGeneration++;
    this.status = 'Disconnected';
    if (this.connectTimer) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.listeners = [];
    if (this.provider) {
      void Promise.resolve(this.provider.disconnect()).catch(() => undefined);
    }
  }

  public subscribe(listener: (event: SignalREvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public handleEvent(event: SignalREvent): void {
    if (
      this.status === 'Disconnected' ||
      this.status === 'Unavailable' ||
      event.workspaceId !== this.currentWorkspaceId
    ) {
      return;
    }

    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.warn('[RealtimeService] Listener error:', err);
      }
    });

    const { workspaceId, eventName, entityId } = event;

    switch (eventName) {
      case 'TaskCreated':
      case 'TaskUpdated':
        queryClient.invalidateQueries({ queryKey: queryKeys.tasks(workspaceId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.home(workspaceId) });
        if (entityId) {
          queryClient.invalidateQueries({ queryKey: queryKeys.taskDetail(workspaceId, entityId) });
        }
        break;

      case 'AttendanceRecorded':
        queryClient.invalidateQueries({ queryKey: queryKeys.attendance(workspaceId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.home(workspaceId) });
        break;

      case 'NotificationReceived':
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications(workspaceId) });
        useNotificationStore.getState().setUnreadCount(
          useNotificationStore.getState().unreadCount + 1
        );
        useFeedbackStore.getState().emit('comment.posted', {
          message: event.payload?.title || 'New notification received',
        });
        break;
    }
  }

  public emitMockServerEvent(event: SignalREvent): void {
    if (!appConfig.useMockApi) {
      return;
    }
    this.handleEvent(event);
  }

  public handleDisconnectRecovery(): void {
    if (this.status === 'Disconnected' || this.status === 'Unavailable') {
      return;
    }
    if (this.status === 'Connected' || this.status === 'Connecting') {
      this.status = 'Reconnecting';
    }

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.status = 'Disconnected';
      return;
    }

    const gen = this.connectionGeneration;
    this.reconnectAttempts++;
    const baseDelay = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempts));
    const jitter = Math.random() * 500;

    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      if (gen === this.connectionGeneration && this.status === 'Reconnecting') {
        this.connect(this.currentWorkspaceId, true);
      }
    }, baseDelay + jitter);
    if (typeof (this.reconnectTimer as unknown as { unref?: () => void }).unref === 'function') {
      (this.reconnectTimer as unknown as { unref: () => void }).unref();
    }
  }
}

export const realtimeService = new RealtimeService();
