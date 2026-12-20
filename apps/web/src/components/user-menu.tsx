import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@verai/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@verai/ui/components/dropdown-menu";
import { Skeleton } from "@verai/ui/components/skeleton";

import { authClient } from "@/lib/auth-client";

const signOutFailure = "Det gick inte att logga ut. Försök igen.";

export default function UserMenu() {
  const navigate = useNavigate();
  const { data: session, isPending } = authClient.useSession();

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) {
      toast.error(signOutFailure);
      return;
    }
    try {
      await navigate({ to: "/" });
    } catch {
      toast.error("Du är utloggad. Det gick inte att öppna startsidan. Ladda om sidan.");
    }
  }

  if (isPending) {
    return <Skeleton className="h-9 w-24" />;
  }

  if (!session) {
    return (
      <Link to="/login">
        <Button variant="outline">Logga in</Button>
      </Link>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        {session.user.name}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="bg-card">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Mitt konto</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>{session.user.email}</DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              signOut().catch(() => toast.error(signOutFailure));
            }}
          >
            Logga ut
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
