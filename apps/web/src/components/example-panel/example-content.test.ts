import { assert, describe, expect, it } from "vite-plus/test";

import { exampleFinding, exampleInvoice } from "./example-content";

function parseWithDecimals(text: string, decimals: number) {
  const compact = text.replaceAll(/\s/g, "");
  assert(
    new RegExp(`^\\d+,\\d{${decimals}}$`).test(compact),
    `"${text}" is not a Swedish number with ${decimals} decimals`,
  );
  return Number(compact.replace(",", ""));
}

const parseOre = (amount: string) => parseWithDecimals(amount, 2);
const parseTenthsOfHours = (hours: string) => parseWithDecimals(hours, 1);

function readWholeKronorInOre(sentence: string) {
  const kronor = /(\d+) kr/.exec(sentence)?.[1];
  assert(kronor, `"${sentence}" states no rate in kronor`);
  return Number(kronor) * 100;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function luhnSum(digits: string) {
  return sum(
    Array.from(digits, (digit, index) => {
      const weighted = Number(digit) * (index % 2 === 0 ? 2 : 1);
      return weighted > 9 ? weighted - 9 : weighted;
    }),
  );
}

const { timeEntries, laborTotal, materialCosts, materialTotal } = exampleInvoice;
const evidenceEntries = timeEntries.filter((entry) => entry.isEvidence);

describe("the example invoice", () => {
  it("charges hours times the hourly rate in every time entry", () => {
    expect(timeEntries).toHaveLength(8);
    for (const { date, person, hours, hourlyRate, amount } of timeEntries) {
      expect(parseTenthsOfHours(hours) * parseOre(hourlyRate), `${date} ${person}`).toBe(
        parseOre(amount) * 10,
      );
    }
  });

  it("adds the time entries up to its stated hours and labor total", () => {
    expect(sum(timeEntries.map(({ hours }) => parseTenthsOfHours(hours)))).toBe(
      parseTenthsOfHours(laborTotal.hours),
    );
    expect(sum(timeEntries.map(({ amount }) => parseOre(amount)))).toBe(
      parseOre(laborTotal.amount),
    );
  });

  it("adds the material and its 12 % markup up to the material total", () => {
    expect(materialCosts).toHaveLength(2);
    const [materialOre = 0, markupOre = 0] = materialCosts.map(({ amount }) => parseOre(amount));
    expect(markupOre * 100).toBe(materialOre * 12);
    expect(materialOre + markupOre).toBe(parseOre(materialTotal.amount));
  });

  it("carries an organization number that no real company can have", () => {
    const { organizationNumber } = exampleInvoice;
    const digits = organizationNumber.replaceAll(/\D/g, "");
    expect(organizationNumber).toMatch(/\d{6}-\d{4}$/);
    const validCheckDigits = Array.from("0123456789").filter(
      (checkDigit) => luhnSum(digits.slice(0, -1) + checkDigit) % 10 === 0,
    );
    expect(validCheckDigits).toHaveLength(1);
    expect(validCheckDigits).not.toContain(digits.at(-1));
  });
});

describe("the example finding", () => {
  it("quotes the rate of its evidence rows, above the agreed rate other fitters charge", () => {
    const chargedOre = readWholeKronorInOre(exampleFinding.chargedHourlyRate);
    const agreedOre = readWholeKronorInOre(exampleFinding.agreedHourlyRate);
    const otherFitterEntries = timeEntries.filter(
      ({ isEvidence, trade }) => !isEvidence && trade === "Rörläggare",
    );
    expect(evidenceEntries.map(({ hourlyRate }) => parseOre(hourlyRate))).toEqual([
      chargedOre,
      chargedOre,
      chargedOre,
    ]);
    expect(otherFitterEntries.map(({ hourlyRate }) => parseOre(hourlyRate))).toEqual([
      agreedOre,
      agreedOre,
    ]);
    expect(chargedOre).toBeGreaterThan(agreedOre);
  });

  it("describes the drawn page and its three evidence rows to screen readers", () => {
    const { accessibleSummary, invoiceNumber, supplierName, pageReference } = exampleInvoice;
    const pageWithoutCount = /^(.+?) \(\d+\)$/.exec(String(pageReference))?.[1];
    assert(pageWithoutCount, `"${pageReference}" is not a page reference with a page count`);
    const summary = accessibleSummary.toLowerCase();
    expect(summary).toContain(invoiceNumber.toLowerCase());
    expect(summary).toContain(supplierName.toLowerCase());
    expect(summary).toContain(pageWithoutCount.toLowerCase());
    expect(evidenceEntries).toHaveLength(3);
    for (const { person, trade, hourlyRate } of evidenceEntries) {
      expect(accessibleSummary).toContain(
        `tre markerade rader för ${person}, ${trade.toLowerCase()}, med à-pris ${hourlyRate} kr.`,
      );
    }
  });
});
