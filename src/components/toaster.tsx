"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            "rounded-md border border-border bg-card text-card-foreground shadow-md",
          description: "text-muted-foreground",
        },
      }}
    />
  );
}
