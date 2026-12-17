"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, MailCheck, X } from "lucide-react";
import { isOtpCooldown, otpService, type OtpPurpose } from "@/services/otp.service";
import { getApiErrorMessage } from "@/utils/apiError";

type Props = {
  purpose: OtpPurpose;
  title?: string;
  onVerified: (grant: string) => void;
  onClose: () => void;
};

/** Reusable email-OTP prompt: sends the code on open, checks it, and hands back a short-lived grant. */
export default function OtpVerifyDialog({ purpose, title = "Xác thực để xem thông tin", onVerified, onClose }: Props) {
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const started = useRef(false);

  const send = useCallback(async () => {
    setSending(true);
    setError(null);
    try {
      const result = await otpService.requestCode(purpose);
      setMaskedEmail(result.maskedEmail);
      setCooldown(result.resendAfterSeconds);
    } catch (err) {
      if (isOtpCooldown(err)) {
        // A code went out under a minute ago: let the user type it instead of blocking them.
        setCooldown(60);
      } else {
        setError(getApiErrorMessage(err, "Không gửi được mã. Vui lòng thử lại."));
      }
    } finally {
      setSending(false);
    }
  }, [purpose]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void send();
  }, [send]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (code.length !== 6 || checking) return;
    setChecking(true);
    setError(null);
    try {
      onVerified(await otpService.verifyCode(purpose, code));
    } catch (err) {
      setError(getApiErrorMessage(err, "Mã không đúng. Vui lòng thử lại."));
      setCode("");
    } finally {
      setChecking(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <form
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
              <MailCheck className="h-5 w-5" />
            </span>
            <h2 className="text-base font-bold text-foreground">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-sm text-muted-foreground">
          {sending && !maskedEmail
            ? "Đang gửi mã xác thực..."
            : maskedEmail
              ? <>Mã gồm 6 số đã được gửi tới <b className="text-foreground">{maskedEmail}</b>. Mã có hiệu lực trong 5 phút.</>
              : "Nhập mã 6 số đã được gửi tới email của bạn."}
        </p>

        <input
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          placeholder="••••••"
          aria-label="Mã xác thực 6 số"
          className="w-full rounded-xl border border-border bg-background px-3 py-3 text-center font-mono text-2xl tracking-[0.5em] outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        />

        {error && <p className="text-xs text-destructive" role="alert">{error}</p>}

        <button
          type="submit"
          disabled={code.length !== 6 || checking}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {checking && <LoaderCircle className="h-4 w-4 animate-spin" />}Xác nhận
        </button>
        <button
          type="button"
          onClick={() => void send()}
          disabled={sending || cooldown > 0}
          className="w-full text-center text-xs font-medium text-primary disabled:text-muted-foreground"
        >
          {cooldown > 0 ? `Gửi lại mã sau ${cooldown}s` : "Gửi lại mã"}
        </button>
      </form>
    </div>,
    document.body,
  );
}
