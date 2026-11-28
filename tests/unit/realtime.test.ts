import { realtimeService } from '@/engines/realtime/realtime.service';
import { SignalREvent } from '@/contracts/models';

describe('Realtime Service (SignalR Client)', () => {
  afterEach(() => {
    realtimeService.disconnect();
  });

  it('connects and disconnects cleanly', () => {
    realtimeService.connect('1');
    expect(realtimeService.getStatus()).toBe('Connecting');

    realtimeService.disconnect();
    expect(realtimeService.getStatus()).toBe('Disconnected');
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
});
