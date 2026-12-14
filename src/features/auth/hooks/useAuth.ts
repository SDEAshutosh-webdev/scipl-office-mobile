import { useMutation } from '@tanstack/react-query';
import { authRepository } from '../repositories/auth.repository';

export const useRequestOtpMutation = () => {
  return useMutation({
    mutationFn: (mobileNo: string) => authRepository.requestOtp(mobileNo),
  });
};

export const useVerifyOtpMutation = () => {
  return useMutation({
    mutationFn: ({
      mobileNo,
      otp,
      deviceUuid,
    }: {
      mobileNo: string;
      otp: string;
      deviceUuid?: string;
    }) => authRepository.verifyOtp(mobileNo, otp, deviceUuid),
  });
};
