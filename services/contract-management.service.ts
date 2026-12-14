import axiosClient from "@/lib/axios-client";
import type { ApiResponse } from "@/types/api.type";

export type ManagementAction = "REQUEST_STOP" | "APPROVE_STOP" | "DECLINE_STOP" | "WITHDRAW_STOP"
  | "KEEP_ACTIVE" | "REQUEST_RESUME" | "APPROVE_RESUME" | "DECLINE_RESUME" | "WITHDRAW_RESUME"
  | "CONTINUE_LEASE" | "TERMINATE" | "HANDOVER";

export interface Management {
  status: "MANAGED" | "STOP_REQUESTED" | "EXTERNAL_MANAGEMENT" | "PAUSED_INACTIVITY";
  actions: ManagementAction[];
  revision: number;
  warningAt?: string;
  respondBy?: string;
  effectiveOn?: string;
  needsElectricityStart?: boolean;
  needsWaterStart?: boolean;
  complaintId?: string;
  winner?: "TENANT" | "LANDLORD";
  refundPaymentId?: string;
  winnerChoiceDueAt?: string | null;
  winnerChoice?: "TERMINATE" | "CONTINUE_LEASE";
  handoverAt?: string;
}

const route = (id: string) => `/api/v1/contracts/${encodeURIComponent(id)}/management`;

export const contractManagementService = {
  async get(id: string) {
    const { data } = await axiosClient.get<ApiResponse<Management>>(route(id));
    return data.result;
  },
  async act(id: string, action: ManagementAction, payload: {
    revision: number; complaintId?: string; electricityStart?: number; waterStart?: number;
  }) {
    const { data } = await axiosClient.post<ApiResponse<Management>>(`${route(id)}/${action}`, payload);
    return data.result;
  },
};
