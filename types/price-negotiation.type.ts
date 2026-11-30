import type { PriceNegotiationStatus } from "@/lib/price-negotiation";

export interface PriceNegotiationResponse {
  id: string;
  listingId: string;
  listingTitle?: string | null;
  ownerId: string;
  renterId: string;
  renterName?: string | null;
  proposedAmount: number;
  listingPriceAtRequest: number;
  currentListingPrice: number;
  message?: string | null;
  status: PriceNegotiationStatus;
  rejectReason?: string | null;
  respondBy?: string | null;
  respondedAt?: string | null;
  createdAt: string;
}

export interface CreatePriceNegotiationPayload {
  listingId: string;
  proposedAmount: number;
  message?: string;
}
