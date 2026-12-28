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
    const { provider, apiKey, endpoint } = body;
    if (provider === "anthropic") {
      if (!apiKey) return res.status(200).json({ status: "not_configured", message: "No API key provided" });
      const resp = await fetch("https://api.anthropic.com/v1/models", {
        headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      });
      return res.status(200).json({
        status: resp.ok ? "connected" : "error",
        message: resp.ok ? "Authenticated with Anthropic" : `HTTP ${resp.status}`,
      });
    }
    if (provider === "openai" || provider === "groq") {
      if (!apiKey) return res.status(200).json({ status: "not_configured", message: "No API key provided" });
      const url =
        provider === "groq"
          ? "https://api.groq.com/openai/v1/models"
          : "https://api.openai.com/v1/models";
      const resp = await fetch(url, { headers: { authorization: `Bearer ${apiKey}` } });
      return res.status(200).json({
        status: resp.ok ? "connected" : "error",
        message: resp.ok ? `Authenticated with ${provider}` : `HTTP ${resp.status}`,
      });
    }
    if (provider === "vercel") {
      const resp = await fetch(endpoint || "https://agentcyos.vercel.app");
      return res.status(200).json({
        status: resp.ok ? "connected" : "error",
        message: resp.ok ? `HTTP ${resp.status} live` : `HTTP ${resp.status}`,
      });
    }
    return res.status(200).json({
      status: "not_configured",
      message: "Local-only service (connect via local Go/Node API)",
    });
  } catch (err) {
    return res.status(200).json({
      status: "error",
      message: err instanceof Error ? err.message : "Test failed",
    });
  }
}
