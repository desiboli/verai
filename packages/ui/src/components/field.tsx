import { Field as FieldPrimitive } from "@base-ui/react/field";
import { TriangleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "@verai/ui/lib/utils";
import { InsideFieldContext } from "../internal/field-context";

type FieldProps = Omit<
  React.ComponentProps<typeof FieldPrimitive.Root>,
  "className" | "invalid" | "validate" | "validationMode" | "validationDebounceTime" | "actionsRef"
> & {
  className?: string;
  error?: string;
};

type FieldLabelProps = Omit<React.ComponentProps<typeof FieldPrimitive.Label>, "className"> & {
  className?: string;
};

function Field({ className, error, children, ...props }: FieldProps) {
  const hasError = Boolean(error?.trim());
  return (
    <FieldPrimitive.Root
      data-slot="field"
      className={cn("flex flex-col gap-2", className)}
      {...props}
      invalid={hasError}
      validate={undefined}
      validationMode={undefined}
      validationDebounceTime={undefined}
      actionsRef={undefined}
    >
      <InsideFieldContext value>{children}</InsideFieldContext>
      {hasError ? (
        <FieldPrimitive.Error data-slot="field-error" className="flex items-start gap-1.5" match>
          <TriangleAlert aria-hidden className="mt-px size-4 shrink-0 text-destructive-ink" />
          <span className="text-body-sm font-medium text-destructive-ink">{error}</span>
        </FieldPrimitive.Error>
      ) : null}
    </FieldPrimitive.Root>
  );
}

function FieldLabel({ className, ...props }: FieldLabelProps) {
  return (
    <FieldPrimitive.Label
      data-slot="field-label"
      className={cn("text-body-sm font-semibold text-foreground", className)}
      {...props}
    />
  );
}

export { Field, FieldLabel };
