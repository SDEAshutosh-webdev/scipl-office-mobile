import * as http from 'http';
import { AddressInfo } from 'net';
import { AppState, NativeModules } from 'react-native';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { appConfig } from '@/core/config';
import { useFeedbackStore, SemanticFeedbackEvent } from '@/engines/feedback/feedback.service';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { audioAdapter, AudioAdapter } from '@/native/adapters/audio.adapter';
import { hapticAdapter, HapticAdapter } from '@/native/adapters/haptic.adapter';

describe('Phase 4C Native Feedback Engine & Sathi Toast Workflow', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeEach(() => {
    jest.restoreAllMocks();
    useFeedbackStore.getState().resetOnSessionChange();
    useFeedbackStore.setState({
      soundEnabled: true,
      interactionSoundsEnabled: true,
      hapticEnabled: true,
      mascotEnabled: true,
      currentToast: null,
    });
    (AppState as { currentState: string }).currentState = 'active';
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  test('maps all semantic events to sound, haptic, and Sathi mascot toast', () => {
    const playSpy = jest.spyOn(audioAdapter, 'playSound').mockResolvedValue(undefined);
    const hapticSpy = jest.spyOn(hapticAdapter, 'trigger').mockImplementation(() => undefined);

    const cases: Array<{
      event: SemanticFeedbackEvent;
      sound: string;
      haptic: string;
      tone?: string;
    }> = [
      { event: 'task.assigned', sound: 'assign', haptic: 'notificationSuccess', tone: 'success' },
      { event: 'task.assigned_bulk', sound: 'assign', haptic: 'notificationSuccess', tone: 'success' },
      { event: 'task.closed', sound: 'complete', haptic: 'notificationSuccess', tone: 'success' },
      { event: 'task.hold', sound: 'warning', haptic: 'notificationWarning', tone: 'warning' },
      { event: 'task.reopened', sound: 'assign', haptic: 'impactMedium', tone: 'info' },
      { event: 'warning', sound: 'warning', haptic: 'notificationWarning', tone: 'warning' },
      { event: 'validation.error', sound: 'error', haptic: 'notificationError', tone: 'danger' },
      { event: 'notification.received', sound: 'tap', haptic: 'impactLight', tone: 'info' },
      { event: 'navigation.select', sound: 'tap', haptic: 'selection' },
    ];

    for (const tc of cases) {
      playSpy.mockClear();
      hapticSpy.mockClear();
      useFeedbackStore.getState().emit(tc.event, { dedupeKey: `k_${tc.event}` });
      expect(playSpy).toHaveBeenCalledWith(tc.sound);
      expect(hapticSpy).toHaveBeenCalledWith(tc.haptic);
      if (tc.tone) {
        expect(useFeedbackStore.getState().currentToast?.tone).toBe(tc.tone);
      }
    }
  });

  test('respects disabled sound, interaction, haptic, and mascot preferences without suppressing essential toasts', async () => {
    const playSpy = jest.spyOn(audioAdapter, 'playSound').mockResolvedValue(undefined);
    const hapticSpy = jest.spyOn(hapticAdapter, 'trigger').mockImplementation(() => undefined);

    useFeedbackStore.getState().setSoundEnabled(false);
    useFeedbackStore.getState().setHapticEnabled(false);
    useFeedbackStore.getState().setMascotEnabled(false);

    // Master soundEnabled=false must mute interaction sounds even if interactionSoundsEnabled=true
    useFeedbackStore.getState().emit('navigation.select', { dedupeKey: 'master_off_nav' });
    expect(playSpy).not.toHaveBeenCalled();

    // Disabling Sathi mascot must NOT suppress essential confirmations, warnings, or errors
    useFeedbackStore.getState().emit('validation.error', {
      message: 'Required field missing.',
      dedupeKey: 'disabled_err_1',
    });
    expect(playSpy).not.toHaveBeenCalled();
    expect(hapticSpy).not.toHaveBeenCalled();
    expect(useFeedbackStore.getState().currentToast).not.toBeNull();
    expect(useFeedbackStore.getState().currentToast?.tone).toBe('danger');
    expect(useFeedbackStore.getState().currentToast?.message).toBe('Required field missing.');

    // Interaction sound toggle independently controls navigation.select when master soundEnabled is true
    useFeedbackStore.getState().setSoundEnabled(true);
    useFeedbackStore.getState().setInteractionSoundsEnabled(false);
    useFeedbackStore.getState().emit('navigation.select', { dedupeKey: 'nav_1' });
    expect(playSpy).not.toHaveBeenCalled();

    // Persisted preferences reload cleanly after queued writes settle
    await new Promise((r) => setTimeout(r, 20));
    useFeedbackStore.setState({
      soundEnabled: true,
      interactionSoundsEnabled: true,
      hapticEnabled: true,
      mascotEnabled: true,
    });
    await useFeedbackStore.getState().loadPreferences();
    expect(useFeedbackStore.getState().interactionSoundsEnabled).toBe(false);
    expect(useFeedbackStore.getState().hapticEnabled).toBe(false);
    expect(useFeedbackStore.getState().mascotEnabled).toBe(false);
  });

  test('deduplicates repeated feedback during retries and rapid duplicate emissions', () => {
    const playSpy = jest.spyOn(audioAdapter, 'playSound').mockResolvedValue(undefined);
    const hapticSpy = jest.spyOn(hapticAdapter, 'trigger').mockImplementation(() => undefined);

    useFeedbackStore.getState().emit('task.assigned', { dedupeKey: 'idemp_retry_1' });
    useFeedbackStore.getState().emit('task.assigned', { dedupeKey: 'idemp_retry_1' });
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(hapticSpy).toHaveBeenCalledTimes(1);

    // Rapid identical emission without dedupeKey within 400ms is also suppressed
    useFeedbackStore.getState().emit('task.closed', { message: 'Closed' });
    useFeedbackStore.getState().emit('task.closed', { message: 'Closed' });
    expect(playSpy).toHaveBeenCalledTimes(2);
  });

  test('isolates feedback across background lifecycle, logout, and stale session generations', async () => {
    const playSpy = jest.spyOn(audioAdapter, 'playSound').mockResolvedValue(undefined);
    const hapticSpy = jest.spyOn(hapticAdapter, 'trigger').mockImplementation(() => undefined);
    const stopSpy = jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);

    // Background state suppresses audio and haptics
    (AppState as { currentState: string }).currentState = 'background';
    useFeedbackStore.getState().emit('task.assigned', { dedupeKey: 'bg_1' });
    expect(playSpy).not.toHaveBeenCalled();
    expect(hapticSpy).not.toHaveBeenCalled();

    // Restore active state and verify stale sessionGeneration is blocked after signOut
    (AppState as { currentState: string }).currentState = 'active';
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_fb',
        name: 'Feedback User',
        phone: '+919000000111',
        accessToken: 'tok_fb',
        refreshToken: 'rt_fb',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );
    const oldGen = sessionService.getSessionGeneration();
    useFeedbackStore.getState().emit('task.assigned', { message: 'Active toast' });
    expect(useFeedbackStore.getState().currentToast).not.toBeNull();

    await useSessionStore.getState().signOut();
    expect(useFeedbackStore.getState().currentToast).toBeNull();
    expect(stopSpy).toHaveBeenCalled();

    // Stale async emission from oldGen must be ignored
    playSpy.mockClear();
    useFeedbackStore.getState().emit('task.closed', {
      sessionGeneration: oldGen,
      dedupeKey: 'stale_gen_1',
    });
    expect(playSpy).not.toHaveBeenCalled();
    expect(useFeedbackStore.getState().currentToast).toBeNull();
  });

  test('handles native audio/haptic adapter failures and missing modules gracefully', async () => {
    const origAudio = NativeModules.NativeFeedbackAudio;
    const origHaptic = NativeModules.NativeFeedbackHaptic;

    try {
      // Missing native modules
      NativeModules.NativeFeedbackAudio = undefined;
      NativeModules.NativeFeedbackHaptic = undefined;
      const audio = new AudioAdapter();
      const haptic = new HapticAdapter();
      await expect(audio.playSound('assign')).resolves.toBeUndefined();
      expect(() => haptic.trigger('notificationSuccess')).not.toThrow();

      // Failing native module calls
      NativeModules.NativeFeedbackAudio = {
        playSound: jest.fn().mockRejectedValue(new Error('E_ASSET_MISSING')),
        stopAll: jest.fn().mockRejectedValue(new Error('Stop failed')),
      };
      NativeModules.NativeFeedbackHaptic = {
        trigger: jest.fn(() => {
          throw new Error('Vibrator unavailable');
        }),
      };
      await expect(audio.playSound('error')).resolves.toBeUndefined();
      await expect(audio.stopAll()).resolves.toBeUndefined();
      expect(() => haptic.trigger('notificationError')).not.toThrow();
    } finally {
      NativeModules.NativeFeedbackAudio = origAudio;
      NativeModules.NativeFeedbackHaptic = origHaptic;
    }
  });

  test('triggers task success feedback only after confirmed API response (never on failure)', async () => {
    const reactQuery = require('@tanstack/react-query');
    const { useCreateTaskMutation } = require('@/features/tasks/hooks/useTasks');
    const playSpy = jest.spyOn(audioAdapter, 'playSound').mockResolvedValue(undefined);
    let shouldFail = true;

    const server = http.createServer((_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (shouldFail) {
        res.statusCode = 422;
        res.end(JSON.stringify({ title: 'Validation Failed', status: 422 }));
        return;
      }
      res.statusCode = 201;
      res.end(JSON.stringify({ id: 'tsk_confirmed_1', title: 'Confirmed Task' }));
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;

    const testQueryClient = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    const useQueryClientSpy = jest
      .spyOn(reactQuery, 'useQueryClient')
      .mockImplementation(() => testQueryClient);
    const useMutationSpy = jest
      .spyOn(reactQuery, 'useMutation')
      .mockImplementation((options: unknown) => {
        const observer = new MutationObserver(testQueryClient, options as never);
        return {
          ...observer.getCurrentResult(),
          mutate: observer.mutate,
          mutateAsync: observer.mutate,
        };
      });

    const React = require('react');
    const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    const prevDispatcher = internals.H;
    internals.H = {
      useCallback: (fn: unknown) => fn,
      useMemo: (fn: () => unknown) => fn(),
      useRef: (init: unknown) => ({ current: init }),
      useState: (init: unknown) => [init, () => undefined],
      useEffect: () => undefined,
      useLayoutEffect: () => undefined,
      useDebugValue: () => undefined,
      useSyncExternalStore: (_sub: unknown, getSnap: () => unknown) => getSnap(),
    };

    try {
      appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
      appConfig.useMockApi = false;
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_1',
          name: 'Ashok Rao',
          phone: '+919822012345',
          accessToken: 'tok_1',
          refreshToken: 'rt_1',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['tasks.assign'],
            dashboardWidgets: [],
          },
        ]
      );

      const mutation = useCreateTaskMutation();
      const payload = {
        title: 'Feedback Gate Task',
        description: 'Only after API success',
        priority: 'Normal' as const,
        dueAtUtc: new Date().toISOString(),
        recipient: { employeeId: 'emp_101' },
      };

      // 1. Failed API call -> NO success feedback
      await expect(mutation.mutateAsync(payload)).rejects.toMatchObject({ status: 422 });
      expect(playSpy).not.toHaveBeenCalled();

      // 2. Confirmed API success -> emits task.assigned feedback
      shouldFail = false;
      await mutation.mutateAsync(payload);
      expect(playSpy).toHaveBeenCalledWith('assign');
      expect(useFeedbackStore.getState().currentToast?.tone).toBe('success');
    } finally {
      internals.H = prevDispatcher;
      useQueryClientSpy.mockRestore();
      useMutationSpy.mockRestore();
      testQueryClient.clear();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test('handles rapid sound requests, stopAll during loading, A->B->A workspace transitions, and preference write ordering', async () => {
    // 1. Rapid sound requests + stopAll during pending native load settle cleanly
    const origAudio = NativeModules.NativeFeedbackAudio;
    const pendingResolvers: Array<(v: string) => void> = [];
    const stopAllMock = jest.fn().mockImplementation(async () => {
      pendingResolvers.forEach((r) => r('cancelled'));
      return true;
    });
    const playSoundMock = jest.fn().mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          pendingResolvers.push(resolve);
        })
    );
    NativeModules.NativeFeedbackAudio = { playSound: playSoundMock, stopAll: stopAllMock };

    try {
      const adapter = new AudioAdapter();
      const p1 = adapter.playSound('assign');
      const p2 = adapter.playSound('complete');
      await adapter.stopAll();
      await expect(Promise.all([p1, p2])).resolves.toEqual([undefined, undefined]);
      expect(stopAllMock).toHaveBeenCalledTimes(1);
    } finally {
      NativeModules.NativeFeedbackAudio = origAudio;
    }

    // 2. A -> B -> A workspace switching clears previous workspace toast actions and rejects stale workspaceGeneration
    const stopSpy = jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);
    const playSpy = jest.spyOn(audioAdapter, 'playSound').mockResolvedValue(undefined);
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_ws',
        name: 'WS User',
        phone: '+919000000122',
        accessToken: 'tok_ws',
        refreshToken: 'rt_ws',
      },
      [
        {
          workspaceId: 'A',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
        {
          workspaceId: 'B',
          roleCode: 'Lead',
          roleLabel: 'Lead',
          scopeKind: 'Team',
          scopeId: '2',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );
    const wsGenA = sessionService.getWorkspaceGeneration();
    useFeedbackStore.getState().emit('task.assigned', {
      message: 'Workspace A toast',
      onAction: jest.fn(),
    });
    expect(useFeedbackStore.getState().currentToast).not.toBeNull();

    await useSessionStore.getState().selectWorkspace('B');
    expect(useFeedbackStore.getState().currentToast).toBeNull();
    expect(stopSpy).toHaveBeenCalled();
    await useSessionStore.getState().selectWorkspace('A');

    // Stale callback from original Workspace A (wsGenA) must be rejected even though activeWorkspaceId is 'A' again
    playSpy.mockClear();
    useFeedbackStore.getState().emit('task.closed', {
      workspaceGeneration: wsGenA,
      dedupeKey: 'stale_ws_aba',
    });
    expect(playSpy).not.toHaveBeenCalled();

    // 3. Delayed loadPreferences() must NOT overwrite newer user preference changes
    const { secureStorage } = require('@/core/storage/secureStorage');
    let resolveLoad!: (v: unknown) => void;
    jest.spyOn(secureStorage, 'getFeedbackPreferences').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        })
    );
    const loadP = useFeedbackStore.getState().loadPreferences();
    useFeedbackStore.getState().setSoundEnabled(false);
    resolveLoad({
      soundEnabled: true,
      interactionSoundsEnabled: true,
      hapticEnabled: true,
      mascotEnabled: true,
    });
    await loadP;
    expect(useFeedbackStore.getState().soundEnabled).toBe(false);
  });

  test('suppresses confidential toasts when locked/backgrounded, stops playback on master mute, and serializes preference writes', async () => {
    const { secureStorage } = require('@/core/storage/secureStorage');
    const stopSpy = jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);

    // 1. Disabling master sound stops pending/active playback immediately
    useFeedbackStore.getState().setSoundEnabled(false);
    expect(stopSpy).toHaveBeenCalled();

    // 2. Confidential operational toast suppressed when app is locked; public login error preserved
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_lock_fb',
        name: 'Locked FB',
        phone: '+919000000133',
        accessToken: 'tok_lfb',
        refreshToken: 'rt_lfb',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );
    useSessionStore.getState().lockApp();
    useFeedbackStore.getState().emit('task.assigned', {
      message: 'Confidential task details',
      onAction: jest.fn(),
      dedupeKey: 'conf_lock_1',
    });
    expect(useFeedbackStore.getState().currentToast).toBeNull();

    // Even validation.error/warning are confidential by default when locked unless explicitly marked public
    useFeedbackStore.getState().emit('validation.error', {
      message: 'Protected form error',
      dedupeKey: 'conf_lock_err_1',
    });
    expect(useFeedbackStore.getState().currentToast).toBeNull();

    // Public validation error while unauthenticated (login screen) remains visible
    await useSessionStore.getState().signOut();
    useFeedbackStore.getState().emit('validation.error', {
      message: 'Invalid OTP code.',
      sensitivity: 'public',
      dedupeKey: 'pub_login_err_1',
    });
    expect(useFeedbackStore.getState().currentToast?.message).toBe('Invalid OTP code.');

    // Active protected toast is cleared immediately upon lockApp() and signOut()
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_active_toast',
        name: 'Active Toast',
        phone: '+919000000134',
        accessToken: 'tok_at',
        refreshToken: 'rt_at',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );
    useFeedbackStore.getState().emit('task.assigned', {
      message: 'Active confidential toast',
      dedupeKey: 'active_conf_1',
    });
    expect(useFeedbackStore.getState().currentToast?.message).toBe('Active confidential toast');
    useSessionStore.getState().lockApp();
    expect(useFeedbackStore.getState().currentToast).toBeNull();

    useSessionStore.setState({ isLocked: false });
    useFeedbackStore.getState().emit('task.assigned', {
      message: 'Active confidential toast 2',
      dedupeKey: 'active_conf_2',
    });
    expect(useFeedbackStore.getState().currentToast?.message).toBe('Active confidential toast 2');
    await useSessionStore.getState().signOut();
    expect(useFeedbackStore.getState().currentToast).toBeNull();

    // 3. Direct regression test for preference persistence write ordering
    const writeOrder: string[] = [];
    let resolveFirstWrite!: () => void;
    let callCount = 0;
    jest.spyOn(secureStorage, 'saveFeedbackPreferences').mockImplementation(
      (rawPrefs: unknown) => {
        const prefs = rawPrefs as { soundEnabled: boolean };
        callCount++;
        const idx = callCount;
        writeOrder.push(`start_${idx}_${prefs.soundEnabled}`);
        if (idx === 1) {
          return new Promise<void>((resolve) => {
            resolveFirstWrite = () => {
              writeOrder.push(`finish_${idx}_${prefs.soundEnabled}`);
              resolve();
            };
          });
        }
        writeOrder.push(`finish_${idx}_${prefs.soundEnabled}`);
        return Promise.resolve();
      }
    );

    useFeedbackStore.getState().setSoundEnabled(false);
    useFeedbackStore.getState().setSoundEnabled(true);
    await new Promise((r) => setTimeout(r, 15));

    // Second write must NOT start until first write finishes
    expect(writeOrder).toEqual(['start_1_false']);
    resolveFirstWrite();
    await new Promise((r) => setTimeout(r, 15));
    expect(writeOrder).toEqual([
      'start_1_false',
      'finish_1_false',
      'start_2_true',
      'finish_2_true',
    ]);
  });
});
