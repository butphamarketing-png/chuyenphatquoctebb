const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = path.resolve(__dirname);
const dataDir = path.join(root, "data");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};
const { applyCms } = require("./cms-apply");
const sessions = new Set();

function adminFile() {
  return path.join(dataDir, "admin.json");
}

function ensureAdmin() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (fs.existsSync(adminFile())) return;
  const password = crypto.randomBytes(4).toString("hex");
  fs.writeFileSync(adminFile(), JSON.stringify({ email: "admin@chuyenphatbbexpress.com", password }, null, 2));
  console.log("admin password " + password);
}

function visitsFile() {
  return path.join(dataDir, "visits.json");
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "";
  const first = String(forwarded).split(",")[0].trim();
  return first || (req.socket && req.socket.remoteAddress) || "";
}

function clip(value, max) {
  return String(value || "").trim().slice(0, max);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return fallback;
  }
}

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function articleMain(lang, title, lead) {
  const safeTitle = String(title || "").replace(/[<>]/g, "");
  const safeLead = String(lead || "").replace(/[<>]/g, "");
  if (lang === "en") {
    return `<section class="page-head"><div class="wrap"><p class="kicker">ARTICLE</p><h1>${safeTitle}</h1><p class="lead">${safeLead}</p></div></section><section class="section"><div class="wrap prose"><p>${safeLead}</p><p><a class="btn" href="quote.html">See rates</a> <a class="btn light" href="contact.html">Ask us</a></p><p><a href="articles.html">All articles</a></p></div></section>`;
  }
  return `<section class="page-head"><div class="wrap"><p class="kicker">BÀI VIẾT</p><h1>${safeTitle}</h1><p class="lead">${safeLead}</p></div></section><section class="section"><div class="wrap prose"><p>${safeLead}</p><p><a class="btn" href="../bao-gia.html">Xem bảng cước</a> <a class="btn light" href="../lien-he.html">Nhờ tư vấn</a></p><p><a href="../bai-viet.html">Về danh sách bài viết</a></p></div></section>`;
}

