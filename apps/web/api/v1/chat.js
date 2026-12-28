export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "method_not_allowed" });
  }

  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const { provider, apiKey, endpoint, model, systemPrompt, messages } = body;
    if (!apiKey || !provider) {
      return res.status(400).json({ error: "provider and apiKey required" });
    }

    if (provider === "anthropic") {
      const resp = await fetch(endpoint || "https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: model || "claude-sonnet-4-5",
          max_tokens: 800,
          system: systemPrompt || "",
          messages: messages || [],
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        return res.status(resp.status).json({ error: data.error?.message || "Anthropic request failed" });
      }
      const text = (data.content || [])
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("\n");
      const inputTokens = data.usage?.input_tokens || 250;
      const outputTokens = data.usage?.output_tokens || 180;
      const costUsd = Number(((inputTokens * 3 + outputTokens * 15) / 1_000_000).toFixed(5));
      return res.status(200).json({ text, provider, model, inputTokens, outputTokens, costUsd });
    }

    if (provider === "openai" || provider === "groq") {
      const target =
        endpoint ||
        (provider === "groq"
          ? "https://api.groq.com/openai/v1/chat/completions"
          : "https://api.openai.com/v1/chat/completions");
      const chosenModel =
        model || (provider === "groq" ? "llama-3.3-70b-versatile" : "gpt-4o");
      const resp = await fetch(target, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: chosenModel,
          max_tokens: 800,
          messages: [{ role: "system", content: systemPrompt || "" }, ...(messages || [])],
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        return res.status(resp.status).json({ error: data.error?.message || `${provider} request failed` });
      }
      const text = data.choices?.[0]?.message?.content || "";
      const inputTokens = data.usage?.prompt_tokens || 250;
      const outputTokens = data.usage?.completion_tokens || 180;
      const costUsd =
        provider === "groq"
          ? Number(((inputTokens * 0.59 + outputTokens * 0.79) / 1_000_000).toFixed(5))
          : Number(((inputTokens * 2.5 + outputTokens * 10) / 1_000_000).toFixed(5));
      return res.status(200).json({ text, provider, model: chosenModel, inputTokens, outputTokens, costUsd });
    }

    return res.status(400).json({ error: "Unsupported provider" });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Proxy error" });
  }
}
