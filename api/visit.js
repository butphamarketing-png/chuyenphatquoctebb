const SUPABASE_URL = process.env.SUPABASE_URL || "https://sfpqnlmxhigleocqgplu.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_ftWYAXrP6korjuZVqSetAQ_UdmRV36Z";

function clip(value, max) {
  return String(value || "").trim().slice(0, max);
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "";
  const first = String(forwarded).split(",")[0].trim();
  return first || (req.socket && req.socket.remoteAddress) || "";
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const path = clip(body.path, 300);
  if (!path || /adminbp|quan-tri/i.test(path)) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: "Bỏ qua." }));
    return;
  }
  const row = {
    path: path,
    referrer: clip(body.referrer, 500),
    visitor_id: clip(body.visitor_id, 80),
    session_id: clip(body.session_id, 80),
    ip: clip(clientIp(req), 80),
    ua: clip(req.headers["user-agent"] || body.ua, 300)
  };
  const saved = await fetch(SUPABASE_URL + "/rest/v1/page_views", {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: "Bearer " + SUPABASE_KEY,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify(row)
  });
  res.statusCode = saved.ok ? 200 : 400;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(saved.ok ? { ok: true } : { error: "Không ghi được lượt truy cập." }));
};
