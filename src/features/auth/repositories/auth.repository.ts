import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { isApiResponseEnvelope, unwrapApiResponse } from '@/core/api/backendEnvelope';
import { secureStorage } from '@/core/storage/secureStorage';
import {
  LoginResponseDto,
  mapBackendUserToUnifiedProfile,
  ScreenPermissionDto,
  SendOtpResponseDto,
  UserSummaryDto,
} from '@/contracts/backendAuth';
import { UnifiedUserProfile, unifiedUserProfileSchema } from '@/contracts/unifiedProfile';

export class AuthRepository {
  public async requestOtp(mobileNo: string): Promise<SendOtpResponseDto> {
    const raw = await apiClient.post<unknown>('/api/Auth/send-otp', {
      mobileNo: mobileNo.trim(),
    });
    return unwrapApiResponse<SendOtpResponseDto>(raw);
  }

  public async verifyOtp(
    mobileNo: string,
    otp: string,
    deviceUuid?: string
  ): Promise<LoginResponseDto> {
    const resolvedDeviceUuid =
      deviceUuid?.trim() || (await secureStorage.getOrCreateDeviceUuid());
    const raw = await apiClient.post<unknown>('/api/Auth/verify-otp', {
      mobileNo: mobileNo.trim(),
      otp: otp.trim(),
      deviceUuid: resolvedDeviceUuid,
      appVersion: appConfig.version,
    });
    return unwrapApiResponse<LoginResponseDto>(raw);
  }

  public async refreshToken(refreshToken: string): Promise<LoginResponseDto> {
    const raw = await apiClient.post<unknown>('/api/Auth/refresh-token', {
      refreshToken,
      appVersion: appConfig.version,
    });
    return unwrapApiResponse<LoginResponseDto>(raw);
  }

  public async revokeToken(refreshToken: string): Promise<void> {
    if (!refreshToken) {
      return;
    }
    const raw = await apiClient.post<unknown>('/api/Auth/revoke-token', { refreshToken });
    if (isApiResponseEnvelope(raw)) {
      unwrapApiResponse<unknown>(raw, { allowNullData: true });
    }
  }

  public async fetchPermissions(accessToken?: string): Promise<ScreenPermissionDto[]> {
    const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined;
    const raw = await apiClient.get<unknown>('/api/Auth/permissions', headers ? { headers } : undefined);
    return unwrapApiResponse<ScreenPermissionDto[]>(raw);
  }

  public async fetchProfileWithToken(accessToken?: string): Promise<UnifiedUserProfile> {
    const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined;
    const raw = await apiClient.get<unknown>('/api/Auth/me', headers ? { headers } : undefined);

    if (isApiResponseEnvelope(raw)) {
      const user = unwrapApiResponse<UserSummaryDto>(raw);
      let permissions = user.permissions ?? [];
      if (permissions.length === 0) {
        try {
          permissions = await this.fetchPermissions(accessToken);
        } catch {
          // Keep empty permissions if /permissions endpoint is unavailable; do not fabricate permissions.
          permissions = [];
        }
      }
      return mapBackendUserToUnifiedProfile(user, permissions);
    }

    return unifiedUserProfileSchema.parse(raw) as UnifiedUserProfile;
  }
}

export const authRepository = new AuthRepository();
