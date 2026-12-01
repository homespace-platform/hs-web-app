import { generateDescription, validateRequest } from "@/lib/server/listing-description/generator";
import type { ListingDescriptionRequest } from "@/types/listing-description.type";

const MAX_BODY_LENGTH = 50_000;
// Simulated "thinking" so web and mobile behave the same until a real AI call replaces the templates.
const THINKING_MS = 5000;

const reject = (message: string) => Response.json({ message }, { status: 400 });
const AI_DOWN_MESSAGE = "Trợ lý AI đang tạm ngưng nên chưa tạo được mô tả. Bạn vẫn có thể tự nhập mô tả.";

// The templates only run while the AI service answers, so the button behaves like a real AI feature.
async function aiServiceUp(): Promise<boolean> {
  const base = (process.env.NEXT_PUBLIC_GATEWAY_BASE_URL || "").replace(/\/+$/, "");
  if (!base) return false;
  try {
    const response = await fetch(`${base}/api/v1/ai/health`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    return response.ok && (await response.json().catch(() => null))?.status === "READY";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) return reject("Dữ liệu gửi lên quá lớn.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reject("Dữ liệu gửi lên không hợp lệ.");
  }
  const error = validateRequest(body);
  if (error) return reject(error);
  if (!(await aiServiceUp())) return Response.json({ message: AI_DOWN_MESSAGE }, { status: 503 });
  await new Promise((resolve) => setTimeout(resolve, THINKING_MS));
  return Response.json(generateDescription(body as ListingDescriptionRequest));
}
