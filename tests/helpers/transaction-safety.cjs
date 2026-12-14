/* eslint-disable @typescript-eslint/no-require-imports -- Render the actual reminders without the dialog portal. */
const React = require("react");
const { loadTs } = require("./ts-loader.cjs");
module.exports = loadTs("components/payment/TransactionSafetyNotice.tsx", {
  "@/components/common/PolicyDialog": {
    PolicyNotice: ({ summary }) => React.createElement("aside", null, summary),
  },
});
