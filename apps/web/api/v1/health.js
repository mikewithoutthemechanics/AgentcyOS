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
    time: new Date().toISOString(),
  });
}
