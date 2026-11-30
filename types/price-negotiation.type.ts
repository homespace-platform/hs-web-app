import type { PriceNegotiationStatus } from "@/lib/price-negotiation";

export interface PriceNegotiationResponse {
  id: string;
  listingId: string;
  listingTitle?: string | null;
  // Newer fields: may be absent until the Core API deploys them.
  listingSlug?: string | null;
  listingThumbnailUrl?: string | null;
  ownerId: string;
  renterId: string;
  renterName?: string | null;
  renterAvatarUrl?: string | null;
  renterVerified?: boolean;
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
