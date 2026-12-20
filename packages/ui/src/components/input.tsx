import { Input as InputPrimitive } from "@base-ui/react/input";
import * as React from "react";
import { cn } from "@verai/ui/lib/utils";
import { useIsInsideField } from "../internal/field-context";

type TextInputType = "text" | "email" | "password" | "search" | "tel" | "url";

type InputProps = Omit<React.ComponentProps<"input">, "type" | "required"> & {
  type?: TextInputType;
};

function Input({ className, type, onKeyDown, "aria-invalid": ariaInvalid, ...props }: InputProps) {
  const isInsideField = useIsInsideField();
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-13 w-full min-w-0 rounded-full border border-input bg-card px-4.75 py-1 text-body-md text-foreground outline-ring transition-colors outline-none placeholder:text-placeholder read-only:border-transparent read-only:bg-muted read-only:text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid disabled:cursor-not-allowed aria-invalid:border-destructive motion-reduce:transition-none",
        className,
      )}
      {...props}
      aria-invalid={isInsideField ? false : (ariaInvalid ?? false)}
      required={undefined}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === "Enter") event.preventBaseUIHandler();
      }}
    />
  );
}

export { Input };
