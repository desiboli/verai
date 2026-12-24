import { CircleQuestionMark, TriangleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "@verai/ui/lib/utils";

type NoticeTone = "neutral" | "error";

type NoticeProps = {
  attempt: number;
  notice?: { tone: NoticeTone; message: string };
};

const appearanceByTone = {
  neutral: {
    Icon: CircleQuestionMark,
    boxClassName: "bg-muted text-muted-foreground",
    iconClassName: "text-foreground",
  },
  error: {
    Icon: TriangleAlert,
    boxClassName: "bg-destructive-soft text-destructive-ink",
    iconClassName: "text-destructive-ink",
  },
} as const;

function NoticeBox({ tone, message }: { tone: NoticeTone; message: string }) {
  const { Icon, boxClassName, iconClassName } = appearanceByTone[tone];
  return (
    <span
      className={cn(
        "flex items-start gap-3 rounded-lg py-3.5 pr-4.5 pl-4 text-body-sm",
        boxClassName,
      )}
    >
      <span className={cn("shrink-0", iconClassName)}>
        <Icon aria-hidden className="size-4.5" />
      </span>
      <span className="flex-1">{message}</span>
    </span>
  );
}

function Notice({ attempt, notice }: NoticeProps) {
  const [shownAttempt, setShownAttempt] = React.useState(attempt);

  React.useEffect(() => {
    const frameRequest = requestAnimationFrame(() => setShownAttempt(attempt));
    return () => cancelAnimationFrame(frameRequest);
  }, [attempt]);

  const visibleNotice = attempt === shownAttempt && notice?.message.trim() ? notice : undefined;
  return (
    <output data-slot="notice" form="" className="block empty:absolute">
      {visibleNotice ? (
        <NoticeBox tone={visibleNotice.tone} message={visibleNotice.message} />
      ) : null}
    </output>
  );
}

export { Notice, type NoticeProps, type NoticeTone };
