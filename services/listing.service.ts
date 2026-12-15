import axios from "axios";
import axiosClient from "@/lib/axios-client";
import keycloak from "@/lib/keycloak";
import type { ApiResponse, PageResponse } from "@/types/api.type";
import type {
  CreateListingRequest,
  CreateListingResponse,
  ListingCategory,
  ListingDetailResponse,
  ListingOptionsResponse,
  ListingResponse,
  ListingStatus,
  MyListingSummaryResponse,
  PublicListingQueryParams,
  PublicListingSummaryResponse,
} from "@/types/listing.type";

export interface MyListingsQueryParams {
  page?: number;
  size?: number;
  status?: ListingStatus;
  branchId?: string;
  keyword?: string;
}

const listingService = {
  async report(listingId: string, reason: string) {
    await axiosClient.post(`/api/v1/listings/${encodeURIComponent(listingId)}/reports`, { reason });
  },

  /**
   * Lấy danh mục tùy chọn (tiện ích, nội thất) công khai
   */
  async getPublicOptions(category: ListingCategory): Promise<ListingOptionsResponse> {
    const response = await axios.get<ApiResponse<ListingOptionsResponse>>(
      `${process.env.NEXT_PUBLIC_GATEWAY_BASE_URL}/api/v1/public/listing-catalog`,
      { params: { category } },
    );
    return response.data.result;
  },

  /**
   * Lấy danh sách tin đăng của tài khoản hiện tại
   */
  async getMyListings(params: MyListingsQueryParams = {}): Promise<PageResponse<MyListingSummaryResponse>> {
    const { page = 1, size, status, branchId, keyword } = params;
    const response = await axiosClient.get<PageResponse<MyListingSummaryResponse>>(
      "/api/v1/listings/me",
      {
        params: {
          page,
          ...(size ? { size } : {}),
          ...(status ? { status } : {}),
          ...(branchId ? { branchId } : {}),
          ...(keyword && keyword.trim() ? { keyword: keyword.trim() } : {}),
        },
      },
    );
    return response.data;
  },

  /**
   * Lấy số lượng tin đăng theo từng trạng thái (cho tab filter)
   */
  async getMyListingCounts(): Promise<Record<string, number>> {
    const response = await axiosClient.get<ApiResponse<Record<string, number>>>(
      "/api/v1/listings/me/counts",
    );
    return response.data.result;
  },

  /**
   * Lấy chi tiết bài đăng của chính mình theo ID (dành cho chủ tin trong Dashboard, hỗ trợ mọi trạng thái: Đang hiển thị, Đã ẩn, Chờ duyệt, v.v.)
   */
  async getMyListingById(listingId: string): Promise<ListingDetailResponse> {
    const response = await axiosClient.get<ApiResponse<ListingDetailResponse>>(
      `/api/v1/listings/${listingId}`,
    );
    return response.data.result;
  },

  /** Server checks public visibility, ownership or the viewer's related rental request. */
  async getAccessibleById(listingId: string): Promise<ListingDetailResponse> {
    const response = await axiosClient.get<ApiResponse<ListingDetailResponse>>(
      `/api/v1/listings/${encodeURIComponent(listingId)}`,
    );
    return response.data.result;
  },

  /** Same access rules as getAccessibleById, addressed by the public slug. */
  async getAccessibleBySlug(slug: string): Promise<ListingDetailResponse> {
    const response = await axiosClient.get<ApiResponse<ListingDetailResponse>>(
      `/api/v1/listings/by-slug/${encodeURIComponent(slug)}`,
    );
    return response.data.result;
  },

  /** Public detail by slug (PUBLISHED or RESERVED). */
  async getBySlug(slug: string): Promise<ListingDetailResponse> {
    const baseUrl = process.env.NEXT_PUBLIC_GATEWAY_BASE_URL || "";
    const response = await axios.get<ApiResponse<ListingDetailResponse>>(
      `${baseUrl}/api/v1/public/listings/by-slug/${encodeURIComponent(slug)}`,
    );
    return response.data.result;
  },

  /**
   * Lấy chi tiết bài đăng công khai (PUBLISHED hoặc RESERVED); không cấp quyền xem tin riêng tư.
   */
  async getById(listingId: string): Promise<ListingDetailResponse> {
    const baseUrl = process.env.NEXT_PUBLIC_GATEWAY_BASE_URL || "";
    const response = await axios.get<ApiResponse<ListingDetailResponse>>(
      `${baseUrl}/api/v1/public/listings/${listingId}`,
    );
    return response.data.result;
  },

  /**
   * Ghi nhận lượt xem bài đăng (có cơ chế chống spam backend)
   */
  async recordView(listingId: string): Promise<{ viewCount: number; counted: boolean }> {
    try {
      const baseUrl = process.env.NEXT_PUBLIC_GATEWAY_BASE_URL || "";
      const response = await axios.post<ApiResponse<{ viewCount: number; counted: boolean }>>(
        `${baseUrl}/api/v1/public/listings/${listingId}/view`,
      );
      return response.data?.result ?? { viewCount: 0, counted: false };
    } catch {
      return { viewCount: 0, counted: false };
    }
  },

  /**
   * Tạo mới hoặc Cập nhật tin đăng (Upsert)
   */
  async upsert(request: CreateListingRequest): Promise<CreateListingResponse> {
    const response = await axiosClient.post<ApiResponse<CreateListingResponse>>(
      "/api/v1/listings/upsert",
      request,
    );
    return response.data.result;
  },

  /**
   * Chủ tin tự đổi trạng thái bài đăng (ẩn tin, đã cho thuê, cho thuê ngoài hệ thống,
   * hiển thị lại, gửi duyệt lại)
   */
  async changeStatus(
    listingId: string,
    status: ListingStatus,
    reason?: string,
  ): Promise<ListingDetailResponse> {
    const response = await axiosClient.patch<ApiResponse<ListingDetailResponse>>(
      `/api/v1/listings/${listingId}/status`,
      { status, reason: reason?.trim() || undefined },
    );
    return response.data.result;
  },

  /**
   * Ẩn bài đăng của chính chủ
   */
  async hide(listingId: string): Promise<ListingDetailResponse> {
    return this.changeStatus(listingId, "HIDDEN");
  },

  /**
   * Lấy danh sách tin công khai cho client (Public API) có phân trang, bộ lọc và sắp xếp
   */
  async getPublicListings(
    params: PublicListingQueryParams = {},
  ): Promise<PageResponse<PublicListingSummaryResponse>> {
    const response = await axios.get<PageResponse<PublicListingSummaryResponse>>(
      `${process.env.NEXT_PUBLIC_GATEWAY_BASE_URL}/api/v1/public/listings`,
      { params },
    );
    return response.data;
  },

  /** Fixed 5 home metros. Optional category: HOUSE | APARTMENT | ROOM. */
  async getCityListingCounts(
    category?: ListingCategory,
  ): Promise<Array<{ cityId: string; count: number }>> {
    const response = await axios.get<ApiResponse<Array<{ cityId: string; count: number }>>>(
      `${process.env.NEXT_PUBLIC_GATEWAY_BASE_URL}/api/v1/public/listings/city-counts`,
      { params: category ? { category } : undefined },
    );
    return response.data.result ?? [];
  },
};

export default listingService;
