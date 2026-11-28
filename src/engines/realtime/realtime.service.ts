import { queryClient } from '@/core/query/client';
import { queryKeys } from '@/core/query/keys';
import { useNotificationStore } from '../notifications/notification.service';
import { useFeedbackStore } from '../feedback/feedback.service';
import { SignalREvent } from '@/contracts/models';

type ConnectionStatus = 'Disconnected' | 'Connecting' | 'Connected' | 'Reconnecting';

class RealtimeService {
  private status: ConnectionStatus = 'Disconnected';
  private currentWorkspaceId: string = '1';
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private connectTimer: NodeJS.Timeout | null = null;
  private listeners: Array<(event: SignalREvent) => void> = [];

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  public connect(workspaceId: string) {
    if (this.connectTimer) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    this.currentWorkspaceId = workspaceId;
    this.status = 'Connecting';
    this.reconnectAttempts = 0;

    // Simulate reliable WebSocket connection
    this.connectTimer = setTimeout(() => {
      if (this.currentWorkspaceId !== workspaceId || this.status === 'Disconnected') {
        return;
      }
      this.status = 'Connected';
      this.reconnectAttempts = 0;
      this.connectTimer = null;
    }, 150);
  }

  public disconnect() {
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
  }

  public subscribe(listener: (event: SignalREvent) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  // Handle server invalidation events
  public handleEvent(event: SignalREvent) {
    if (this.status === 'Disconnected' || event.workspaceId !== this.currentWorkspaceId) {
      return;
    }

    // Notify local subscribers
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.warn('[RealtimeService] Listener error:', err);
      }
    });

    const { workspaceId, eventName, entityId } = event;

    // Targeted TanStack Query Invalidation
    switch (eventName) {
      case 'TaskCreated':
      case 'TaskUpdated':
        queryClient.invalidateQueries({
          queryKey: queryKeys.tasks(workspaceId),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.home(workspaceId),
        });
        if (entityId) {
          queryClient.invalidateQueries({
            queryKey: queryKeys.taskDetail(workspaceId, entityId),
          });
        }
        break;

      case 'AttendanceRecorded':
        queryClient.invalidateQueries({
          queryKey: queryKeys.attendance(workspaceId),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.home(workspaceId),
        });
        break;

      case 'NotificationReceived':
        queryClient.invalidateQueries({
          queryKey: queryKeys.notifications(workspaceId),
        });
        useNotificationStore.getState().setUnreadCount(
          useNotificationStore.getState().unreadCount + 1
        );
        useFeedbackStore.getState().emit('comment.posted', {
          message: event.payload?.title || 'New notification received',
        });
        break;
    }
  }

  // Development helper to simulate server pushes
  public emitMockServerEvent(event: SignalREvent) {
    this.handleEvent(event);
  }

  // Recovery with exponential backoff + jitter
  public handleDisconnectRecovery() {
    if (this.status === 'Connected') {
      this.status = 'Reconnecting';
    }

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.status = 'Disconnected';
      return;
    }

    this.reconnectAttempts++;
    // Exponential backoff with jitter
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts) + Math.random() * 500, 15000);

    this.reconnectTimer = setTimeout(() => {
      this.connect(this.currentWorkspaceId);
      // Invalidate queries to catch up on missed server state
      queryClient.invalidateQueries({
        queryKey: queryKeys.all(this.currentWorkspaceId),
      });
    }, delay);
  }
}

export const realtimeService = new RealtimeService();
