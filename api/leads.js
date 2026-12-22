const SUPABASE_URL = process.env.SUPABASE_URL || "https://sfpqnlmxhigleocqgplu.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_ftWYAXrP6korjuZVqSetAQ_UdmRV36Z";

function clip(value, max) {
  return String(value || "").trim().slice(0, max);
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  if (body.remove != null || body.id) {
    res.statusCode = 401;
    res.end(JSON.stringify({ error: "Chưa đăng nhập." }));
    return;
  }
  const name = clip(body.name, 120);
  const phone = clip(body.phone, 40);
  const digits = phone.replace(/\D/g, "");
  const email = clip(body.email, 160);
  const need = clip(body.need, 80);
  const note = clip(body.note, 2000);
  if (!name || digits.length < 9) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: "Thiếu họ tên hoặc số điện thoại." }));
    return;
  }
  const row = {
    name: name,
    phone: phone,
    email: email,
    need: need,
    note: note,
    track: digits.slice(0, 40),
    source: clip(body.source, 200) || "homepage"
  };
  const response = await fetch(SUPABASE_URL + "/rest/v1/leads", {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: "Bearer " + SUPABASE_KEY,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify(row)
  });
  if (!response.ok) {
    const detail = await response.text();
    res.statusCode = 502;
    res.end(JSON.stringify({ error: "Không lưu được yêu cầu.", detail: detail.slice(0, 300) }));
    return;
  }
  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true }));
};
