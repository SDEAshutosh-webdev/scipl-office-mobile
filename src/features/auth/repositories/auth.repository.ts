import { apiClient } from '@/core/api/client';
import { TokenResponse, Workspace } from '@/contracts/models';

export class AuthRepository {
  public async requestOtp(phone: string): Promise<{ success: boolean; message?: string }> {
    return apiClient.post<{ success: boolean; message?: string }>('/auth/otp/request', { phone });
  }

  public async verifyOtp(phone: string, otp: string): Promise<TokenResponse> {
    return apiClient.post<TokenResponse>('/auth/otp/verify', { phone, otp });
  }

  public async getWorkspaces(): Promise<Workspace[]> {
    return apiClient.get<Workspace[]>('/me/workspaces');
  }
  async fetchProfileWithToken(accessToken: string, userId?: string) {
    apiClient.setToken(accessToken);
    if (userId) {
      apiClient.setActiveUserId(userId);
    }
    const { validateUnifiedUserProfile } = require('@/contracts/unifiedProfile') as typeof import('@/contracts/unifiedProfile');
    const raw = await apiClient.get<unknown>('/me');
    return validateUnifiedUserProfile(raw);
  }
}

export const authRepository = new AuthRepository();