function writeArticleFile(rel, lang, title, description, main) {
  const template = lang === "en" ? path.join(root, "en", "article-mau.html") : path.join(root, "bai-viet-mau.html");
  const file = safeFile(rel, ".html");
  if (!file) throw new Error("Đường dẫn bài không hợp lệ.");
  let html = fs.readFileSync(template, "utf8");
  const pageTitle = `${title} | B&B Express`;
  html = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${pageTitle}</title>`)
    .replace(/<meta name="description" content="[^"]*">/i, `<meta name="description" content="${String(description || "").replace(/"/g, "")}">`)
    .replace(/<link rel="canonical" href="[^"]*">/i, `<link rel="canonical" href="https://chuyenphatbbexpress.com/${rel}">`)
    .replace(/<meta property="og:title" content="[^"]*">/i, `<meta property="og:title" content="${pageTitle}">`)
    .replace(/<meta property="og:description" content="[^"]*">/i, `<meta property="og:description" content="${String(description || "").replace(/"/g, "")}">`)
    .replace(/<meta property="og:url" content="[^"]*">/i, `<meta property="og:url" content="https://chuyenphatbbexpress.com/${rel}">`)
    .replace(/<main>[\s\S]*?<\/main>/i, `<main>${main}</main>`)
    .replace(/\s*<meta name="robots" content="noindex,nofollow">/i, "");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

function addListCard(listFile, href, title, lead) {
  const file = path.join(root, listFile);
  let html = fs.readFileSync(file, "utf8");
  if (html.indexOf(`href="${href}"`) >= 0) return;
  const card = `<a class="post-card" href="${href}"><strong>${title}</strong><span>${lead}</span></a>`;
  if (html.indexOf("</div></section>") < 0) throw new Error("Không thêm được bài vào danh sách.");
  html = html.replace("</div></section>", `${card}</div></section>`);
  fs.writeFileSync(file, html);
}

function removeListCard(listFile, href) {
  const file = path.join(root, listFile);
  let html = fs.readFileSync(file, "utf8");
  html = html.replace(new RegExp(`<a class="post-card" href="${href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">[\\s\\S]*?<\\/a>`), "");
  fs.writeFileSync(file, html);
}

function safeFile(rel, ext) {
  const clean = String(rel || "").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!clean || clean.includes("\0") || clean.split("/").includes("..")) return null;
  if (ext && path.extname(clean).toLowerCase() !== ext) return null;
  const file = path.resolve(root, clean);
  if (!file.toLowerCase().startsWith(root.toLowerCase() + path.sep) && file.toLowerCase() !== root.toLowerCase()) return null;
  return file;
}

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const limit = max || 2_000_000;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(new Error("bad json"));
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, body, type) {
  const payload = Buffer.isBuffer(body) || typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, { "Content-Type": type || "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(payload);
}

function authed(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return token && sessions.has(token);
}

function listHtml(dir, base) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...listHtml(full, base));
    else if (name.endsWith(".html")) {
      const rel = path.relative(base, full).replace(/\\/g, "/");
      const html = fs.readFileSync(full, "utf8");
      const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [, ""])[1].replace(/<[^>]+>/g, "").trim();
      out.push({ path: rel, title });
    }
  }
  return out;
}

function replaceAcross(from, to) {
  if (!from || from === to || from.length < 4) return 0;
  let files = 0;
  function walk(dir) {
    for (const name of fs.readdirSync(dir)) {
      if (name === "node_modules" || name === "data" || name.startsWith(".")) continue;
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      const ext = path.extname(name).toLowerCase();
      if (ext !== ".html" && ext !== ".js" && ext !== ".css") continue;
      const text = fs.readFileSync(full, "utf8");
      if (!text.includes(from)) continue;
      fs.writeFileSync(full, text.split(from).join(to));
      files += 1;
    }
  }
  walk(root);
  return files;
}

ensureAdmin();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname.startsWith("/api/")) {
    try {
      await api(req, res, url);
    } catch (error) {
      send(res, 400, { error: error.message || "error" });
    }
    return;
  }
  if (url.pathname === "/quan-tri" || url.pathname === "/quan-tri.html" || url.pathname === "/admin" || url.pathname === "/admin/") {
    res.writeHead(302, { Location: "/adminbp" });
    res.end();
    return;
  }
  if (url.pathname === "/gui-hang" || url.pathname === "/gui-hang/" || url.pathname === "/gui-hang/quoc-te" || url.pathname === "/gui-hang/quoc-te/") {
    fs.readFile(path.join(root, "gui-hang", "quoc-te.html"), (err, data) => {
      if (err) {
        send(res, 404, "Not found", "text/plain; charset=utf-8");
        return;
      }
      send(res, 200, data, types[".html"]);
    });
    return;
  }
  if (url.pathname === "/adminbp" || url.pathname === "/adminbp/") {
    fs.readFile(path.join(root, "adminbp.html"), (err, data) => {
      if (err) {
        send(res, 404, "Not found", "text/plain; charset=utf-8");
        return;
      }
      send(res, 200, data, types[".html"]);
    });
    return;
  }
  const rel = decodeURIComponent(url.pathname);
  let name = rel.endsWith("/") ? `${rel}index.html` : rel;
  if (!path.extname(name)) {
    const htmlName = `${name}.html`;
    const htmlFile = safeFile(htmlName.slice(1));
    if (htmlFile && fs.existsSync(htmlFile)) name = htmlName;
  }
  const file = safeFile(name.slice(1));
  if (!file) {
    send(res, 403, "Forbidden", "text/plain; charset=utf-8");
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      const clean = String(name || "").replace(/^\/+/, "");
      const template = /^bai-viet\/[^/]+\.html$/i.test(clean)
        ? path.join(root, "bai-viet-mau.html")
        : /^en\/article-[^/]+\.html$/i.test(clean)
          ? path.join(root, "en", "article-mau.html")
          : "";
      if (template && fs.existsSync(template)) {
        send(res, 200, fs.readFileSync(template), types[".html"]);
        return;
      }
      send(res, 404, "Not found", "text/plain; charset=utf-8");
      return;
    }
    send(res, 200, data, types[path.extname(file).toLowerCase()] || "application/octet-stream");
  });
});

async function api(req, res, url) {
  if (url.pathname === "/api/login" && req.method === "POST") {
    const body = await readBody(req);
    const saved = readJson(adminFile(), {});
    const email = String(body.email || "").trim().toLowerCase();
    const expectedEmail = String(saved.email || "admin@chuyenphatbbexpress.com").trim().toLowerCase();
    const given = String(body.password || "");
    const expected = String(saved.password || "");
    const emailOk = email === expectedEmail;
    const same = given.length === expected.length && expected.length > 0 && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
    if (!emailOk || !same) {
      send(res, 401, { error: "Sai email hoặc mật khẩu." });
      return;
    }
    const token = crypto.randomBytes(24).toString("hex");
    sessions.add(token);
    send(res, 200, { token, email: expectedEmail });
    return;
  }
  if (url.pathname === "/api/visits" && req.method === "GET") {
    if (!authed(req)) {
      send(res, 401, { error: "Chưa đăng nhập." });
      return;
    }
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const visits = readJson(visitsFile(), []).filter((row) => Date.parse(row.created_at) >= since);
    send(res, 200, { visits: visits.slice(-8000) });
    return;
  }
  if (url.pathname === "/api/visit" && req.method === "POST") {
    const body = await readBody(req);
    const page = clip(body.path, 300);
    if (!page || /adminbp|quan-tri/i.test(page)) {
      send(res, 400, { error: "Bỏ qua." });
      return;
    }
    const file = visitsFile();
    const visits = readJson(file, []);
    visits.push({
      created_at: new Date().toISOString(),
      path: page,
      referrer: clip(body.referrer, 500),
      visitor_id: clip(body.visitor_id, 80),
      session_id: clip(body.session_id, 80),
      ip: clip(clientIp(req), 80),
      ua: clip(req.headers["user-agent"] || body.ua, 300)
    });
    fs.writeFileSync(file, JSON.stringify(visits.slice(-20000), null, 2));
    send(res, 200, { ok: true });
    return;
  }
  if (url.pathname === "/api/leads" && req.method === "POST") {
    const body = await readBody(req);
    const file = path.join(dataDir, "leads.json");
    const leads = readJson(file, []);
    if (body.remove != null) {
      if (!authed(req)) {
        send(res, 401, { error: "Chưa đăng nhập." });
        return;
      }
      leads.splice(Number(body.remove), 1);
    } else if (String(body.name || "").trim() && String(body.phone || "").trim()) {
      leads.push({
        name: String(body.name || "").slice(0, 120),
        phone: String(body.phone || "").slice(0, 30),
        email: String(body.email || "").slice(0, 120),
        need: String(body.need || "").slice(0, 80),
        note: String(body.note || "").slice(0, 1000),
        at: new Date().toISOString()
      });
    }
    fs.writeFileSync(file, JSON.stringify(leads, null, 2));
    send(res, 200, { ok: true });
    return;
  }
  if (!authed(req)) {
    send(res, 401, { error: "Chưa đăng nhập." });
    return;
  }
  if (url.pathname === "/api/pages" && req.method === "GET") {
    const pages = listHtml(root, root).filter((page) => page.path !== "adminbp.html" && page.path !== "quan-tri.html" && page.path !== "bai-viet-mau.html" && page.path !== "en/article-mau.html");
    pages.sort((a, b) => a.path.localeCompare(b.path, "vi"));
    send(res, 200, { pages });
    return;
  }
  if (url.pathname === "/api/page" && req.method === "GET") {
    const file = safeFile(url.searchParams.get("path"), ".html");
    if (!file || !fs.existsSync(file) || path.basename(file) === "adminbp.html" || path.basename(file) === "quan-tri.html") {
      send(res, 404, { error: "Không thấy trang." });
      return;
    }
    const html = fs.readFileSync(file, "utf8");
    const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [, ""])[1];
    const main = (html.match(/<main>([\s\S]*?)<\/main>/i) || [, ""])[1];
    send(res, 200, { title, main });
    return;
  }
  if (url.pathname === "/api/upload" && req.method === "POST") {
    const body = await readBody(req, 8_000_000);
    const ext = String(path.extname(String(body.name || "")).toLowerCase());
    const allowed = { ".png": true, ".jpg": true, ".jpeg": true, ".webp": true, ".gif": true };
    if (!allowed[ext]) {
      send(res, 400, { error: "Chỉ nhận ảnh PNG, JPG, WEBP hoặc GIF." });
      return;
    }
    const raw = String(body.data || "");
    if (!raw) {
      send(res, 400, { error: "Chưa có ảnh." });
      return;
    }
    const buf = Buffer.from(raw, "base64");
    if (!buf.length || buf.length > 5_000_000) {
      send(res, 400, { error: "Ảnh quá lớn." });
      return;
    }
    const dir = path.join(root, "assets", "uploads");
    fs.mkdirSync(dir, { recursive: true });
    const name = Date.now() + "-" + crypto.randomBytes(3).toString("hex") + ext;
    fs.writeFileSync(path.join(dir, name), buf);
    send(res, 200, { url: "/assets/uploads/" + name });
    return;
  }
  if (url.pathname === "/api/article" && req.method === "POST") {
    const body = await readBody(req);
    if (body.action === "delete") {
      const target = String(body.path || "");
      if (!/^(bai-viet\/[^/]+\.html|en\/article-[^/]+\.html)$/.test(target)) {
        send(res, 400, { error: "Chỉ xóa được bài viết." });
        return;
      }
      const pair = target.indexOf("en/") === 0
        ? { vi: "bai-viet/" + target.replace(/^en\/article-/, ""), en: target }
        : { vi: target, en: "en/article-" + path.basename(target) };
      [pair.vi, pair.en].forEach((rel) => {
        const file = safeFile(rel, ".html");
        if (file && fs.existsSync(file)) fs.unlinkSync(file);
      });
      removeListCard("bai-viet.html", pair.vi);
      removeListCard("en/articles.html", pair.en.replace(/^en\//, ""));
      send(res, 200, { ok: true });
      return;
    }
    const title = String(body.title || "").replace(/[<>]/g, "").trim();
    const lead = String(body.lead || body.description || "").replace(/[<>]/g, "").trim();
    const description = String(body.description || lead).replace(/[<>]/g, "").trim();
    const slug = slugify(body.slug || title);
    if (!title || !slug) {
      send(res, 400, { error: "Cần tiêu đề bài." });
      return;
    }
    const vi = "bai-viet/" + slug + ".html";
    const en = "en/article-" + slug + ".html";
    if (fs.existsSync(path.join(root, vi)) || fs.existsSync(path.join(root, en))) {
      send(res, 400, { error: "Đường dẫn bài đã có." });
      return;
    }
    const viMain = articleMain("vi", title, lead || title);
    const enMain = articleMain("en", title, lead || title);
    writeArticleFile(vi, "vi", title, description || lead || title, viMain);
    writeArticleFile(en, "en", title, description || lead || title, enMain);
    addListCard("bai-viet.html", vi, title, lead || title);
    addListCard("en/articles.html", en.replace(/^en\//, ""), title, lead || title);
    send(res, 200, { ok: true, path: vi, enPath: en });
    return;
  }
  if (url.pathname === "/api/page" && req.method === "POST") {
    const body = await readBody(req);
    const file = safeFile(body.path, ".html");
    if (!file || path.basename(file) === "adminbp.html" || path.basename(file) === "quan-tri.html" || !fs.existsSync(file)) {
      send(res, 404, { error: "Không lưu trang này." });
      return;
    }
    const title = String(body.title || "").replace(/[<>]/g, "");
    const main = String(body.main || "");
    if (!title || !main.trim()) {
      send(res, 400, { error: "Tiêu đề và nội dung không được trống." });
      return;
    }
    const html = fs.readFileSync(file, "utf8");
    if (!/<main>[\s\S]*?<\/main>/i.test(html) || !/<title>[\s\S]*?<\/title>/i.test(html)) {
      send(res, 400, { error: "Trang này không có khối nội dung để sửa." });
      return;
    }
    const next = html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
      .replace(/<main>[\s\S]*?<\/main>/i, `<main>${main}</main>`);
    fs.writeFileSync(file, next);
    send(res, 200, { ok: true });
    return;
  }
  if (url.pathname === "/api/settings" && req.method === "GET") {
    send(res, 200, readJson(path.join(dataDir, "site.json"), { items: [] }));
    return;
  }
  if (url.pathname === "/api/settings" && req.method === "POST") {
    const body = await readBody(req);
    const file = path.join(dataDir, "site.json");
    const current = readJson(file, { items: [] });
    const incoming = Array.isArray(body.items) ? body.items : [];
    const items = current.items.map((item) => {
      const next = incoming.find((row) => row.id === item.id);
      const value = next ? String(next.value || "").trim() : item.value;
      return value ? { ...item, value } : item;
    });
    let changed = 0;
    current.items
      .slice()
      .sort((a, b) => b.value.length - a.value.length)
      .forEach((item) => {
        const value = items.find((row) => row.id === item.id).value;
        if (value !== item.value) changed += replaceAcross(item.value, value);
      });
    fs.writeFileSync(file, JSON.stringify({ items }, null, 2));
    send(res, 200, { ok: true, files: changed, items });
    return;
  }
  if (url.pathname === "/api/leads" && req.method === "GET") {
    send(res, 200, { leads: readJson(path.join(dataDir, "leads.json"), []) });
    return;
  }
  if (url.pathname === "/api/cms" && req.method === "GET") {
    send(res, 200, readJson(path.join(dataDir, "cms.json"), {}));
    return;
  }
  if (url.pathname === "/api/cms" && req.method === "POST") {
    const body = await readBody(req);
    const file = path.join(dataDir, "cms.json");
    const current = readJson(file, {});
    const section = String(body.section || "");
    if (!section || current[section] === undefined) {
      send(res, 400, { error: "Không có mục này." });
      return;
    }
    const previous = current[section];
    current[section] = body.data;
    try {
      applyCms(root, { [section]: current[section] });
    } catch (error) {
      current[section] = previous;
      send(res, 400, { error: error.message || "Không ghi được mục này lên trang chủ." });
      return;
    }
    fs.writeFileSync(file, JSON.stringify(current, null, 2));
    send(res, 200, { ok: true, cms: current });
    return;
  }
  send(res, 404, { error: "Không có." });
}

server.listen(4173, "127.0.0.1", () => {
  console.log("ready 4173");
});
