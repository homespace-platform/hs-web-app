"use client";

import { useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useAppSelector } from "@/store/hooks";
import { CATEGORY_API } from "@/lib/price-area";
import { buildAnswerView, type AreaForm, type Category } from "@/lib/price-model-area";
import { fetchAreaDefaults, fetchAreaEstimate } from "@/services/price-model-area.service";
import AreaPriceResult, { type AreaPriceState } from "./AreaPriceResult";

const CATEGORIES = [
  { id: "house", label: "Nhà nguyên căn" },
  { id: "apartment", label: "Căn hộ chung cư" },
  { id: "room", label: "Phòng trọ" },
];

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const HIGHLIGHTS = [
  "Ước tính từ model học giá thuê của các tin đăng trên HomeSpace",
  "Lọc theo mức giá, diện tích và nội thất",
  "Chỉ để tham khảo, giá thực tế có thể thương lượng với chủ nhà",
  "Cập nhật theo lần huấn luyện model gần nhất",
];

const categoryLabelOf = (category: Category) => CATEGORIES.find((c) => CATEGORY_API[c.id] === category)?.label ?? "";

export default function LocationMapExplorer() {
  const [activeCategory, setActiveCategory] = useState("apartment");
  const [priceState, setPriceState] = useState<AreaPriceState>({ status: "idle" });
  const requestId = useRef(0);
  const { cityId, cityName, wardId, wardName } = useAppSelector((state) => state.location);

  const mapQuery = cityName?.trim()
    ? `${cityName}, Vietnam`
    : "Việt Nam";

  // A result belongs to one category: switching the chip clears it and ignores any answer still on its way.
  const selectCategory = (id: string) => {
    requestId.current += 1;
    setActiveCategory(id);
    setPriceState({ status: "idle" });
  };

  const handleViewPrice = async () => {
    if (!cityId) {
      setPriceState({ status: "no-area" });
      return;
    }
    if (!wardId) {
      setPriceState({ status: "no-ward" });
      return;
    }
    const id = ++requestId.current;
    setPriceState({ status: "loading" });
    const category = CATEGORY_API[activeCategory];
    const defaults = await fetchAreaDefaults(wardId, category); // null on any failure: shown as "unavailable"
    if (id !== requestId.current) return;
    setPriceState(defaults ? { status: "ready", defaults, view: buildAnswerView(defaults.answer, categoryLabelOf(category), wardName ?? "") } : { status: "unavailable" });
  };

  // The visitor changed the form: the trained model prices it now. Ward and category are the ones the shown result belongs to.
  const estimateForForm = async (ward: string, category: Category, form: AreaForm) => {
    const result = await fetchAreaEstimate(ward, category, form);
    return "answer" in result ? { view: buildAnswerView(result.answer, categoryLabelOf(category), wardName ?? ""), answer: result.answer } : result;
  };

  return (
    <section id="location-map" className="py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 xl:col-span-5 flex flex-col hs-reveal">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">
              Giá thuê tham khảo
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance text-foreground">
              Tham khảo giá thuê nhà
            </h2>
            <p className="mt-3 text-base text-muted-foreground max-w-2xl">
              Xem giá thuê ước tính tại khu vực bạn đã chọn trên thanh điều hướng
            </p>

            <div
              role="group"
              aria-label="Loại nhà cho thuê"
              className="flex flex-wrap items-center gap-2 mt-8"
            >
              {CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => selectCategory(cat.id)}
                    className={`min-h-11 px-4 rounded-full text-sm font-semibold transition-colors duration-200 active:scale-[0.98] cursor-pointer ${FOCUS_RING} ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={handleViewPrice}
                className={`min-h-11 px-8 rounded-xl bg-primary hover:bg-primary-dark text-primary-foreground font-semibold text-sm sm:text-base shadow-sm transition-colors duration-200 active:scale-[0.98] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
              >
                Xem giá ngay
              </button>
            </div>

            <AreaPriceResult
              state={priceState}
              estimate={estimateForForm}
              listHref={`/rent?category=${encodeURIComponent(activeCategory)}`}
            />

            <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm text-foreground">
              {HIGHLIGHTS.map((text) => (
                <li key={text} className="flex items-start gap-2.5 leading-6">
                  <CheckCircle2
                    aria-hidden="true"
                    className="w-4 h-4 mt-1 text-primary shrink-0"
                  />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 xl:col-span-7 rounded-3xl border border-border bg-card p-2 sm:p-3 shadow-sm overflow-hidden">
            <div className="relative w-full h-[320px] sm:h-[400px] lg:h-[440px] rounded-2xl overflow-hidden bg-muted">
              <iframe
                title={`Bản đồ tham khảo giá ${cityName || "Việt Nam"}`}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=12&output=embed`}
                className="absolute inset-0 w-full h-full"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
