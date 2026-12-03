// Thin OpenAI shim that mimics enough of Anthropic's messages.create response
// shape that our existing code paths (which expect `resp.content[].text`) work
// without changes.

type AnthropicLike = {
  content: { type: "text"; text: string }[];
};

export async function openaiChat({
  model,
  max_tokens,
  system,
  messages,
}: {
  model: string;
  max_tokens: number;
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
}): Promise<AnthropicLike> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY missing");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_completion_tokens: max_tokens,
      messages: [
        { role: "system", content: system },
        ...messages,
      ],
    }),
  });
  if (!r.ok) {
    throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  }
  const data: any = await r.json();
  const text = data?.choices?.[0]?.message?.content ?? "";
  return { content: [{ type: "text", text }] };
}
