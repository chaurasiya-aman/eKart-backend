import sendMail from "../config/mailer.js";
import "dotenv/config";
import { toEmailDeliveryError } from "./emailServiceError.js";

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => {
    const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return replacements[character];
  });

export const verifyEmail = async (token, user) => {
  try {
    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

    const info = await sendMail({
      to: user.email,
      subject: "Verify Your Email Address",
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h2>Hello ${escapeHtml(user.firstName)},</h2>
          <p>Thank you for registering with eKart.</p>
          <p>Please verify your email address by clicking below:</p>
          <a 
            href="${clientUrl}/verify/${token}"
            style="
              display: inline-block;
              padding: 12px 20px;
              background: #111827;
              color: #fff;
              text-decoration: none;
              border-radius: 6px;
            "
          >
            Verify Email
          </a>
          <p style="margin-top: 20px;">This link will expire in 10 minutes.</p>
          <p>If you did not create this account, ignore this email.</p>
          <p>Thanks,<br/>eKart Team</p>
        </div>
      `,
    });

    return info;
  } catch (error) {
    const deliveryError = toEmailDeliveryError(error);
    console.error("Verification email delivery failed:", deliveryError.code);
    throw deliveryError;
  }
};
