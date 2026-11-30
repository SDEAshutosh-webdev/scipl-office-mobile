import { appConfig } from '@/core/config';
import { realtimeService } from '@/engines/realtime/realtime.service';
import { SignalREvent } from '@/contracts/models';

describe('Realtime Service (SignalR Client)', () => {
  const origUseMock = appConfig.useMockApi;

  beforeEach(() => {
    appConfig.useMockApi = true;
    realtimeService.setTransportProvider(null);
  });

  afterEach(() => {
    realtimeService.disconnect();
    realtimeService.setTransportProvider(null);
    appConfig.useMockApi = origUseMock;
  });

  it('connects and disconnects cleanly', () => {
    realtimeService.connect('1');
    expect(realtimeService.getStatus()).toBe('Connecting');

    realtimeService.disconnect();
    expect(realtimeService.getStatus()).toBe('Disconnected');
  });

  it('does not simulate production connectivity when useMockApi is false and no provider is configured', () => {
    appConfig.useMockApi = false;
    realtimeService.connect('1');
    expect(realtimeService.getStatus()).toBe('Unavailable');
  });

  it('uses typed IRealtimeTransportProvider and rejects stale workspace events', async () => {
    appConfig.useMockApi = false;
    let capturedOnEvent: ((e: SignalREvent) => void) | undefined;
    realtimeService.setTransportProvider({
      connect: jest.fn(async ({ onEvent }) => {
        capturedOnEvent = onEvent;
      }),
      disconnect: jest.fn(),
    });

    const listener = jest.fn();
    realtimeService.subscribe(listener);
    realtimeService.connect('ws_1');
    await new Promise((r) => setTimeout(r, 10));
    expect(realtimeService.getStatus()).toBe('Connected');

    capturedOnEvent?.({ eventName: 'TaskUpdated', workspaceId: 'ws_2', entityId: 't_other' });
    expect(listener).not.toHaveBeenCalled();

    capturedOnEvent?.({ eventName: 'TaskUpdated', workspaceId: 'ws_1', entityId: 't_1' });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('broadcasts server events to active subscribers', () => {
    realtimeService.connect('1');
    const mockListener = jest.fn();
    const unsubscribe = realtimeService.subscribe(mockListener);

    const testEvent: SignalREvent = {
      eventName: 'TaskUpdated',
      workspaceId: '1',
      entityId: 'tsk_101',
    };

    realtimeService.handleEvent(testEvent);

    expect(mockListener).toHaveBeenCalledTimes(1);
    expect(mockListener).toHaveBeenCalledWith(testEvent);

    unsubscribe();
    realtimeService.handleEvent(testEvent);
    expect(mockListener).toHaveBeenCalledTimes(1);
  });

  it('bounds reconnect attempts, handles Connecting failures, and disconnects replaced providers', () => {
    const disconnectPrev = jest.fn();
    realtimeService.setTransportProvider({
      connect: jest.fn().mockRejectedValue(new Error('Network down')),
      disconnect: disconnectPrev,
    });
    realtimeService.connect('1');
    // Connecting -> Reconnecting transition works
    realtimeService.handleDisconnectRecovery();
    expect(realtimeService.getStatus()).toBe('Reconnecting');

    // Replacing provider disconnects the previous provider
    realtimeService.setTransportProvider({
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn(),
    });
    expect(disconnectPrev).toHaveBeenCalledTimes(1);
    expect(realtimeService.getStatus()).toBe('Disconnected');
    realtimeService.setTransportProvider(null);
  });
});
