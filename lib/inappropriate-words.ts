// Must stay identical to the AI service rule and hs-mobile-app.
const BANNED = new RegExp("(?<![\\p{L}\\p{N}_])(?:địt|đụ|đéo|lồn|cặc|buồi|đĩ|vcl|vkl|đmm|đcm|clgt)(?![\\p{L}\\p{N}_])", "iu");

/** Labels (deduplicated, in input order) of the fields whose text contains a banned word. */
export function findInappropriateFields(fields: { label: string; text?: string | null }[]): string[] {
  return [...new Set(fields.filter((f) => f.text && BANNED.test(f.text.normalize("NFC"))).map((f) => f.label))];
}
