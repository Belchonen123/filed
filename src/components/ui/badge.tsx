import { cn } from "@/lib/utils";
import { ReactNode } from "react";

type Tone = "neutral" | "primary" | "success" | "warning" | "destructive";

const TONES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary/10 text-primary",
  success: "bg-[oklch(0.6_0.15_158/0.12)] text-[oklch(0.45_0.13_158)]",
  warning: "bg-[oklch(0.78_0.16_80/0.18)] text-[oklch(0.45_0.13_80)]",
  destructive: "bg-destructive/10 text-destructive",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
