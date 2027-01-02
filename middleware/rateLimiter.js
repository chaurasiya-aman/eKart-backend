import { rateLimit } from "express-rate-limit";

const createRateLimiter = (windowMs, limit) => {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
};

const normalizeEmail = (req) => {
  const email = req.body?.email || req.params?.email;

  if (typeof email !== "string" || !email.trim()) {
    return req.ip;
  }

  return `email:${email.trim().toLowerCase()}`;
};

const createAccountRateLimiter = (windowMs, limit) => {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator: normalizeEmail,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
};

// IP-based rate limiters
export const registerLimiter = createRateLimiter(15 * 60 * 1000, 5);

export const verifyEmailLimiter = createRateLimiter(15 * 60 * 1000, 5);

export const reVerifyLimiter = createRateLimiter(15 * 60 * 1000, 3);

export const loginLimiter = createRateLimiter(15 * 60 * 1000, 5);

export const forgotPasswordLimiter = createRateLimiter(15 * 60 * 1000, 3);

export const verifyOTPLimiter = createRateLimiter(15 * 60 * 1000, 5);

export const changePasswordLimiter = createRateLimiter(15 * 60 * 1000, 5);

// Account-based rate limiters
export const registerAccountLimiter = createAccountRateLimiter(
  15 * 60 * 1000, 5
);

export const loginAccountLimiter = createAccountRateLimiter(
  15 * 60 * 1000, 5
);

export const reVerifyAccountLimiter = createAccountRateLimiter(
  15 * 60 * 1000, 3
);

export const forgotPasswordAccountLimiter = createAccountRateLimiter(
  15 * 60 * 1000, 3
);

export const verifyOTPAccountLimiter = createAccountRateLimiter(
  15 * 60 * 1000, 5
);
