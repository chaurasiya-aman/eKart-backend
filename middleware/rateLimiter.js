import { rateLimit } from "express-rate-limit";

const createRateLimiter = (windowMs, limit) => {
  return rateLimit({
    windowMs,
    limit,
  });
};

export const registerLimiter = createRateLimiter(15 * 60 * 1000, 5);
export const verifyEmailLimiter = createRateLimiter(15 * 60 * 1000, 5);
export const reVerifyLimiter = createRateLimiter(15 * 60 * 1000, 3);
export const loginLimiter = createRateLimiter(15 * 60 * 1000, 5);
export const forgotPasswordLimiter = createRateLimiter(15 * 60 * 1000, 3);
export const verifyOTPLimiter = createRateLimiter(15 * 60 * 1000, 5);
export const changePasswordLimiter = createRateLimiter(15 * 60 * 1000, 5);
