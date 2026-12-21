import type { ComponentProps } from "react";
import { SignInButton } from "@verai/ui/components/sign-in-button";

import type { FigmaButtonState } from "./button.reference";
import { overviewCaption } from "./sign-in-button.measure";
import {
  figmaSignInServices,
  labelByFigmaService,
  providerByFigmaService,
  signInStates,
} from "./sign-in-button.reference";

const forcedStateClassByState: Record<FigmaButtonState, string | undefined> = {
  Vila: undefined,
  Muspekare: "pseudo-hover-all",
  Nedtryckt: "pseudo-active-all",
  Fokus: "pseudo-focus-visible-all",
  Inaktiv: undefined,
};

export function SignInButtonOverview({
  onClick,
}: Pick<ComponentProps<typeof SignInButton>, "onClick">) {
  return (
    <table className="border-separate border-spacing-x-4 border-spacing-y-4 text-left">
      <caption className="pb-2 text-left text-sm font-semibold text-foreground">
        {overviewCaption}
      </caption>
      <thead>
        <tr>
          <th scope="col" className="text-sm font-semibold text-foreground">
            Tjänst
          </th>
          {signInStates.map((state) => (
            <th key={state} scope="col" className="text-sm font-semibold text-foreground">
              {state}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {figmaSignInServices.map((service) => (
          <tr key={service}>
            <th scope="row" className="text-sm font-semibold text-foreground">
              {service}
            </th>
            {signInStates.map((state) => (
              <td key={state} className={forcedStateClassByState[state]}>
                <SignInButton
                  provider={providerByFigmaService[service]}
                  className="w-75"
                  disabled={state === "Inaktiv"}
                  onClick={onClick}
                >
                  {labelByFigmaService[service]}
                </SignInButton>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
