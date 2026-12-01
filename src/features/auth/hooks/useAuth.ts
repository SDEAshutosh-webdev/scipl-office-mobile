import { useMutation } from '@tanstack/react-query';
import { authRepository } from '../repositories/auth.repository';

export const useRequestOtpMutation = () => {
  return useMutation({
    mutationFn: (phone: string) => authRepository.requestOtp(phone),
  });
};

export const useVerifyOtpMutation = () => {
  return useMutation({
    mutationFn: ({ phone, otp }: { phone: string; otp: string }) =>
      authRepository.verifyOtp(phone, otp),
  });
};
