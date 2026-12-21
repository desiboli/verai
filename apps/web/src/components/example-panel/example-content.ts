export interface ExampleTimeEntry {
  date: string;
  person: string;
  trade: string;
  hours: string;
  hourlyRate: string;
  amount: string;
  isEvidence: boolean;
}

export type ExampleTimeEntryField = Exclude<keyof ExampleTimeEntry, "isEvidence">;

export interface ExampleMaterialCost {
  label: string;
  amount: string;
}

export interface ExampleInvoiceContent {
  supplierName: string;
  supplierDetails: string;
  organizationNumber: string;
  invoiceNumber: string;
  pageReference: string;
  title: string;
  details: string;
  accessibleSummary: string;
  timeEntryHeadings: Record<ExampleTimeEntryField, string>;
  timeEntries: ExampleTimeEntry[];
  laborTotal: { label: string; hours: string; amount: string };
  materialHeading: string;
  materialCosts: ExampleMaterialCost[];
  materialTotal: ExampleMaterialCost;
}

export const examplePanel = {
  accessibleName: "Exempel – påhittade bolag och dokument",
  tag: "Exempel",
  sentence: "Varje fynd visar raden i fakturan och punkten i avtalet som det bygger på.",
};

const organizationNumber = "556834-2291";

const apprentice = { person: "K. Dahl", trade: "Lärling", hourlyRate: "380,00", isEvidence: false };
const fitterAtAgreedRate = {
  person: "R. Saarinen",
  trade: "Rörläggare",
  hourlyRate: "668,00",
  isEvidence: false,
};
const fitterAboveAgreedRate = {
  person: "E. Holm",
  trade: "Rörläggare",
  hourlyRate: "720,00",
  isEvidence: true,
};

export const exampleInvoice: ExampleInvoiceContent = {
  supplierName: "VATTENRÖR I VÄST AB",
  supplierDetails: `Särvägen 9, 451 50 Uddevalla  Org.nr ${organizationNumber}`,
  organizationNumber,
  invoiceNumber: "Faktura 3318",
  pageReference: "Bilaga 1, sida 2 (6)",
  title: "Specifikation ÄTA 3 – Flytt av stammar, trapphus B",
  details:
    "Projekt Kv. Tegelbruket, er ref. 2207-ÄTA3. Period 2026-10-01 – 2026-10-31. Löpande räkning.",
  accessibleSummary:
    "Faktura 3318 från Vattenrör i Väst AB, bilaga 1, sida 2. Fyndet bygger på tre markerade rader för E. Holm, rörläggare, med à-pris 720,00 kr.",
  timeEntryHeadings: {
    date: "Datum",
    person: "Personal",
    trade: "Yrke",
    hours: "Tim",
    hourlyRate: "À-pris",
    amount: "Belopp",
  },
  timeEntries: [
    { ...apprentice, date: "2026-10-05", hours: "8,0", amount: "3 040,00" },
    { ...fitterAtAgreedRate, date: "2026-10-05", hours: "8,0", amount: "5 344,00" },
    { ...fitterAtAgreedRate, date: "2026-10-06", hours: "8,0", amount: "5 344,00" },
    { ...apprentice, date: "2026-10-06", hours: "7,5", amount: "2 850,00" },
    { ...fitterAboveAgreedRate, date: "2026-10-07", hours: "10,0", amount: "7 200,00" },
    { ...fitterAboveAgreedRate, date: "2026-10-08", hours: "10,0", amount: "7 200,00" },
    { ...fitterAboveAgreedRate, date: "2026-10-09", hours: "10,0", amount: "7 200,00" },
    { ...apprentice, date: "2026-10-09", hours: "8,0", amount: "3 040,00" },
  ],
  laborTotal: { label: "Summa arbete ÄTA 3", hours: "69,5", amount: "41 218,00" },
  materialHeading: "Material och underentreprenörer",
  materialCosts: [
    { label: "Rörgrossisten Bohuslän, följesedel 55102877", amount: "4 980,00" },
    { label: "Påslag material 12 %", amount: "597,60" },
  ],
  materialTotal: { label: "Summa material", amount: "5 577,60" },
};

export const exampleFinding = {
  label: "Fynd",
  chargedHourlyRate: "720 kr per timme",
  agreedHourlyRate: "Avtalet anger 668 kr.",
  agreementClause: "Bilaga 2, punkt 1.4.",
};
