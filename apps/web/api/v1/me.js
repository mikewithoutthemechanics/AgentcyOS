export default function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  return res.status(401).json({
    error: "unauthorized",
    message: "Authentication not yet implemented. Coming in Phase 1.",
  });
}
