import { z } from "zod";
import { readDocument } from "./factory-catalog.ts";

const syntheticCells = {
  "invoice:B2": "650,00",
  "agreement:B2": "605,00",
  "report:B2": "3,50",
};

function hundredths(cell: keyof typeof syntheticCells) {
  return BigInt(syntheticCells[cell].replace(",", ""));
}

function decimal(value: bigint) {
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}

export function rehearseInvoice() {
  const charged = hundredths("invoice:B2");
  const agreed = hundredths("agreement:B2");
  const hours = hundredths("report:B2");
  const discrepancy = (charged - agreed) * hours;
  if (discrepancy <= 0n || discrepancy % 100n !== 0n) throw new Error("Invalid synthetic scenario");

  const expected = z.strictObject({
    finding: z.strictObject({
      status: z.literal("finding"),
      amount: z.literal(decimal(discrepancy / 100n)),
      currency: z.literal("SEK"),
      trail: z.strictObject({
        chargedHourlyRate: z.literal(decimal(charged)),
        agreedHourlyRate: z.literal(decimal(agreed)),
        hours: z.literal(decimal(hours)),
      }),
      locations: z.strictObject({
        chargedHourlyRate: z.literal("invoice:B2"),
        agreedHourlyRate: z.literal("agreement:B2"),
        hours: z.literal("report:B2"),
      }),
    }),
    missing: z.strictObject({ status: z.literal("not_reviewed_missing"), amount: z.null() }),
    unreliable: z.strictObject({ status: z.literal("not_reviewed_unreliable"), amount: z.null() }),
  });
  return expected.parse(readDocument("tests/fixtures/invoice-review.json"));
}
