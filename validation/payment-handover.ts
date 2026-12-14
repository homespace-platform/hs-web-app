import { z } from "zod";
import type { PaymentRequest } from "@/types/payment-request.type";

export function handoverAllowed(p: PaymentRequest, payer: boolean) {
  return !p.paymentBlocked && p.totalAmount > 0 && ["AWAITING_TRANSFER", "OVERDUE", "REJECTED"].includes(p.status)
    && (payer ? p.canReportCash : p.canConfirmDirect) === true;
}

export function sameHandover(p: PaymentRequest, latest: PaymentRequest, payer: boolean) {
  return handoverAllowed(latest, payer) && p.id === latest.id && p.payerId === latest.payerId
    && p.payeeId === latest.payeeId && p.direction === latest.direction
    && p.payerReportedAt === latest.payerReportedAt && p.rejectedAt === latest.rejectedAt
    && p.totalAmount === latest.totalAmount && p.status === latest.status;
}

export const handoverSchema = z.object({
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER"]),
  handedAt: z.string().refine(value => Date.parse(value) <= Date.now(), "Hãy chọn thời điểm giao nhận đã diễn ra."),
  note: z.string().trim().max(500),
  acknowledged: z.boolean().refine(value => value, "Vui lòng xác nhận đã giao nhận đủ số tiền."),
});
