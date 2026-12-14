/* eslint-disable @typescript-eslint/no-require-imports -- Run the actual payment component with an isolated button. */
const { loadTs } = require("./ts-loader.cjs");
module.exports = loadTs("components/payment/PaymentHandover.tsx", {
  "@/components/ui/button": { Button: "button" },
  "@/validation/payment-handover": loadTs("validation/payment-handover.ts"),
});
