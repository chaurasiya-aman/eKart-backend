import { rateLimit, ipKeyGenerator } from "express-rate-limit";

const MINUTE = 60 * 1000;

const emailKey = (req) => {
  const email = req.body?.email || req.params?.email;

  if (typeof email !== "string" || !email.trim()) {
    return `ip:${ipKeyGenerator(req.ip)}`;
  }
  return `email:${email.trim().toLowerCase()}`;
};

const createLimiter = (limit, extra = {}) =>
  rateLimit({
    windowMs: 15 * MINUTE,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Please try again later." },
    ...extra,
  });

// per IP: generous, per email: strict
const ipAndEmailLimiter = (limit, extra = {}) => [
  createLimiter(limit * 10, extra),
  createLimiter(limit, { ...extra, keyGenerator: emailKey }),
];

export const registerLimiter = ipAndEmailLimiter(5);
export const reVerifyLimiter = ipAndEmailLimiter(3);
export const loginLimiter = ipAndEmailLimiter(5, { skipSuccessfulRequests: true });
export const forgotPasswordLimiter = ipAndEmailLimiter(3);
export const verifyOTPLimiter = ipAndEmailLimiter(5);
export const changePasswordLimiter = ipAndEmailLimiter(5);

// no email in these requests, so limit by IP only
export const verifyEmailLimiter = createLimiter(50);
export const chatLimiter = createLimiter(10, { windowMs: MINUTE });