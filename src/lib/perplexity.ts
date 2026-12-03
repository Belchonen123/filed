// Perplexity wrapper. Returns a short factual answer with citations.

export type PerplexityAnswer = {
  text: string;
  citations: string[];
  model: string;
};

const MODEL = "sonar"; // fast, web-grounded; swap to "sonar-pro" for deeper

export async function perplexitySearch(
  query: string,
  systemHint = "Be concise. Prefer official sources. If asked for a mailing address, return the full address in one line.",
): Promise<PerplexityAnswer> {
  const key = process.env.PERPLEXITY_API_KEY;
  if (!key) throw new Error("PERPLEXITY_API_KEY missing");
  const r = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: systemHint },
        { role: "user", content: query },
      ],
      max_tokens: 600,
    }),
  });
  if (!r.ok) {
    throw new Error(`Perplexity ${r.status}: ${(await r.text()).slice(0, 200)}`);
  }
  const data: any = await r.json();
  return {
    text: data?.choices?.[0]?.message?.content ?? "",
    citations: data?.citations ?? [],
    model: data?.model ?? MODEL,
  };
}
