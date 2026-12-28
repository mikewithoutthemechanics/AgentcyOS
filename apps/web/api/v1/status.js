export default function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "GET") {
    return res.status(405).json({ error: "method_not_allowed" });
  }

  return res.status(200).json({
    status: "ok",
    service: "agentcyos-web-api",
    version: "0.2.0",
    uptime: `${process.uptime().toFixed(1)}s`,
    go: `node ${process.version} (vercel serverless)`,
    platform: `${process.platform}/${process.arch}`,
    persistence: "browser-local",
    postgres: "local-only",
    redis: "local-only",
    time: new Date().toISOString(),
  });
}
