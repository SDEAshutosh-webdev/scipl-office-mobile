import { apiClient } from '@/core/api/client';
import { TokenResponse } from '@/contracts/models';
import { validateUnifiedUserProfile } from '@/contracts/unifiedProfile';

export class AuthRepository {
  public async requestOtp(phone: string): Promise<{ success: boolean; message?: string }> {
    return apiClient.post<{ success: boolean; message?: string }>('/auth/otp/request', { phone });
  }

  public async verifyOtp(phone: string, otp: string): Promise<TokenResponse> {
    return apiClient.post<TokenResponse>('/auth/otp/verify', { phone, otp });
  }

  async fetchProfileWithToken(accessToken: string) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
    };
    const raw = await apiClient.get<unknown>('/me', { headers });
    return validateUnifiedUserProfile(raw);
  }
}

export const authRepository = new AuthRepository();
