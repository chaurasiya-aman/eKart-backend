import { rateLimit, ipKeyGenerator } from "express-rate-limit";

const createRateLimiter = (windowMs, limit, keyGenerator) => {
  return rateLimit({
    windowMs,
    limit,
    ...(keyGenerator && { keyGenerator }),
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
};

const normalizeEmail = (req) => {
  const email = req.body?.email || req.params?.email;

  if (typeof email !== "string" || !email.trim()) {
    return `ip:${ipKeyGenerator(req.ip)}`;
  }

  return `email:${email.trim().toLowerCase()}`;
};

// IP-based rate limiters
export const registerLimiter = createRateLimiter(
  15 * 60 * 1000,
  5
);

export const verifyEmailLimiter = createRateLimiter(
  15 * 60 * 1000,
  5
);

export const reVerifyLimiter = createRateLimiter(
  15 * 60 * 1000,
  3
);

export const loginLimiter = createRateLimiter(
  15 * 60 * 1000,
  5
);

export const forgotPasswordLimiter = createRateLimiter(
  15 * 60 * 1000,
  3
);

export const verifyOTPLimiter = createRateLimiter(
  15 * 60 * 1000,
  5
);

export const changePasswordLimiter = createRateLimiter(
  15 * 60 * 1000,
  5
);

// Account-based rate limiters
export const registerAccountLimiter = createRateLimiter(
  15 * 60 * 1000,
  5,
  normalizeEmail
);

export const loginAccountLimiter = createRateLimiter(
  15 * 60 * 1000,
  5,
  normalizeEmail
);

export const reVerifyAccountLimiter = createRateLimiter(
  15 * 60 * 1000,
  3,
  normalizeEmail
);

export const forgotPasswordAccountLimiter = createRateLimiter(
  15 * 60 * 1000,
  3,
  normalizeEmail
);

export const verifyOTPAccountLimiter = createRateLimiter(
  15 * 60 * 1000,
  5,
  normalizeEmail
);
