import { appConfig, resolveUseMockApi } from '@/core/config';
import { NativeBiometricAdapter } from '@/native/adapters/biometric.adapter';
import { apiClient } from '@/core/api/client';

describe('Security Containment & Fail-Closed Safeguards (Task 3)', () => {
  const originalEnv = process.env.USE_MOCK_API;

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.USE_MOCK_API = originalEnv;
    } else {
      delete process.env.USE_MOCK_API;
    }
  });

  describe('resolveUseMockApi', () => {
    it('evaluates string "false" as boolean false, avoiding Boolean("false") pitfall', () => {
      // Pitfall documentation verification:
      expect(Boolean('false')).toBe(true); // Demonstrates the fatal JS trap

      process.env.USE_MOCK_API = 'false';
      expect(resolveUseMockApi()).toBe(false);

      process.env.USE_MOCK_API = '0';
      expect(resolveUseMockApi()).toBe(false);

      process.env.USE_MOCK_API = 'off';
      expect(resolveUseMockApi()).toBe(false);

      process.env.USE_MOCK_API = 'no';
      expect(resolveUseMockApi()).toBe(false);
    });

    it('rejects unapproved or empty mock values and fails closed in release (!__DEV__)', () => {
      expect(resolveUseMockApi('', true)).toBe(false);
      expect(resolveUseMockApi('maybe', true)).toBe(false);
      expect(resolveUseMockApi('2', true)).toBe(false);
      expect(resolveUseMockApi('true', false)).toBe(false);
      expect(resolveUseMockApi('1', false)).toBe(false);
      expect(resolveUseMockApi(undefined, false)).toBe(false);
    });

    it('enables mock in dev only when explicitly set to true or 1 (default off when unset)', () => {
      delete process.env.USE_MOCK_API;
      expect(resolveUseMockApi(undefined, true)).toBe(false);
      expect(resolveUseMockApi()).toBe(false);

      process.env.USE_MOCK_API = 'true';
      expect(resolveUseMockApi()).toBe(true);
      expect(resolveUseMockApi('TRUE', true)).toBe(true);

      process.env.USE_MOCK_API = '1';
      expect(resolveUseMockApi()).toBe(true);
    });
  });

  describe('NativeBiometricAdapter Fail-Closed', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('fails closed when biometric hardware or enrollment is unavailable', async () => {
      const Keychain = require('react-native-keychain');
      jest.spyOn(Keychain, 'getSupportedBiometryType').mockResolvedValue(null);

      const adapter = new NativeBiometricAdapter();
      expect(await adapter.isAvailable()).toBe(false);
      expect(await adapter.getBiometryType()).toBe('None');

      const result = await adapter.authenticate('Test authentication');
      expect(result.success).toBe(false);
      expect(result.error).toContain('unavailable');
    });

    it('invokes native Keychain biometric verification when hardware is available', async () => {
      const Keychain = require('react-native-keychain');
      jest.spyOn(Keychain, 'getSupportedBiometryType').mockResolvedValue(Keychain.BIOMETRY_TYPE.FINGERPRINT);

      const adapter = new NativeBiometricAdapter();
      await adapter.enrollBiometricGate();
      expect(await adapter.isAvailable()).toBe(true);
      expect(await adapter.getBiometryType()).toBe('Biometrics');

      const result = await adapter.authenticate('Verify identity');
      expect(result.success).toBe(true);
    });
  });

  describe('Authentication Contract & Dynamic Identity Resolution', () => {
    const originalUseMock = appConfig.useMockApi;

    beforeEach(() => {
      appConfig.useMockApi = true;
    });

    afterEach(() => {
      appConfig.useMockApi = originalUseMock;
    });

    it('returns user identity contract from /auth/otp/verify matching the employee phone', async () => {
      const res: any = await apiClient.post('/auth/otp/verify', {
        phone: '+919820000004',
        otp: '123456',
      });

      expect(res).toBeDefined();
      expect(res.accessToken).toBeDefined();
      expect(res.user).toBeDefined();
      expect(res.user.id).toBe('emp-emp-01');
      expect(res.user.accountId).toBe('acc-emp-01');
      expect(res.user.organisationId).toBe('org-scipl');
    });

    it('returns MD user identity when MD phone is provided and fails closed on unknown phone', async () => {
      const res: any = await apiClient.post('/auth/otp/verify', {
        phone: '+919820000001',
        otp: '123456',
      });

      expect(res).toBeDefined();
      expect(res.user).toBeDefined();
      expect(res.user.id).toBe('emp-md-01');
      expect(res.user.accountId).toBe('acc-md-01');
      expect(res.user.designation).toBe('Managing Director');

      await expect(
        apiClient.post('/auth/otp/verify', {
          phone: '+919999999999',
          otp: '123456',
        })
      ).rejects.toMatchObject({ status: 401 });
    });
  });
});
