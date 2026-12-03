// Server-side PostHog capture stub. No-op when key absent.

export async function capture(event: string, props: Record<string, any> = {}, distinctId?: string) {
  const key = process.env.POSTHOG_API_KEY;
  if (!key) return;
  try {
    await fetch("https://us.i.posthog.com/capture/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        event,
        distinct_id: distinctId ?? "anonymous",
        properties: props,
        timestamp: new Date().toISOString(),
      }),
    });
  } catch {
    // swallow
  }
}
