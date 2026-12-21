import type { ComponentProps } from "react";
import { Button } from "@verai/ui/components/button";
import { cn } from "@verai/ui/lib/utils";

import googleLogo from "../assets/google.svg";
import microsoftLogo from "../assets/microsoft.svg";

type SignInProvider = "microsoft" | "google";

type SignInButtonProps = Omit<
  ComponentProps<typeof Button>,
  "variant" | "size" | "type" | "render" | "nativeButton" | "className" | "children"
> & {
  provider: SignInProvider;
  className?: string;
  children: string;
};

const logoByProvider: Record<SignInProvider, string> = {
  microsoft: microsoftLogo,
  google: googleLogo,
};

function SignInButton({ provider, className, children, ...props }: SignInButtonProps) {
  return (
    <Button
      {...props}
      type="button"
      render={undefined}
      nativeButton={undefined}
      variant="outline"
      size="default"
      className={cn("h-12.5 gap-2.5", className)}
    >
      <img
        src={logoByProvider[provider]}
        alt=""
        className="pointer-events-none size-4.5 shrink-0"
      />
      {children}
    </Button>
  );
}

export { SignInButton };
