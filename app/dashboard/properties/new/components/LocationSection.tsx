import VietmapAddressPicker from "@/components/address/VietmapAddressPicker";
import type { VietmapAddress } from "@/services/vietmap.service";
import type { UserAddress } from "@/types/user.type";
import type { FormErrors } from "../types";
import FormSectionWrapper from "./FormSectionWrapper";
import { PolicyNotice } from "@/components/common/PolicyDialog";
import type { PropertyBranch } from "@/services/branch.service";
import FormField, { selectClass } from "./FormField";
export type AddressMode = "saved" | "new";
type Props = { branches?: PropertyBranch[]; branchId?: string; onSelectBranch: (branchId: string) => void; addressMode: AddressMode; savedUserAddress: UserAddress | null; value: VietmapAddress | null;
  errors: FormErrors; isBranchSelected?: boolean; onAddressModeChange: (mode: AddressMode) => void;
  onChange: (value: VietmapAddress | null) => void };
export default function LocationSection({ branches, branchId, onSelectBranch, addressMode, savedUserAddress, value, errors, isBranchSelected = false, onAddressModeChange, onChange }: Props) {
  return <FormSectionWrapper id="section-location" stepNumber={2} title="Vị trí" description="Chọn chi nhánh có sẵn địa chỉ, hoặc chọn địa chỉ từ Vietmap.">
    {/* A branch carries its own address, so it lives with the address picker. */}
    <FormField id="field-branch" label="Chi nhánh / Tòa nhà" hint="Chọn chi nhánh để tự động gán địa chỉ và thông tin." className="mb-4">
      <select value={branchId || ""} onChange={(e) => onSelectBranch(e.target.value)} className={selectClass}>
        <option value="">-- Nhà cho thuê độc lập (không chọn chi nhánh) --</option>
        {(branches || []).map((b) => <option key={b.id} value={b.id}>{b.name} {b.code ? `(${b.code})` : ""} - {b.display}</option>)}
      </select>
    </FormField>
    <div id="field-street-line" className="space-y-4">
      {!isBranchSelected && <div className="flex flex-wrap gap-2">
        {savedUserAddress && <button type="button" onClick={() => onAddressModeChange("saved")} className={addressMode === "saved" ? "min-h-11 rounded-xl border border-primary px-4 text-sm font-semibold text-primary" : "min-h-11 rounded-xl border px-4 text-sm"}>Dùng địa chỉ hồ sơ</button>}
        <button type="button" onClick={() => onAddressModeChange("new")} className={addressMode === "new" ? "min-h-11 rounded-xl border border-primary px-4 text-sm font-semibold text-primary" : "min-h-11 rounded-xl border px-4 text-sm"}>Chọn địa chỉ mới</button>
      </div>}
      {addressMode === "saved" && savedUserAddress && !isBranchSelected
        ? <div className="rounded-xl border p-4 text-sm"><p>{savedUserAddress.display}</p><PolicyNotice className="mt-3" title="Địa chỉ của tin đăng" summary="Địa chỉ được sao chép riêng cho tin đăng." text="Địa chỉ được sao chép riêng cho tin đăng, không liên kết thay đổi với địa chỉ hồ sơ." /></div>
        : <VietmapAddressPicker value={value} disabled={isBranchSelected} onChange={onChange} />}
      {isBranchSelected && <p className="text-sm text-muted-foreground">Địa chỉ theo chi nhánh đã chọn.</p>}
      {errors.streetLine && <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-destructive">{errors.streetLine}</p>}
    </div>
  </FormSectionWrapper>;
}
