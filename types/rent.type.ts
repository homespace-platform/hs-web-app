import type { DepositType } from "./listing.type";

export interface RentMediaItem {
  id?: string;
  type: "image" | "video";
  url: string;
  streamUrl?: string;
}

export interface RentPropertyItem {
  id: string;
  slug?: string | null;
  ownerId?: string;
  status?: string;
  operationalStatus?: string;
  title: string;
  description?: string;
  floor?: string;
  location: string;
  district: string;
  ward?: string;
  provinceCode?: string;
  provinceName?: string;
  wardCode?: string;
  city: string;
  priceMillion: number;
  depositType?: DepositType;
  depositAmount?: number | null;
  depositMonths?: number | null;
  beds: number;
  baths: number;
  areaM2: number;
  images: string[];
  videos?: Array<{
    id?: string;
    url: string;
    streamUrl?: string;
  }>;
  mediaItems?: RentMediaItem[];
  isVerified: boolean;
  isPriority?: boolean;
  hasVideo?: boolean;
  category: "apartment" | "house" | "office" | "commercial" | "studio" | "room" | "villa";
  categoryLabel: string;
  timeAgo: string;
  photosCount: number;
  viewCount?: number;
  viewsCount?: number;
  details?: Record<string, unknown>;
  landlord: {
    id?: string;
    name: string;
    avatar?: string;
    role: string;
    listingsCount: number;
    phone?: string;
    joinedYears?: number;
    activityStatus?: string;
  };
}
