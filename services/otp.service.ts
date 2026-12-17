import axios from "axios";
import axiosClient from "@/lib/axios-client";
import type { ApiResponse } from "@/types/api.type";

/** Add a new feature by adding its purpose here and in Core's OtpPurpose. */
export type OtpPurpose = "VIEW_SENSITIVE_INFO";

// The services that send the grant (kyc, bank-account) keep their own copy of this header name.
const OTP_CODE_DENIED = 2607;
const OTP_COOLDOWN = 2602;

type Grant = { value: string; expiresAt: number };
const grants = new Map<OtpPurpose, Grant>();

export const otpService = {
  /** Live grant for this purpose, or null once it has expired (the server enforces the same 5 minutes). */
  getGrant(purpose: OtpPurpose): string | null {
    const grant = grants.get(purpose);
    if (!grant || grant.expiresAt <= Date.now()) {
      grants.delete(purpose);
      return null;
    }
    return grant.value;
  },

  clearGrant(purpose: OtpPurpose) {
    grants.delete(purpose);
  },

  async requestCode(purpose: OtpPurpose): Promise<{ maskedEmail: string; resendAfterSeconds: number }> {
    const response = await axiosClient.post<ApiResponse<{ maskedEmail: string; resendAfterSeconds: number }>>(
      "/api/v1/users/me/otp/request",
      { purpose },
    );
    return response.data.result!;
  },

  async verifyCode(purpose: OtpPurpose, code: string): Promise<string> {
    const response = await axiosClient.post<ApiResponse<{ grant: string; expiresInSeconds: number }>>(
      "/api/v1/users/me/otp/verify",
      { purpose, code },
    );
    const { grant, expiresInSeconds } = response.data.result!;
    // Drop the local copy a little early so we never send a grant the server already expired.
    grants.set(purpose, { value: grant, expiresAt: Date.now() + (expiresInSeconds - 10) * 1000 });
    return grant;
  },
};

const apiCode = (error: unknown) =>
  axios.isAxiosError(error) ? (error.response?.data as { code?: number } | undefined)?.code : undefined;

/** The server refused because the grant is missing or expired. */
export const isOtpRequired = (error: unknown) => apiCode(error) === OTP_CODE_DENIED;
/** A code was already sent less than a minute ago. */
export const isOtpCooldown = (error: unknown) => apiCode(error) === OTP_COOLDOWN;
