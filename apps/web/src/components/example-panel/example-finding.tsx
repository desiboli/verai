import { cn } from "@verai/ui/lib/utils";

import { exampleFinding } from "./example-content";
import findingFlower from "./finding-flower.svg";

export function ExampleFinding({ className }: { className?: string }) {
  return (
    <div
      data-slot="example-finding"
      className={cn(
        "flex flex-col gap-0.75 rounded-lg bg-decision pt-4 pr-5 pb-4.5 pl-4.5 text-foreground shadow-float",
        className,
      )}
    >
      <p className="flex items-center gap-1.75 pb-1 text-body-sm font-semibold">
        <img src={findingFlower} alt="" data-slot="example-finding-flower" className="size-3.75" />
        <span>{exampleFinding.label}</span>
      </p>
      <p className="font-heading text-number-md">{exampleFinding.chargedHourlyRate}</p>
      <p className="text-body-md font-medium">{exampleFinding.agreedHourlyRate}</p>
      <p className="text-body-sm text-muted-foreground">{exampleFinding.agreementClause}</p>
    </div>
  );
}
