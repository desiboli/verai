import cushionApproved from "./cushion-approved.svg";
import cushionDecision from "./cushion-decision.svg";
import cushionEvidence from "./cushion-evidence.svg";
import { exampleInvoice, examplePanel } from "./example-content";
import { ExampleFinding } from "./example-finding";
import { ExampleInvoice } from "./example-invoice";

export function ExamplePanel() {
  return (
    <figure
      aria-label={examplePanel.accessibleName}
      className="relative isolate size-full min-h-160 min-w-202 overflow-hidden rounded-xl bg-verai text-foreground"
    >
      <figcaption className="absolute top-13 left-16 z-10 flex w-125 flex-col gap-3">
        <span className="self-start rounded-full bg-card px-3 py-1.25 text-caption font-medium whitespace-nowrap text-foreground">
          {examplePanel.tag}
        </span>
        <p className="font-heading text-heading-lg">{examplePanel.sentence}</p>
      </figcaption>
      <img
        src={cushionDecision}
        alt=""
        data-slot="example-cushion-decision"
        className="pointer-events-none absolute -top-48.5 -right-65 size-155 rotate-14"
      />
      <img
        src={cushionApproved}
        alt=""
        data-slot="example-cushion-approved"
        className="pointer-events-none absolute -bottom-40 -left-47 size-135 -rotate-12"
      />
      <img
        src={cushionEvidence}
        alt=""
        data-slot="example-cushion-evidence"
        className="pointer-events-none absolute -right-36.75 -bottom-34.75 size-120"
      />
      <p className="sr-only">{exampleInvoice.accessibleSummary}</p>
      <ExampleInvoice className="absolute top-55.5 -bottom-11.5 left-16 min-h-175 w-125" />
      <ExampleFinding className="absolute top-112 left-144.5 w-51.5" />
      <div aria-hidden="true">
        <div
          data-slot="example-connector-dot"
          className="absolute top-130 left-132.5 size-3 rounded-full bg-foreground"
        />
        <div
          data-slot="example-connector-line"
          className="absolute top-131.25 left-134.5 h-0.5 w-10.5 bg-foreground"
        />
      </div>
    </figure>
  );
}
