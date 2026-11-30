"use client";

import { useId, useState } from "react";
import Link from "next/link";
import {
  AREA_INVALID, AREA_LABEL, BATHROOM_LABEL, BEDROOM_LABEL, COUNT_INVALID, FORM_HINT, FURNISHING_LABEL,
  FURNISHING_OPTIONS, SEARCH_BUTTON, WARD_HINT, formFields, parseAreaM2, parseCount, rentSearchFor, rentSearchQuery,
  type AnswerView, type AreaDefaults, type AreaForm, type Category, type Furnishing, type PriceAnswer,
} from "@/lib/price-model-area";

export type AreaPriceState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; defaults: AreaDefaults; view: AnswerView }
  | { status: "unavailable" }  // the model has no figures for this ward (or could not be reached)
  | { status: "no-ward" }      // a city is chosen but no ward yet
  | { status: "no-area" };     // no city chosen in the header yet

/** The shown answer, or a message for the visitor (for example: the values are outside what the model has learned). */
type Estimate = (wardId: string, category: Category, form: AreaForm) => Promise<{ view: AnswerView; answer: PriceAnswer } | { message: string }>;

const FIELD = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

/** The answer plus the pre-filled form: the visitor changes what differs from the common values and asks the model again. */
function AnswerPanel({ defaults, first, estimate }: { defaults: AreaDefaults; first: AnswerView; estimate: Estimate }) {
  const id = useId();
  const [view, setView] = useState<AnswerView | null>(first);
  // What the shown price belongs to: "search from this range" must use these, not the half-edited fields below.
  const [shown, setShown] = useState<{ answer: PriceAnswer; form: AreaForm } | null>({ answer: defaults.answer, form: defaults.form });
  const [area, setArea] = useState(String(defaults.form.areaM2).replace(".", ","));
  const [bedrooms, setBedrooms] = useState(String(defaults.form.bedroomCount ?? ""));
  const [bathrooms, setBathrooms] = useState(String(defaults.form.bathroomCount ?? ""));
  const [furnishing, setFurnishing] = useState<Furnishing>(defaults.form.furnishingStatus);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fields = formFields(defaults.category);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const areaM2 = parseAreaM2(area);
    const bedroomCount = fields.includes("bedrooms") ? parseCount(bedrooms) : null;
    const bathroomCount = fields.includes("bathrooms") ? parseCount(bathrooms) : null;
    if (areaM2 === null) return setProblem(AREA_INVALID);
    if ((fields.includes("bedrooms") && bedroomCount === null) || (fields.includes("bathrooms") && bathroomCount === null)) return setProblem(COUNT_INVALID);
    setProblem(null);
    setBusy(true);
    const form = { areaM2, bedroomCount, bathroomCount, furnishingStatus: furnishing };
    const next = await estimate(defaults.wardId, defaults.category, form);
    setBusy(false);
    if ("view" in next) {
      setView(next.view);
      setShown({ answer: next.answer, form });
    } else {
      setView(null); // never leave an old price next to a message that says these values cannot be priced
      setShown(null);
      setProblem(next.message);
    }
  };

  return (
    <>
      {view && (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">{view.title}</p>
          <p className="mt-1 text-xs text-muted-foreground">{view.subtitle}</p>
          <p className="mt-2 font-heading text-2xl font-bold text-foreground">{view.estimateLine}</p>
          <p className="text-sm text-foreground">{view.rangeLine}</p>
          <p className="text-xs text-muted-foreground">{view.perM2Line}</p>
          {shown && (
            <Link
              href={`/rent?${rentSearchQuery(rentSearchFor(defaults.category, shown.answer.low, shown.answer.high, shown.form))}`}
              className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary/5"
            >
              {SEARCH_BUTTON}
            </Link>
          )}
        </>
      )}

      <form onSubmit={submit} noValidate className="mt-4 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground">{FORM_HINT}</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${id}-area`} className="text-sm font-semibold text-foreground">{AREA_LABEL}</label>
            <input id={`${id}-area`} inputMode="decimal" autoComplete="off" value={area} onChange={(e) => setArea(e.target.value)} className={`mt-1 ${FIELD}`} />
          </div>
          {fields.includes("bedrooms") && (
            <div>
              <label htmlFor={`${id}-bed`} className="text-sm font-semibold text-foreground">{BEDROOM_LABEL}</label>
              <input id={`${id}-bed`} inputMode="numeric" autoComplete="off" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} className={`mt-1 ${FIELD}`} />
            </div>
          )}
          {fields.includes("bathrooms") && (
            <div>
              <label htmlFor={`${id}-bath`} className="text-sm font-semibold text-foreground">{BATHROOM_LABEL}</label>
              <input id={`${id}-bath`} inputMode="numeric" autoComplete="off" value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} className={`mt-1 ${FIELD}`} />
            </div>
          )}
          <div>
            <label htmlFor={`${id}-furn`} className="text-sm font-semibold text-foreground">{FURNISHING_LABEL}</label>
            <select id={`${id}-furn`} value={furnishing} onChange={(e) => setFurnishing(e.target.value as Furnishing)} className={`mt-1 ${FIELD}`}>
              {FURNISHING_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>
        <button type="submit" disabled={busy} className="mt-3 min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {busy ? "Đang tính…" : "Tính lại giá"}
        </button>
        <p aria-live="polite" className="mt-2 min-h-5 text-sm text-destructive">{problem}</p>
      </form>
      {view && <p className="text-xs text-muted-foreground">{view.footnote}</p>}
    </>
  );
}

/** Plain-language result under the "Xem giá ngay" button. The numbers are the trained model's estimate for a typical unit. */
export default function AreaPriceResult({ state, listHref, estimate }: { state: AreaPriceState; listHref: string; estimate: Estimate }) {
  if (state.status === "idle") return null;
  const link = (
    <Link href={listHref} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">
      Xem các tin đang đăng
    </Link>
  );
  return (
    <div aria-live="polite" className="mt-5 rounded-2xl border border-border bg-card p-4 shadow-sm">
      {state.status === "loading" && <p className="text-sm text-muted-foreground">Đang lấy giá ước tính…</p>}
      {state.status === "no-area" && <p className="text-sm text-muted-foreground">Hãy chọn khu vực ở thanh trên cùng để xem giá ước tính tại đó.</p>}
      {state.status === "no-ward" && <p className="text-sm text-muted-foreground">{WARD_HINT}</p>}
      {state.status === "unavailable" && (
        <>
          <p className="text-sm text-foreground">Chưa có số liệu ước tính cho khu vực này. Bạn vẫn có thể xem các tin đang đăng.</p>
          {link}
        </>
      )}
      {state.status === "ready" && (
        <>
          <AnswerPanel key={`${state.defaults.wardId}-${state.defaults.category}`} defaults={state.defaults} first={state.view} estimate={estimate} />
          {link}
        </>
      )}
    </div>
  );
}
