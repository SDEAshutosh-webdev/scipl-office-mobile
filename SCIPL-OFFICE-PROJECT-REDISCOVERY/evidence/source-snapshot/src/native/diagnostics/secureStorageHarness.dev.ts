import * as Keychain from 'react-native-keychain';
import { NativeSecureStorageAdapter } from '@/native/adapters/secureStorage.adapter';

const DIAG_CRED_KEY = 'diag_synthetic_cred';
const DIAG_PHASE_KEY = 'diag_restart_phase';

/**
 * Development-only diagnostic harness for verifying genuine Android Keystore /
 * iOS Keychain persistence, process-restart survival, deletion, security level,
 * and namespace isolation on physical hardware.
 * Never invoked or bundled in production release builds.
 */
export async function runDevNativeSecureStorageHarness(): Promise<void> {
  if (!__DEV__ || process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC !== 'true') {
    return;
  }

  const primaryDiagAdapter = new NativeSecureStorageAdapter('diag_primary');
  const secondaryDiagAdapter = new NativeSecureStorageAdapter('diag_secondary');

  try {
    const securityLevel = await Keychain.getSecurityLevel();
    console.log(`[Phase4ANativeHarness] securityLevel=${String(securityLevel)}`);

    const phase = await primaryDiagAdapter.getItem(DIAG_PHASE_KEY);

    if (phase !== 'awaiting_restart') {
      // Phase 1: Native write, immediate read, and dedicated test namespace isolation
      await primaryDiagAdapter.setItem(DIAG_CRED_KEY, 'synthetic_diag_primary_v1');
      const readBack = await primaryDiagAdapter.getItem(DIAG_CRED_KEY);
      if (readBack !== 'synthetic_diag_primary_v1') {
        console.error(`[Phase4ANativeHarness] writeRead=FAIL got=${String(readBack)}`);
        return;
      }
      console.log('[Phase4ANativeHarness] writeRead=PASS');

      await secondaryDiagAdapter.setItem(DIAG_CRED_KEY, 'synthetic_diag_secondary_v2');
      const primaryAfterSecondary = await primaryDiagAdapter.getItem(DIAG_CRED_KEY);
      const secondaryRead = await secondaryDiagAdapter.getItem(DIAG_CRED_KEY);
      if (
        primaryAfterSecondary !== 'synthetic_diag_primary_v1' ||
        secondaryRead !== 'synthetic_diag_secondary_v2'
      ) {
        console.error('[Phase4ANativeHarness] namespaceIsolation=FAIL');
        return;
      }
      console.log('[Phase4ANativeHarness] namespaceIsolation=PASS');

      await primaryDiagAdapter.setItem(DIAG_PHASE_KEY, 'awaiting_restart');
      console.log('[Phase4ANativeHarness] PHASE1_WRITE_COMPLETE');
      return;
    }

    // Phase 2: Post process-termination & restart verification + deletion
    const persistedPrimary = await primaryDiagAdapter.getItem(DIAG_CRED_KEY);
    const persistedSecondary = await secondaryDiagAdapter.getItem(DIAG_CRED_KEY);
    if (
      persistedPrimary !== 'synthetic_diag_primary_v1' ||
      persistedSecondary !== 'synthetic_diag_secondary_v2'
    ) {
      console.error(
        `[Phase4ANativeHarness] restartPersistence=FAIL primary=${String(persistedPrimary)} secondary=${String(persistedSecondary)}`
      );
      return;
    }
    console.log('[Phase4ANativeHarness] restartPersistence=PASS');

    await primaryDiagAdapter.removeItem(DIAG_CRED_KEY);
    await primaryDiagAdapter.removeItem(DIAG_PHASE_KEY);
    await secondaryDiagAdapter.removeItem(DIAG_CRED_KEY);

    const afterDeletePrimary = await primaryDiagAdapter.getItem(DIAG_CRED_KEY);
    const afterDeleteSecondary = await secondaryDiagAdapter.getItem(DIAG_CRED_KEY);
    if (afterDeletePrimary !== null || afterDeleteSecondary !== null) {
      console.error('[Phase4ANativeHarness] deletion=FAIL');
      return;
    }
    console.log('[Phase4ANativeHarness] deletion=PASS');
    console.log('[Phase4ANativeHarness] PHASE2_RESTART_AND_DELETE_COMPLETE');
  } catch (err) {
    console.error(`[Phase4ANativeHarness] ERROR=${err instanceof Error ? err.message : String(err)}`);
  }
}
