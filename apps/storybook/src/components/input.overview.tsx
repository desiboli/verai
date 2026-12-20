import { Field, FieldLabel } from "@verai/ui/components/field";
import { Input } from "@verai/ui/components/input";

import { overviewCaption, overviewRows } from "./input.measure";
import { syntheticEmailField } from "./input.reference";

const forcedFocusClass = "pseudo-focus-visible-all";

export function InputOverview() {
  return (
    <table className="border-separate border-spacing-x-8 border-spacing-y-4 text-left">
      <caption className="pb-2 text-left text-sm font-semibold text-foreground">
        {overviewCaption}
      </caption>
      <thead>
        <tr>
          <th scope="col" className="text-sm font-semibold text-foreground">
            Läge
          </th>
          <th scope="col" className="text-sm font-semibold text-foreground">
            Fält
          </th>
        </tr>
      </thead>
      <tbody>
        {overviewRows.map((row) => (
          <tr key={row.name}>
            <th scope="row" className="align-top text-sm font-semibold text-foreground">
              {row.name}
            </th>
            <td className={row.isForcedFocus ? forcedFocusClass : undefined}>
              <Field className="w-100" error={row.errorMessage}>
                <FieldLabel>{syntheticEmailField.label}</FieldLabel>
                <Input
                  type={syntheticEmailField.type}
                  placeholder={syntheticEmailField.placeholder}
                  defaultValue={row.defaultValue}
                  readOnly={row.isReadOnly}
                />
              </Field>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
