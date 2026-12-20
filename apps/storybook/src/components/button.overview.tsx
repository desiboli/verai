import { Plus } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@verai/ui/components/button";

import { overviewButtonLabel, overviewCaption, rowLabel } from "./button.measure";
import {
  figmaButtonStates,
  figmaButtonVariants,
  sizeByFigmaSize,
  variantByFigmaType,
  type FigmaButtonState,
} from "./button.reference";

const forcedStateClassByState: Record<FigmaButtonState, string | undefined> = {
  Vila: undefined,
  Muspekare: "pseudo-hover-all",
  Nedtryckt: "pseudo-active-all",
  Fokus: "pseudo-focus-visible-all",
  Inaktiv: undefined,
};

export function ButtonOverview({ onClick }: Pick<ComponentProps<typeof Button>, "onClick">) {
  return (
    <table className="border-separate border-spacing-x-8 border-spacing-y-4 text-left">
      <caption className="pb-2 text-left text-sm font-semibold text-foreground">
        {overviewCaption}
      </caption>
      <thead>
        <tr>
          <th scope="col" className="text-sm font-semibold text-foreground">
            Typ och storlek
          </th>
          {figmaButtonStates.map((state) => (
            <th key={state} scope="col" className="text-sm font-semibold text-foreground">
              {state}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {figmaButtonVariants.map((spec) => (
          <tr key={rowLabel(spec)}>
            <th scope="row" className="text-sm font-semibold text-foreground">
              {rowLabel(spec)}
            </th>
            {figmaButtonStates.map((state) => (
              <td key={state} className={forcedStateClassByState[state]}>
                <Button
                  variant={variantByFigmaType[spec.type]}
                  size={sizeByFigmaSize[spec.size]}
                  disabled={state === "Inaktiv"}
                  onClick={onClick}
                >
                  <Plus aria-hidden />
                  {overviewButtonLabel}
                </Button>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
