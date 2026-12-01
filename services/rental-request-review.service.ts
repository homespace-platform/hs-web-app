import axiosClient from "@/lib/axios-client";
import type { ApiResponse } from "@/types/api.type";
import type { RentalReview } from "@/types/rental-request.type";

/** AI ranking of competing PENDING requests of one listing (read-only; never accepts or rejects). */
const rentalRequestReviewService = {
  async review(listingId: string): Promise<RentalReview> {
    const response = await axiosClient.post<ApiResponse<RentalReview>>("/api/v1/ai/agent/rental-requests/review", { listingId });
    return response.data.result;
  },
};

export default rentalRequestReviewService;
