"use client";

import posthog from "posthog-js";

let initialized = false;

function ensureInit() {
  if (initialized) return;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return;
  posthog.init(key, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    capture_pageview: "history_change",
    person_profiles: "identified_only",
    autocapture: true,
  });
  initialized = true;
}

export function track(event: string, props?: Record<string, any>) {
  ensureInit();
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  posthog.capture(event, props);
}

export function identify(clerkId: string, props?: Record<string, any>) {
  ensureInit();
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  posthog.identify(clerkId, props);
}
