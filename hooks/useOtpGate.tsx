"use client";

import { useCallback, useRef, useState } from "react";
import OtpVerifyDialog from "@/components/common/OtpVerifyDialog";
import { isOtpRequired, otpService, type OtpPurpose } from "@/services/otp.service";

/**
 * `withGrant(run)` calls `run(grant)` with a live OTP grant, asking for a code first when there is none.
 * If the server says the grant expired, it asks once more and retries. Returns null when the user cancels.
 * Render `dialog` somewhere in the component.
 */
export function useOtpGate(purpose: OtpPurpose = "VIEW_SENSITIVE_INFO") {
  const [open, setOpen] = useState(false);
  const pending = useRef<((grant: string | null) => void) | null>(null);

  const ensureGrant = useCallback((): Promise<string | null> => {
    const existing = otpService.getGrant(purpose);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve) => {
      pending.current = resolve;
      setOpen(true);
    });
  }, [purpose]);

  const finish = useCallback((grant: string | null) => {
    setOpen(false);
    pending.current?.(grant);
    pending.current = null;
  }, []);

  const withGrant = useCallback(async <T,>(run: (grant: string) => Promise<T>): Promise<T | null> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const grant = await ensureGrant();
      if (!grant) return null;
      try {
        return await run(grant);
      } catch (error) {
        if (!isOtpRequired(error) || attempt === 1) throw error;
        otpService.clearGrant(purpose);
      }
    }
    return null;
  }, [ensureGrant, purpose]);

  const lock = useCallback(() => otpService.clearGrant(purpose), [purpose]);

  const dialog = open ? (
    <OtpVerifyDialog purpose={purpose} onVerified={finish} onClose={() => finish(null)} />
  ) : null;

  return { withGrant, lock, dialog };
}
