import axiosClient from "@/lib/axios-client";
import type { ApiResponse, PageResponse } from "@/types/api.type";
import type { CreatePriceNegotiationPayload, PriceNegotiationResponse } from "@/types/price-negotiation.type";

const BASE = "/api/v1/price-negotiations";
type Item = PriceNegotiationResponse;

const priceNegotiationService = {
  async create(payload: CreatePriceNegotiationPayload): Promise<Item> {
    return (await axiosClient.post<ApiResponse<Item>>(BASE, payload)).data.result;
  },

  /** `status` is comma-separated (e.g. "REJECTED,AUTO_REJECTED"); omitted = all statuses. */
  async getMy(params?: { status?: string; page?: number; size?: number }): Promise<PageResponse<Item>> {
    return (await axiosClient.get<PageResponse<Item>>(`${BASE}/my`, {
      params: { status: params?.status || undefined, page: params?.page ?? 1, size: params?.size ?? 10 },
    })).data;
  },

  async getOwner(params?: { listingId?: string; status?: string; page?: number; size?: number }): Promise<PageResponse<Item>> {
    return (await axiosClient.get<PageResponse<Item>>(`${BASE}/owner`, {
      params: { listingId: params?.listingId || undefined, status: params?.status || undefined, page: params?.page ?? 1, size: params?.size ?? 10 },
    })).data;
  },

  /** One proposal; only its landlord or renter may read it (404 otherwise). */
  async getById(id: string): Promise<Item> {
    return (await axiosClient.get<ApiResponse<Item>>(`${BASE}/${encodeURIComponent(id)}`)).data.result;
  },

  /** The viewer's latest proposal on a listing; null when none or when the call fails. */
  async getMyByListing(listingId: string): Promise<Item | null> {
    try {
      return (await axiosClient.get<ApiResponse<Item | null>>(`${BASE}/by-listing/${listingId}/mine`)).data.result ?? null;
    } catch {
      return null;
    }
  },

  async cancel(id: string): Promise<Item> {
    return (await axiosClient.put<ApiResponse<Item>>(`${BASE}/${id}/cancel`)).data.result;
  },

  async accept(id: string): Promise<Item> {
    return (await axiosClient.put<ApiResponse<Item>>(`${BASE}/${id}/accept`)).data.result;
  },

  async reject(id: string, reason?: string): Promise<Item> {
    return (await axiosClient.put<ApiResponse<Item>>(`${BASE}/${id}/reject`, { reason: reason || undefined })).data.result;
  },
};

export default priceNegotiationService;
