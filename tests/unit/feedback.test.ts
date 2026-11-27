import { useFeedbackStore } from '@/engines/feedback/feedback.service';

describe('Feedback Engine & Sathi Toast Workflow', () => {
  beforeEach(() => {
    useFeedbackStore.getState().dismissToast();
  });

  test('Emitting task.assigned creates a success toast with View action', () => {
    const store = useFeedbackStore.getState();
    const mockOnAction = jest.fn();

    store.emit('task.assigned', {
      message: 'Task assigned successfully.',
      actionLabel: 'View',
      onAction: mockOnAction,
    });

    const currentToast = useFeedbackStore.getState().currentToast;
    expect(currentToast).not.toBeNull();
    expect(currentToast?.tone).toBe('success');
    expect(currentToast?.message).toBe('Task assigned successfully.');
    expect(currentToast?.actionLabel).toBe('View');

    currentToast?.onAction?.();
    expect(mockOnAction).toHaveBeenCalledTimes(1);
  });

  test('Emitting validation.error creates a danger alert toast', () => {
    const store = useFeedbackStore.getState();

    store.emit('validation.error', {
      message: 'Please fill in required fields.',
    });

    const currentToast = useFeedbackStore.getState().currentToast;
    expect(currentToast).not.toBeNull();
    expect(currentToast?.tone).toBe('danger');
    expect(currentToast?.message).toBe('Please fill in required fields.');
  });

  test('dismissToast clears active toast', () => {
    const store = useFeedbackStore.getState();
    store.emit('task.hold', { message: 'Hold' });
    expect(useFeedbackStore.getState().currentToast).not.toBeNull();

    store.dismissToast();
    expect(useFeedbackStore.getState().currentToast).toBeNull();
  });
});
