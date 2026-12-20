import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import z from "zod";
import { Button } from "@verai/ui/components/button";
import { Input } from "@verai/ui/components/input";
import { Label } from "@verai/ui/components/label";

import { authClient } from "@/lib/auth-client";

import Loader from "./loader";

const failureMessage = "Det gick inte att logga in. Försök igen.";

export default function SignInForm({ onSwitchToSignUp }: { onSwitchToSignUp: () => void }) {
  const navigate = useNavigate({
    from: "/",
  });
  const { isPending } = authClient.useSession();

  const form = useForm({
    defaultValues: {
      email: "",
      password: "",
    },
    onSubmit: async ({ value }) => {
      const { error } = await authClient.signIn.email(value);
      if (error) {
        toast.error(failureMessage);
        return;
      }
      try {
        await navigate({ to: "/dashboard" });
        toast.success("Du är inloggad.");
      } catch {
        toast.error("Du är inloggad. Det gick inte att öppna översikten. Ladda om sidan.");
      }
    },
    validators: {
      onSubmit: z.object({
        email: z.email("Ange en giltig e-postadress."),
        password: z.string().min(8, "Ange minst 8 tecken i lösenordet."),
      }),
    },
  });

  if (isPending) {
    return <Loader />;
  }

  return (
    <div className="mx-auto mt-10 w-full max-w-md p-6">
      <h1 className="mb-6 text-center text-3xl font-bold">Välkommen tillbaka</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          form.handleSubmit().catch(() => toast.error(failureMessage));
        }}
        className="space-y-4"
      >
        <div>
          <form.Field name="email">
            {(field) => (
              <div className="space-y-2">
                <Label htmlFor={field.name}>E-post</Label>
                <Input
                  id={field.name}
                  name={field.name}
                  type="email"
                  aria-invalid={!field.state.meta.isValid}
                  aria-describedby={field.state.meta.isValid ? undefined : `${field.name}-error`}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
                {!field.state.meta.isValid && (
                  <p id={`${field.name}-error`} className="text-destructive">
                    {field.state.meta.errors.map((error) => error?.message).join(" ")}
                  </p>
                )}
              </div>
            )}
          </form.Field>
        </div>

        <div>
          <form.Field name="password">
            {(field) => (
              <div className="space-y-2">
                <Label htmlFor={field.name}>Lösenord</Label>
                <Input
                  id={field.name}
                  name={field.name}
                  type="password"
                  aria-invalid={!field.state.meta.isValid}
                  aria-describedby={field.state.meta.isValid ? undefined : `${field.name}-error`}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
                {!field.state.meta.isValid && (
                  <p id={`${field.name}-error`} className="text-destructive">
                    {field.state.meta.errors.map((error) => error?.message).join(" ")}
                  </p>
                )}
              </div>
            )}
          </form.Field>
        </div>

        <form.Subscribe
          selector={(state) => ({ canSubmit: state.canSubmit, isSubmitting: state.isSubmitting })}
        >
          {({ canSubmit, isSubmitting }) => (
            <Button type="submit" className="w-full" disabled={!canSubmit || isSubmitting}>
              {isSubmitting ? "Loggar in…" : "Logga in"}
            </Button>
          )}
        </form.Subscribe>
      </form>

      <div className="mt-4 text-center">
        <Button variant="link" onClick={onSwitchToSignUp}>
          Saknar du konto? Skapa konto
        </Button>
      </div>
    </div>
  );
}
