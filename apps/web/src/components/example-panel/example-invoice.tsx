import { cn } from "@verai/ui/lib/utils";

import {
  exampleInvoice,
  type ExampleTimeEntry,
  type ExampleTimeEntryField,
} from "./example-content";
import styles from "./example-invoice.module.css";

const timeEntryColumns: { field: ExampleTimeEntryField; isNumber: boolean }[] = [
  { field: "date", isNumber: false },
  { field: "person", isNumber: false },
  { field: "trade", isNumber: false },
  { field: "hours", isNumber: true },
  { field: "hourlyRate", isNumber: true },
  { field: "amount", isNumber: true },
];

const timeEntryRowLayout = cn(styles.timeEntryColumns, "grid items-center px-2");
const materialRowLayout = "flex h-6 items-center justify-between px-2";
const columnAlignment = (isNumber: boolean) => (isNumber ? "text-right" : "text-left");
const timeEntryKey = ({ date, person }: ExampleTimeEntry) => `${date} ${person}`;

const { timeEntries } = exampleInvoice;
const firstEvidenceIndex = timeEntries.findIndex(({ isEvidence }) => isEvidence);
const afterEvidenceIndex = timeEntries.findLastIndex(({ isEvidence }) => isEvidence) + 1;
const entriesBeforeEvidence = timeEntries.slice(0, firstEvidenceIndex);
const evidenceEntries = timeEntries.slice(firstEvidenceIndex, afterEvidenceIndex);
const entriesAfterEvidence = timeEntries.slice(afterEvidenceIndex);

function TimeEntryRow({ entry, hasRuleBelow }: { entry: ExampleTimeEntry; hasRuleBelow: boolean }) {
  return (
    <tr className={cn(timeEntryRowLayout, "h-6", hasRuleBelow && styles.ruledRow)}>
      {timeEntryColumns.map(({ field, isNumber }) => (
        <td key={field} className={columnAlignment(isNumber)}>
          {entry[field]}
        </td>
      ))}
    </tr>
  );
}

function TimeEntryTable() {
  const { timeEntryHeadings, laborTotal } = exampleInvoice;
  return (
    <table className={cn(styles.table, "block *:block")}>
      <thead>
        <tr className={cn(timeEntryRowLayout, "h-6", styles.headingRow)}>
          {timeEntryColumns.map(({ field, isNumber }) => (
            <th key={field} scope="col" className={columnAlignment(isNumber)}>
              {timeEntryHeadings[field]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {entriesBeforeEvidence.map((entry, index) => (
          <TimeEntryRow
            key={timeEntryKey(entry)}
            entry={entry}
            hasRuleBelow={index < entriesBeforeEvidence.length - 1}
          />
        ))}
      </tbody>
      <tbody data-slot="example-evidence" className="rounded-md bg-evidence">
        {evidenceEntries.map((entry) => (
          <TimeEntryRow key={timeEntryKey(entry)} entry={entry} hasRuleBelow={false} />
        ))}
      </tbody>
      <tbody>
        {entriesAfterEvidence.map((entry) => (
          <TimeEntryRow key={timeEntryKey(entry)} entry={entry} hasRuleBelow />
        ))}
      </tbody>
      <tfoot>
        <tr className={cn(timeEntryRowLayout, "h-7.5", styles.totalRow)}>
          <th scope="row" colSpan={3} className="col-span-3 text-left">
            {laborTotal.label}
          </th>
          <td className="text-right">{laborTotal.hours}</td>
          <td colSpan={2} className="col-span-2 text-right">
            {laborTotal.amount}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

function MaterialTable() {
  const { materialCosts, materialTotal } = exampleInvoice;
  return (
    <table className={cn(styles.table, "block *:block")}>
      <tbody>
        {materialCosts.map(({ label, amount }, index) => (
          <tr
            key={label}
            className={cn(materialRowLayout, index < materialCosts.length - 1 && styles.ruledRow)}
          >
            <td>{label}</td>
            <td>{amount}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className={cn(materialRowLayout, styles.totalRow)}>
          <th scope="row">{materialTotal.label}</th>
          <td>{materialTotal.amount}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function ExampleInvoice({ className }: { className?: string }) {
  const { supplierName, supplierDetails, invoiceNumber, pageReference, title, details } =
    exampleInvoice;
  return (
    <div
      aria-hidden="true"
      data-slot="example-paper"
      className={cn(styles.paper, "rounded-sm px-8 pt-10 pb-8 shadow-paper", className)}
    >
      <div className="flex justify-between px-2">
        <div className="flex flex-col gap-0.75">
          <p className={styles.supplierName}>{supplierName}</p>
          <p className={cn(styles.secondary, "whitespace-pre")}>{supplierDetails}</p>
        </div>
        <div className={cn(styles.secondary, "flex flex-col gap-0.75 text-right")}>
          <p>{invoiceNumber}</p>
          <p>{pageReference}</p>
        </div>
      </div>
      <div className="flex flex-col gap-1 px-2 pt-6.5 pb-4">
        <p className={styles.title}>{title}</p>
        <p className={styles.secondary}>{details}</p>
      </div>
      <TimeEntryTable />
      <p className={cn(styles.sectionTitle, "px-2 pt-5 pb-1.5")}>
        {exampleInvoice.materialHeading}
      </p>
      <MaterialTable />
    </div>
  );
}
