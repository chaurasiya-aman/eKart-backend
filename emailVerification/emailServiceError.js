export const EMAIL_SERVICE_UNAVAILABLE_CODE = "EMAIL_SERVICE_UNAVAILABLE";
export const EMAIL_SEND_FAILED_CODE = "EMAIL_SEND_FAILED";
export const OTP_SEND_FAILED_CODE = "OTP_SEND_FAILED";

export class EmailServiceError extends Error {
  constructor() {
    super("Email service temporarily unavailable");
    this.name = "EmailServiceError";
    this.code = EMAIL_SERVICE_UNAVAILABLE_CODE;
  }
}

export class EmailSendError extends Error {
  constructor() {
    super("Unable to send verification email");
    this.name = "EmailSendError";
    this.code = EMAIL_SEND_FAILED_CODE;
  }
}

export class OtpSendError extends Error {
  constructor() {
    super("Unable to send password reset code");
    this.name = "OtpSendError";
    this.code = OTP_SEND_FAILED_CODE;
  }
}

export const isEmailProviderFailure = (error) => {
  const providerError = error?.response?.data?.error;
  const providerErrorMessage =
    typeof providerError === "string"
      ? providerError
      : providerError?.message || "";
  const providerReasons = Array.isArray(error?.response?.data?.errors)
    ? error.response.data.errors
        .map((item) => item?.reason || item?.message)
        .join(" ")
    : "";
  const details = [
    error?.code,
    error?.message,
    providerErrorMessage,
    error?.response?.data?.error_description,
    providerReasons,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const status = Number(error?.response?.status || error?.statusCode || error?.status);

  return (
    /invalid_grant|invalid_token|autherror|unauthorized|service_unavailable|backend_error|quotaexceeded|econnreset|econnrefused|etimedout|eai_again/.test(
      details,
    ) ||
    [401, 403, 429, 500, 502, 503, 504].includes(status)
  );
};

export const toEmailDeliveryError = (error, { otp = false } = {}) => {
  if (isEmailProviderFailure(error)) return new EmailServiceError();
  return otp ? new OtpSendError() : new EmailSendError();
};

export const isEmailServiceError = (error) =>
  error instanceof EmailServiceError;

export const isEmailSendError = (error) => error instanceof EmailSendError;

export const isOtpSendError = (error) => error instanceof OtpSendError;
