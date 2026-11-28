import { useMutation } from '@tanstack/react-query';
import { authRepository } from '../repositories/auth.repository';

export const useRequestOtpMutation = () => {
  return useMutation({
    mutationFn: (phone: string) => authRepository.requestOtp(phone),
  });
};

export const useVerifyOtpMutation = () => {
  return useMutation({
    mutationFn: async ({ phone, otp }: { phone: string; otp: string }) => {
      const tokenResponse = await authRepository.verifyOtp(phone, otp);
      const workspaces = await authRepository.getWorkspaces();
      return { tokenResponse, workspaces };
    },
  });
};
