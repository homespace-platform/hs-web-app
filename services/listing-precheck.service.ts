import axiosClient from "@/lib/axios-client";
import type { ApiResponse } from "@/types/api.type";
import type { CreateListingRequest } from "@/types/listing.type";
import type { ListingPolicyDefinition } from "@/types/listing-policy.type";

export type ListingPrecheckRequest = Record<string, unknown>;
export type ListingPrecheckResult = { verdict: "APPROVE" | "MANUAL" | "UNAVAILABLE"; reasons: string[] };

const POLICY_NOTES = {
  pets: "petPolicy", smoking: "smokingPolicy", sublet: "subleasePolicy",
  overnight: "overnightGuestPolicy", buildingRules: "buildingRulesPolicy", commonAreas: "sharedAmenitiesPolicy",
} as const;

/** Create/update payload (what core will receive) -> AI precheck body. */
export function toPrecheckRequest(
  payload: CreateListingRequest,
  extra: { wardId?: string | null; imageCount: number; policyDefinitions: ListingPolicyDefinition[] },
): ListingPrecheckRequest {
  const { apartmentDetail: apartment, houseDetail: house, roomDetail: room } = payload;
  const detail = apartment ?? house ?? room;
  const charge = (type: string) => {
    const c = (payload.charges ?? []).find((x) => x.chargeType === type);
    return c ? { mode: c.billingMethod, rate: c.amount ?? null } : null;
  };
  // A TEXT policy keeps its text in value; the others keep it in note.
  const noteOf = (code: string) => {
    const p = payload.policies?.find((x) => x.code === code);
    const isText = extra.policyDefinitions.some((d) => d.code === code && d.valueType === "TEXT");
    return (isText ? p?.value : p?.note)?.trim() || null;
  };
  return {
    category: payload.category,
    wardId: extra.wardId || null,
    imageCount: extra.imageCount,
    title: payload.title,
    description: payload.description,
    projectName: apartment?.projectName || null,
    block: apartment?.buildingBlock ?? null,
    unitCode: apartment?.unitCode ?? room?.roomCode ?? null,
    view: apartment?.viewDescription ?? null,
    area: payload.areaM2,
    floor: (apartment ?? room)?.floorNumber ?? null,
    totalFloors: apartment?.buildingTotalFloors ?? house?.totalFloors ?? null,
    bedrooms: (apartment ?? house)?.bedroomCount ?? null,
    bathrooms: (apartment ?? house)?.bathroomCount ?? null,
    livingRooms: (apartment ?? house)?.livingRoomCount ?? null,
    kitchens: (apartment ?? house)?.kitchenCount ?? null,
    maxOccupants: detail?.maxOccupants ?? null,
    furnishing: detail?.furnishingStatus ?? null,
    assets: (payload.furnishings ?? []).map((f) => ({ name: f.assetName, note: f.conditionNote ?? null })),
    customAmenities: payload.customAmenities ?? [],
    price: payload.pricing.amount,
    priceUnit: payload.pricing.unit,
    depositMonths: payload.pricing.depositMonths ?? null,
    minLeaseMonths: payload.pricing.minimumLeaseMonths,
    electricity: charge("ELECTRICITY"),
    water: charge("WATER"),
    customFees: (payload.charges ?? []).filter((c) => c.chargeType === "OTHER").map((c) => ({ name: c.customName ?? "", amount: c.amount ?? null })),
    policyNotes: Object.fromEntries(Object.entries(POLICY_NOTES).map(([key, code]) => [key, noteOf(code)])),
  };
}

/** Reasons to stop the submit, or null to continue. Only MANUAL blocks; AI trouble (null) never blocks posting. */
export function precheckBlockReasons(result: ListingPrecheckResult | null | undefined): string[] | null {
  if (result?.verdict !== "MANUAL") return null;
  const reasons = (result.reasons ?? []).filter((r) => r?.trim());
  return reasons.length ? reasons : ["Tin cần được điều chỉnh trước khi gửi duyệt."];
}

/** "Gửi duyệt" local gate: field errors stay inline, only the language line goes to the dialog; the AI runs only when both are clean. */
export function reviewGate(fieldErrorCount: number, inappropriateFields: string[]): { dialog: string[]; runAi: boolean } {
  const dialog = inappropriateFields.length ? [`Ngôn từ không phù hợp ở: ${inappropriateFields.join(", ")}.`] : [];
  return { dialog, runAi: !fieldErrorCount && !dialog.length };
}

const listingPrecheckService = {
  async precheck(body: ListingPrecheckRequest): Promise<ListingPrecheckResult> {
    const response = await axiosClient.post<ApiResponse<ListingPrecheckResult>>("/api/v1/ai/agent/listings/precheck", body, { timeout: 15000 });
    return response.data.result;
  },
};

export default listingPrecheckService;
