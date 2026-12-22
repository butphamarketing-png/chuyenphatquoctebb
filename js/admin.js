(function () {
  var cfg = window.BB_SUPABASE || {};
  var remote = Boolean(cfg.url && cfg.key && window.supabase);
  var cloud = remote ? window.supabase.createClient(cfg.url, cfg.key, {
    global: {
      fetch: function (input, init) {
        return fetch(input, Object.assign({}, init || {}, { cache: "no-store" }));
      }
    }
  }) : null;
  var token = sessionStorage.getItem("bb-admin") || "";
  var pages = [];
  var leads = [];
  var view = "dashboard";
  var openGroups = { dashboard: true, content: true };
  var currentPath = "";
  var editorAct = "";
  var editorPath = "";
  var ignoreHash = false;

  var groups = [
    { key: "dashboard", label: "TỔNG QUAN", items: [
      { view: "dashboard", label: "Tổng quan", desc: "Lượt truy cập và bản đồ quản lý" },
      { view: "visits", label: "Lượt truy cập", desc: "Lượt xem, người dùng, IP" }
    ]},
    { key: "content", label: "NỘI DUNG", items: [
      { view: "inbox", label: "Hộp thư liên hệ", desc: "Form báo giá từ trang chủ", badge: true },
      { view: "posts", label: "Bài viết", desc: "Thêm, sửa, xóa bài và ảnh" },
      { view: "routes", label: "Trang tuyến", desc: "Các nước đang nhận gửi" },
      { view: "services", label: "Trang dịch vụ", desc: "Chuyển phát và từng hãng" },
      { view: "policies", label: "Chính sách", desc: "Điều khoản, bảo mật, khiếu nại" }
    ]},
    { key: "home", label: "TRANG CHỦ", items: [
      { view: "home", label: "Nội dung trang chủ", desc: "Ảnh, hãng, tuyến, quy trình, form" },
      { view: "info", label: "Điểm nhận hàng", desc: "Điện thoại, trụ sở, kho, Hà Nội" }
    ]},
    { key: "settings", label: "CẤU HÌNH", items: [
      { view: "all", label: "Tất cả trang", desc: "Mở bất kỳ trang HTML nào" },
      { view: "menu", label: "Menu", desc: "Tên mục đầu trang và chân trang" }
    ]},
    { key: "tools", label: "CÔNG CỤ", items: [
      { view: "rates", label: "Số cước", desc: "Vùng và giá theo kg" },
      { view: "banned", label: "Hàng cấm", desc: "Nhận, liên hệ hoặc không nhận" },
      { view: "hs", label: "Mã HS", desc: "Chương và mã hàng mẫu" },
      { view: "postal", label: "Mã bưu chính", desc: "Sửa phường, tỉnh và mã" },
      { view: "quote", label: "Bảng cước", desc: "Chữ trên trang báo giá" },
      { view: "track", label: "Tra cứu vận đơn", desc: "Trang khách dán mã vận đơn" }
    ]}
  ];

  function decodeHtml(value) {
    var node = document.createElement("textarea");
    node.innerHTML = value;
    return node.value;
  }

  function say(el, text, ok) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "msg" + (text ? (ok ? " ok" : " bad") : "");
  }

  function pagePathFromLoc(loc) {
    var path = String(loc || "").replace("https://chuyenphatbbexpress.com/", "");
    if (!path) return "index.html";
    return path;
  }

  function slugify(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  }

  function isArticlePath(file) {
    return /^(bai-viet\/[^/]+\.html|en\/article-[^/]+\.html)$/.test(file) && file !== "en/articles.html";
  }

  function articlePair(file) {
    if (String(file).indexOf("en/") === 0) return { vi: "bai-viet/" + String(file).replace(/^en\/article-/, ""), en: file };
    return { vi: file, en: "en/article-" + String(file).split("/").pop() };
  }

  function articleMain(lang, title, lead) {
    var safeTitle = escapeHtml(title);
    var safeLead = escapeHtml(lead);
    if (lang === "en") {
      return '<section class="page-head"><div class="wrap"><p class="kicker">ARTICLE</p><h1>' + safeTitle + '</h1><p class="lead">' + safeLead + '</p></div></section><section class="section"><div class="wrap prose"><p>' + safeLead + '</p><p><a class="btn" href="quote.html">See rates</a> <a class="btn light" href="contact.html">Ask us</a></p><p><a href="articles.html">All articles</a></p></div></section>';
    }
    return '<section class="page-head"><div class="wrap"><p class="kicker">BÀI VIẾT</p><h1>' + safeTitle + '</h1><p class="lead">' + safeLead + '</p></div></section><section class="section"><div class="wrap prose"><p>' + safeLead + '</p><p><a class="btn" href="../bao-gia.html">Xem bảng cước</a> <a class="btn light" href="../lien-he.html">Nhờ tư vấn</a></p><p><a href="../bai-viet.html">Về danh sách bài viết</a></p></div></section>';
  }

  async function loadArticleIndex() {
    if (!remote || !cloud) return { added: [], deleted: [] };
    var row = await cloud.from("site_settings").select("value").eq("id", "articles:index").maybeSingle();
    if (row.error) throw new Error(row.error.message);
    if (!row.data || !row.data.value) return { added: [], deleted: [] };
    try { return JSON.parse(row.data.value); } catch (error) { return { added: [], deleted: [] }; }
  }

  async function saveArticleIndex(index) {
    var saved = await cloud.from("site_settings").upsert({
      id: "articles:index",
      label: "Danh sách bài viết",
      value: JSON.stringify({ added: index.added || [], deleted: index.deleted || [] })
    });
    if (saved.error) throw new Error(saved.error.message);
  }

  function pageField(form, name) {
    return form.querySelector(':scope > label.field [name="' + name + '"]') || form.querySelector('textarea[name="' + name + '"]');
  }

  function readHtmlBits(html) {
    var title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "";
    var main = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) || [])[1] || "";
    return {
      title: title.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim(),
      main: main.trim()
    };
  }

  async function remoteApi(path, options) {
    var body = {};
    if (options && options.body) body = JSON.parse(options.body);
    if (path === "/api/login") {
      var signed = await cloud.auth.signInWithPassword({
        email: String(body.email || "").trim(),
        password: String(body.password || "")
      });
      if (signed.error) throw new Error("Sai email hoặc mật khẩu.");
      return { token: signed.data.session.access_token, email: signed.data.user.email };
    }
    if (path === "/api/pages") {
      var xml = await fetch("/sitemap.xml").then(function (response) { return response.text(); });
      var saved = await cloud.from("pages").select("path,title");
      if (saved.error) throw new Error(saved.error.message);
      var titles = {};
      (saved.data || []).forEach(function (row) { titles[row.path] = row.title; });
      var listed = [];
      xml.replace(/<loc>([^<]+)<\/loc>/g, function (_, loc) {
        var file = pagePathFromLoc(loc);
        if (file === "adminbp.html" || file === "quan-tri.html" || file === "bai-viet-mau.html" || file === "en/article-mau.html") return;
        listed.push({ path: file, title: titles[file] || file });
      });
      var index = await loadArticleIndex();
      (index.added || []).forEach(function (item) {
        if (item.vi && !listed.some(function (page) { return page.path === item.vi; })) listed.push({ path: item.vi, title: item.title || item.vi });
        if (item.en && !listed.some(function (page) { return page.path === item.en; })) listed.push({ path: item.en, title: item.enTitle || item.title || item.en });
      });
      listed = listed.filter(function (page) { return (index.deleted || []).indexOf(page.path) < 0; });
      return { pages: listed };
    }
    if (path === "/api/leads" && (!options || options.method !== "POST")) {
      var leads = await cloud.from("leads").select("id,created_at,name,phone,email,need,note").order("created_at", { ascending: false });
      if (leads.error) throw new Error(leads.error.message);
      return { leads: (leads.data || []).map(function (row) { return { id: row.id, at: row.created_at, name: row.name, phone: row.phone, email: row.email, need: row.need, note: row.note }; }) };
    }
    if (path === "/api/leads") {
      var removed = await cloud.from("leads").delete().eq("id", body.id);
      if (removed.error) throw new Error(removed.error.message);
      return { ok: true };
    }
    if (path === "/api/visits") {
      var since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      var views = await cloud.from("page_views").select("created_at,path,referrer,visitor_id,session_id,ip,ua").gte("created_at", since).order("created_at", { ascending: false }).limit(8000);
      if (views.error) throw new Error(views.error.message.indexOf("page_views") >= 0 || views.error.code === "42P01" || views.error.code === "PGRST205" ? "Chưa tạo bảng lượt truy cập. Chạy file supabase/page-views.sql trong SQL Editor của Supabase." : views.error.message);
      return { visits: views.data || [] };
    }
    if (path === "/api/settings" && (!options || options.method !== "POST")) {
      var settings = await cloud.from("site_settings").select("id,label,value");
      if (settings.error) throw new Error(settings.error.message);
      return { items: settings.data || [] };
    }
    if (path === "/api/settings") {
      var rows = (body.items || []).map(function (item) { return { id: item.id, label: item.label || item.id, value: item.value }; });
      var upserted = await cloud.from("site_settings").upsert(rows);
      if (upserted.error) throw new Error(upserted.error.message);
      return { ok: true, files: 0 };
    }
    if (path.indexOf("/api/page") === 0 && (!options || options.method !== "POST")) {
      var file = decodeURIComponent((path.split("path=")[1] || ""));
      var stored = await cloud.from("pages").select("title,main_html").eq("path", file).maybeSingle();
      if (stored.error) throw new Error(stored.error.message);
      var seoRow = await cloud.from("site_settings").select("value").eq("id", "seo:" + file).maybeSingle();
      if (seoRow.error) throw new Error(seoRow.error.message);
      var seo = {};
      if (seoRow.data && seoRow.data.value) seo = JSON.parse(seoRow.data.value);
      if (stored.data && stored.data.main_html) {
        var saved = { title: stored.data.title, main: stored.data.main_html, description: seo.description || "", canonical: seo.canonical || "" };
        if (!saved.description || !saved.canonical) {
          var current = await fetch("/" + file).then(function (response) { return response.text(); });
          if (!saved.description) saved.description = decodeHtml((current.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || "");
          if (!saved.canonical) saved.canonical = decodeHtml((current.match(/<link rel="canonical" href="([^"]*)"/i) || [])[1] || "");
        }
        return saved;
      }
      var response = await fetch("/" + file);
      if (!response.ok) throw new Error("Không thấy trang.");
      var html = await response.text();
      var bits = readHtmlBits(html);
      if (!bits.main) throw new Error("Trang này không có khối nội dung để sửa.");
      bits.description = decodeHtml((html.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || "");
      bits.canonical = decodeHtml((html.match(/<link rel="canonical" href="([^"]*)"/i) || [])[1] || "");
      return bits;
    }
    if (path === "/api/page") {
      var savedPage = await cloud.from("pages").upsert({
        path: body.path,
        title: body.title,
        main_html: body.main,
        updated_at: new Date().toISOString()
      });
      if (savedPage.error) throw new Error(savedPage.error.message);
      var savedSeo = await cloud.from("site_settings").upsert({
        id: "seo:" + body.path,
        label: "SEO " + body.path,
        value: JSON.stringify({ description: body.description || "", canonical: body.canonical || "" })
      });
      if (savedSeo.error) throw new Error(savedSeo.error.message);
      if (isArticlePath(body.path)) {
        var indexSave = await loadArticleIndex();
        var heading = decodeHtml(((String(body.main || "").match(/<h1>([\s\S]*?)<\/h1>/i) || [])[1] || "").replace(/<[^>]+>/g, "")).trim();
        var leadText = decodeHtml(((String(body.main || "").match(/class="lead">([\s\S]*?)<\/p>/i) || [])[1] || "").replace(/<[^>]+>/g, "")).trim();
        indexSave.added = (indexSave.added || []).map(function (item) {
          if (item.vi === body.path) return Object.assign({}, item, { title: heading || item.title, lead: leadText || item.lead });
          if (item.en === body.path) return Object.assign({}, item, { enTitle: heading || item.enTitle, enLead: leadText || item.enLead });
          return item;
        });
        await saveArticleIndex(indexSave);
      }
      return { ok: true };
    }
    if (path === "/api/article") {
      var index = await loadArticleIndex();
      index.added = index.added || [];
      index.deleted = index.deleted || [];
      if (body.action === "delete") {
        if (!isArticlePath(body.path)) throw new Error("Chỉ xóa được bài viết.");
        var pair = articlePair(body.path);
        [pair.vi, pair.en].forEach(function (item) {
          if (index.deleted.indexOf(item) < 0) index.deleted.push(item);
        });
        index.added = index.added.filter(function (item) { return item.vi !== pair.vi && item.en !== pair.en; });
        await saveArticleIndex(index);
        await cloud.from("pages").delete().in("path", [pair.vi, pair.en]);
        return { ok: true };
      }
      var title = String(body.title || "").trim();
      var lead = String(body.lead || body.description || title).trim();
      var description = String(body.description || lead).trim();
      var slug = slugify(body.slug || title);
      if (!title || !slug) throw new Error("Cần tiêu đề bài.");
      var vi = "bai-viet/" + slug + ".html";
      var en = "en/article-" + slug + ".html";
      var taken = await cloud.from("pages").select("path").in("path", [vi, en]);
      if (taken.error) throw new Error(taken.error.message);
      var listed = await remoteApi("/api/pages");
      var exists = (taken.data || []).length > 0 || (listed.pages || []).some(function (page) { return page.path === vi || page.path === en; });
      if (exists) throw new Error("Đường dẫn bài đã có.");
      var viMain = articleMain("vi", title, lead);
      var enMain = articleMain("en", title, lead);
      var savedVi = await cloud.from("pages").upsert({ path: vi, title: title + " | B&B Express", main_html: viMain, updated_at: new Date().toISOString() });
      if (savedVi.error) throw new Error(savedVi.error.message);
      var savedEn = await cloud.from("pages").upsert({ path: en, title: title + " | B&B Express", main_html: enMain, updated_at: new Date().toISOString() });
      if (savedEn.error) throw new Error(savedEn.error.message);
      await cloud.from("site_settings").upsert([
        { id: "seo:" + vi, label: "SEO " + vi, value: JSON.stringify({ description: description, canonical: "https://chuyenphatbbexpress.com/" + vi }) },
        { id: "seo:" + en, label: "SEO " + en, value: JSON.stringify({ description: description, canonical: "https://chuyenphatbbexpress.com/" + en }) }
      ]);
      index.deleted = index.deleted.filter(function (item) { return item !== vi && item !== en; });
      index.added.push({ vi: vi, en: en, title: title, lead: lead, enTitle: title, enLead: lead });
      await saveArticleIndex(index);
      return { ok: true, path: vi, enPath: en };
    }
    if (path === "/api/cms" && (!options || options.method !== "POST")) {
      var fileCms = await fetch("/data/cms.json").then(function (response) { return response.json(); });
      var storedCms = await cloud.from("site_settings").select("id,value").like("id", "cms:%");
      if (storedCms.error) throw new Error(storedCms.error.message);
      (storedCms.data || []).forEach(function (row) {
        fileCms[row.id.slice(4)] = JSON.parse(row.value);
      });
      return fileCms;
    }
    if (path === "/api/cms") {
      var savedCms = await cloud.from("site_settings").upsert({
        id: "cms:" + body.section,
        label: "Trang chủ · " + body.section,
        value: JSON.stringify(body.data)
      });
      if (savedCms.error) throw new Error(savedCms.error.message);
      return { ok: true };
    }
    throw new Error("Không lưu được.");
  }

  async function api(path, options) {
    if (remote) return remoteApi(path, options);
    var response = await fetch(path, Object.assign({
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }
    }, options || {}));
    var data = await response.json().catch(function () { return {}; });
    if (response.status === 401 && path !== "/api/login") {
      token = "";
      sessionStorage.removeItem("bb-admin");
      document.body.classList.remove("in");
    }
    if (!response.ok) throw new Error(data.error || "Không lưu được.");
    return data;
  }

  document.querySelector("#login-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var form = event.target;
    var msg = document.querySelector("#login-msg");
    try {
      var data = await api("/api/login", { method: "POST", body: JSON.stringify({ email: new FormData(form).get("email"), password: new FormData(form).get("password") }) });
      token = data.token;
      sessionStorage.setItem("bb-admin", token);
      var email = String(new FormData(form).get("email") || "Admin");
      document.querySelector("#user-label").textContent = email;
      document.querySelector("#avatar").textContent = email.trim().charAt(0).toUpperCase();
      document.body.classList.add("in");
      await boot();
    } catch (error) {
      document.body.classList.remove("in");
      say(msg, error.message, false);
    }
  });

  document.querySelector("#logout").addEventListener("click", function () {
    token = "";
    sessionStorage.removeItem("bb-admin");
    if (cloud) cloud.auth.signOut();
    document.body.classList.remove("in");
  });

  function itemByView(name) {
    var found = null;
    groups.forEach(function (group) {
      group.items.forEach(function (item) { if (item.view === name) found = item; });
    });
    return found;
  }

  function paintNav() {
    var nav = document.querySelector("#nav");
    nav.replaceChildren();
    groups.forEach(function (group) {
      var box = document.createElement("div");
      box.className = "group" + (openGroups[group.key] ? " open" : "");
      var head = document.createElement("button");
      head.type = "button";
      head.textContent = group.label;
      head.addEventListener("click", function () {
        openGroups[group.key] = !openGroups[group.key];
        paintNav();
      });
      var items = document.createElement("div");
      items.className = "items";
      group.items.forEach(function (item) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "nav-item" + (view === item.view ? " on" : "");
        button.textContent = item.label;
        if (item.badge && leads.length) {
          var badge = document.createElement("span");
          badge.className = "badge";
          badge.textContent = String(leads.length);
          button.appendChild(badge);
        }
        button.addEventListener("click", function () { go(item.view, "", ""); });
        items.appendChild(button);
      });
      box.appendChild(head);
      box.appendChild(items);
      nav.appendChild(box);
    });
  }

  async function boot() {
    var pageData = await api("/api/pages");
    var leadData = await api("/api/leads");
    pages = pageData.pages;
    leads = leadData.leads;
    var route = readAdminHash();
    go(route.view || view, route.act, route.path);
  }

  function readAdminHash() {
    var raw = String(location.hash || "").replace(/^#/, "");
    if (!raw) return { view: "", act: "", path: "" };
    var parts = raw.split("/");
    return { view: parts[0] || "", act: parts[1] || "", path: parts.slice(2).join("/") };
  }

  function writeAdminHash(name, act, path) {
    var next = "#" + (name || "dashboard");
    if (act) next += "/" + act;
    if (path) next += "/" + path;
    if (location.hash === next) return;
    ignoreHash = true;
    location.hash = next;
    window.setTimeout(function () { ignoreHash = false; }, 0);
  }

  function setViewHeading(title, desc) {
    document.querySelector("#view-title").textContent = title;
    document.querySelector("#view-desc").textContent = desc || "";
  }

  function go(name, act, path) {
    view = name;
    currentPath = "";
    editorAct = act || "";
    editorPath = path || "";
    var item = itemByView(name);
    setViewHeading(item ? item.label : "Quản trị", item ? item.desc : "");
    paintNav();
    var root = document.querySelector("#view");
    root.replaceChildren();
    if (name === "dashboard") paintDashboard(root);
    else if (name === "visits") paintVisits(root);
    else if (name === "inbox") paintInbox(root);
    else if (name === "info") paintInfo(root);
    else if (name === "home") paintHome(root);
    else if (name === "posts") paintEditor(root, pages.filter(function (page) { return isArticlePath(page.path); }));
    else if (name === "routes") paintEditor(root, pages.filter(function (page) { return page.path.indexOf("gui-hang-di-") === 0; }));
    else if (name === "services") paintEditor(root, pages.filter(function (page) { return /^(dich-vu|hang-dhl|hang-fedex|hang-ups|en\/services|en\/dhl|en\/fedex|en\/ups)\.html$/.test(page.path); }));
    else if (name === "policies") paintEditor(root, pages.filter(function (page) { return /dieu-khoan|bao-mat|boi-thuong|khieu-nai|en\/(terms|privacy|claims|complaints)/.test(page.path); }));
    else if (name === "rates") window.BBAdmin.paintRates(root, cloud);
    else if (name === "banned") window.BBAdmin.paintBanned(root, cloud);
    else if (name === "hs") window.BBAdmin.paintHs(root, cloud);
    else if (name === "postal") window.BBAdmin.paintPostal(root, cloud);
    else if (name === "menu") window.BBAdmin.paintMenu(root, cloud);
    else if (name === "quote") paintEditor(root, pages.filter(function (page) { return page.path === "bao-gia.html" || page.path === "en/quote.html"; }));
    else if (name === "track") paintEditor(root, pages.filter(function (page) { return page.path === "tra-cuu.html" || page.path === "en/tracking.html"; }));
    else paintEditor(root, pages);
    if (name === "dashboard" || name === "visits" || name === "inbox" || name === "info" || name === "home" || name === "rates" || name === "banned" || name === "hs" || name === "postal" || name === "menu") {
      writeAdminHash(name, "", "");
    }
  }

  function vnDay(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  }

  function startOfVnDay(offsetDays) {
    var today = vnDay(new Date().toISOString());
    var parts = today.split("-").map(Number);
    var utc = Date.UTC(parts[0], parts[1] - 1, parts[2] + (offsetDays || 0));
    return utc - 7 * 60 * 60 * 1000;
  }

  function uniqueCount(rows, key) {
    var seen = {};
    rows.forEach(function (row) {
      var value = row[key];
      if (value) seen[value] = true;
    });
    return Object.keys(seen).length;
  }

  function isBot(ua) {
    return /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|python-requests|curl|wget/i.test(String(ua || ""));
  }

  function summarizeVisits(visits) {
    var todayStart = startOfVnDay(0);
    var weekStart = startOfVnDay(-6);
    var monthStart = startOfVnDay(-29);
    var today = [];
    var week = [];
    var month = [];
    visits.forEach(function (row) {
      var at = Date.parse(row.created_at);
      if (at >= monthStart) month.push(row);
      if (at >= weekStart) week.push(row);
      if (at >= todayStart) today.push(row);
    });
    var days = [];
    for (var i = 6; i >= 0; i -= 1) {
      var key = vnDay(new Date(startOfVnDay(-i) + 12 * 60 * 60 * 1000).toISOString());
      days.push({ key: key, label: key.slice(8) + "/" + key.slice(5, 7), count: 0 });
    }
    week.forEach(function (row) {
      var key = vnDay(row.created_at);
      var day = days.find(function (item) { return item.key === key; });
      if (day) day.count += 1;
    });
    var pagesHit = {};
    week.forEach(function (row) {
      var path = row.path || "/";
      pagesHit[path] = (pagesHit[path] || 0) + 1;
    });
    var top = Object.keys(pagesHit).map(function (path) {
      return { path: path, count: pagesHit[path] };
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, 8);
    var ips = {};
    month.forEach(function (row) {
      var ip = row.ip || "không rõ";
      if (!ips[ip]) ips[ip] = { ip: ip, count: 0, last: row.created_at, path: row.path, ua: row.ua, suspect: false };
      ips[ip].count += 1;
      if (Date.parse(row.created_at) >= Date.parse(ips[ip].last)) {
        ips[ip].last = row.created_at;
        ips[ip].path = row.path;
        ips[ip].ua = row.ua;
      }
    });
    var ipRows = Object.keys(ips).map(function (ip) {
      var row = ips[ip];
      row.suspect = row.count >= 40 || isBot(row.ua) || ip === "không rõ";
      return row;
    }).sort(function (a, b) { return Date.parse(b.last) - Date.parse(a.last); });
    return {
      today: today.length,
      week: week.length,
      month: month.length,
      users: uniqueCount(week, "visitor_id"),
      sessions: uniqueCount(week, "session_id"),
      days: days,
      top: top,
      ips: ipRows,
      suspect: ipRows.filter(function (row) { return row.suspect; }).length
    };
  }

  function paintStatCards(root, pairs, extraClass) {
    var stats = document.createElement("div");
    stats.className = "stats" + (extraClass ? " " + extraClass : "");
    pairs.forEach(function (pair) {
      var card = document.createElement("article");
      card.className = "stat";
      card.innerHTML = "<span></span><b></b>";
      card.querySelector("span").textContent = pair[0];
      card.querySelector("b").textContent = String(pair[1]);
      stats.appendChild(card);
    });
    root.appendChild(stats);
    return stats;
  }

  function paintChart(root, days) {
    var card = document.createElement("article");
    card.className = "card";
    card.innerHTML = "<h2>Thống kê truy cập</h2><p class=\"desc\">Lượt xem 7 ngày gần nhất, giờ Việt Nam.</p>";
    var chart = document.createElement("div");
    chart.className = "chart";
    var max = Math.max.apply(null, days.map(function (day) { return day.count; }).concat([1]));
    days.forEach(function (day) {
      var col = document.createElement("div");
      col.className = "chart-col";
      var bar = document.createElement("div");
      bar.className = "chart-bar";
      bar.style.height = Math.max(6, Math.round(day.count / max * 110)) + "px";
      bar.title = day.count + " lượt";
      var value = document.createElement("b");
      value.textContent = String(day.count);
      var label = document.createElement("span");
      label.textContent = day.label;
      col.appendChild(value);
      col.appendChild(bar);
      col.appendChild(label);
      chart.appendChild(col);
    });
    card.appendChild(chart);
    root.appendChild(card);
    return card;
  }

  async function loadVisits() {
    try {
      var data = await api("/api/visits");
      return { visits: data.visits || [], error: "" };
    } catch (error) {
      if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
        try {
          var local = await fetch("/api/visits").then(function (response) { return response.json(); });
          if (local && local.visits) return { visits: local.visits, error: "" };
        } catch (ignore) { /* giữ lỗi Supabase */ }
      }
      return { visits: [], error: error.message };
    }
  }

  async function paintDashboard(root) {
    paintStatCards(root, [["Số trang", pages.length], ["Yêu cầu báo giá", leads.length], ["Bài viết", pages.filter(function (page) { return page.path.indexOf("bai-viet/") === 0; }).length]]);
    var traffic = document.createElement("div");
    traffic.className = "traffic-block";
    root.appendChild(traffic);
    var loading = document.createElement("p");
    loading.className = "desc";
    loading.textContent = "Đang tải lượt truy cập…";
    traffic.appendChild(loading);
    loadVisits().then(function (result) {
      traffic.replaceChildren();
      if (result.error) {
        var fail = document.createElement("article");
        fail.className = "card";
        fail.innerHTML = "<h2>Thống kê truy cập</h2><p class=\"desc\"></p>";
        fail.querySelector(".desc").textContent = result.error;
        traffic.appendChild(fail);
      } else {
        var sum = summarizeVisits(result.visits);
        paintStatCards(traffic, [["Hôm nay", sum.today], ["7 ngày", sum.week], ["Người dùng 7 ngày", sum.users], ["Phiên 7 ngày", sum.sessions]], "four");
        paintChart(traffic, sum.days);
        var top = document.createElement("article");
        top.className = "card";
        top.innerHTML = "<h2>Trang xem nhiều</h2><p class=\"desc\">Trong 7 ngày gần nhất.</p>";
        if (!sum.top.length) {
          var empty = document.createElement("p");
          empty.textContent = "Chưa có lượt truy cập. Mở website rồi tải lại mục này.";
          top.appendChild(empty);
        } else {
          var table = document.createElement("table");
          table.innerHTML = "<thead><tr><th>Trang</th><th>Lượt xem</th></tr></thead>";
          var body = document.createElement("tbody");
          sum.top.forEach(function (row) {
            var line = document.createElement("tr");
            var path = document.createElement("td");
            path.textContent = row.path;
            var count = document.createElement("td");
            count.textContent = String(row.count);
            line.appendChild(path);
            line.appendChild(count);
            body.appendChild(line);
          });
          table.appendChild(body);
          top.appendChild(table);
        }
        traffic.appendChild(top);
      }
    });
    var card = document.createElement("article");
    card.className = "card";
    card.innerHTML = '<div class="map-head"><div><h2>Bản đồ quản lý website</h2><p class="desc"></p></div></div><div class="map"></div>';
    card.querySelector(".desc").textContent = pages.length + " trang · " + (remote ? "Đang lưu trên Supabase. Khách thấy nội dung mới khi tải lại trang." : "Máy local lưu thẳng vào file. Site công khai cần Supabase để sửa từ xa.");
    var map = card.querySelector(".map");
    groups.forEach(function (group) {
      var section = document.createElement("section");
      var title = document.createElement("h3");
      title.textContent = group.label;
      section.appendChild(title);
      group.items.forEach(function (item) {
        var button = document.createElement("button");
        button.type = "button";
        button.innerHTML = "<strong></strong><small></small>";
        button.querySelector("strong").textContent = item.label;
        button.querySelector("small").textContent = item.desc;
        button.addEventListener("click", function () { go(item.view); });
        section.appendChild(button);
      });
      map.appendChild(section);
    });
    root.appendChild(card);
  }

  async function paintVisits(root) {
    var result = await loadVisits();
    if (result.error) {
      var fail = document.createElement("article");
      fail.className = "card";
      fail.textContent = result.error;
      root.appendChild(fail);
      return;
    }
    var sum = summarizeVisits(result.visits);
    paintStatCards(root, [["Hôm nay", sum.today], ["7 ngày", sum.week], ["30 ngày", sum.month], ["IP khác nhau", sum.ips.length]], "four");
    paintChart(root, sum.days);
    var card = document.createElement("article");
    card.className = "card";
    card.innerHTML = "<div class=\"map-head\"><div><h2>Người truy cập và IP</h2><p class=\"desc\"></p></div><div class=\"row\"></div></div>";
    card.querySelector(".desc").textContent = "30 ngày gần nhất. IP nghi ngờ khi vào quá nhiều lần hoặc trình duyệt giống máy quét.";
    var tools = card.querySelector(".row");
    var allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "btn light";
    allBtn.textContent = "Tất cả";
    var suspectBtn = document.createElement("button");
    suspectBtn.type = "button";
    suspectBtn.className = "btn light";
    suspectBtn.textContent = "Chỉ nghi ngờ";
    tools.appendChild(allBtn);
    tools.appendChild(suspectBtn);
    var note = document.createElement("p");
    note.className = "desc";
    note.textContent = sum.month + " lượt ghi nhận · " + sum.ips.length + " IP · " + sum.suspect + " IP nghi ngờ";
    card.appendChild(note);
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>IP</th><th>Mức</th><th>Lượt</th><th>Lần cuối</th><th>Trang</th></tr></thead>";
    var body = document.createElement("tbody");
    table.appendChild(body);
    function paintRows(onlySuspect) {
      body.replaceChildren();
      var rows = sum.ips.filter(function (row) { return !onlySuspect || row.suspect; }).slice(0, 80);
      if (!rows.length) {
        var empty = document.createElement("tr");
        var cell = document.createElement("td");
        cell.colSpan = 5;
        cell.textContent = "Chưa có lượt truy cập.";
        empty.appendChild(cell);
        body.appendChild(empty);
        return;
      }
      rows.forEach(function (row) {
        var line = document.createElement("tr");
        [row.ip, row.suspect ? "nghi ngờ" : "bình thường", String(row.count), row.last ? new Date(row.last).toLocaleString("vi-VN") : "", row.path || ""].forEach(function (value) {
          var cell = document.createElement("td");
          cell.textContent = value;
          line.appendChild(cell);
        });
        body.appendChild(line);
      });
    }
    allBtn.addEventListener("click", function () { paintRows(false); });
    suspectBtn.addEventListener("click", function () { paintRows(true); });
    paintRows(false);
    card.appendChild(table);
    root.appendChild(card);
  }

  function paintInbox(root) {
    var card = document.createElement("article");
    card.className = "card";
    card.innerHTML = "<h2>Hộp thư liên hệ</h2><p class=\"desc\"></p>";
    card.querySelector(".desc").textContent = remote
      ? "Yêu cầu từ form trang chủ, lưu trên Supabase."
      : "Yêu cầu lưu trên máy này khi server local đang chạy. Site công khai cần Supabase để nhận thư.";
    if (!leads.length) {
      var empty = document.createElement("p");
      empty.textContent = "Chưa có yêu cầu.";
      card.appendChild(empty);
    } else {
      var table = document.createElement("table");
      table.innerHTML = "<thead><tr><th>Lúc gửi</th><th>Họ tên</th><th>Điện thoại</th><th>Email</th><th>Nhu cầu</th><th>Nội dung</th><th></th></tr></thead>";
      var body = document.createElement("tbody");
      leads.forEach(function (lead, index) {
        var row = document.createElement("tr");
        [lead.at ? new Date(lead.at).toLocaleString("vi-VN") : "", lead.name, lead.phone, lead.email, lead.need, lead.note].forEach(function (value) {
          var cell = document.createElement("td");
          cell.textContent = value || "";
          row.appendChild(cell);
        });
        var action = document.createElement("td");
        var button = document.createElement("button");
        button.type = "button";
        button.className = "btn light";
        button.textContent = "Xóa";
        button.addEventListener("click", async function () {
          await api("/api/leads", { method: "POST", body: JSON.stringify({ remove: index, id: lead.id }) });
          leads.splice(index, 1);
          go("inbox");
        });
        action.appendChild(button);
        row.appendChild(action);
        body.appendChild(row);
      });
      table.appendChild(body);
      card.appendChild(table);
    }
    root.appendChild(card);
  }

  async function paintInfo(root) {
    var data = await api("/api/settings");
    var card = document.createElement("article");
    card.className = "card";
    card.innerHTML = "<h2>Điểm nhận và điện thoại</h2><p class=\"desc\"></p>";
    card.querySelector(".desc").textContent = remote ? "Lưu trên Supabase. Số và địa chỉ đổi trên site khi khách tải lại trang." : "Lưu xong, cụm chữ cũ được thay trên mọi file ở máy này.";
    var form = document.createElement("form");
    data.items.forEach(function (item) {
      var label = document.createElement("label");
      label.className = "field";
      label.textContent = item.label;
      var input = document.createElement("input");
      input.name = item.id;
      input.value = item.value;
      input.required = true;
      label.appendChild(input);
      form.appendChild(label);
    });
    var row = document.createElement("p");
    row.className = "row";
    var save = document.createElement("button");
    save.className = "btn";
    save.type = "submit";
    save.textContent = "Lưu toàn site";
    var msg = document.createElement("span");
    msg.className = "msg";
    row.appendChild(save);
    row.appendChild(msg);
    form.appendChild(row);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      try {
        var items = [...form.querySelectorAll("input")].map(function (input) {
          var label = input.parentElement.childNodes[0].textContent.trim();
          return { id: input.name, label: label, value: input.value.trim() };
        });
        var saved = await api("/api/settings", { method: "POST", body: JSON.stringify({ items: items }) });
        say(msg, remote ? "Đã lưu trên Supabase." : "Đã lưu. Có " + saved.files + " file đổi chữ.", true);
      } catch (error) {
        say(msg, error.message, false);
      }
    });
    card.appendChild(form);
    root.appendChild(card);
  }

  var homeSections = [
    ["hero", "Ảnh đầu trang", "Ba ảnh. Điền đường dẫn file có sẵn, ví dụ assets/slides/1.jpg."],
    ["perks", "Bốn ô dưới ảnh", ""],
    ["carriers", "Ba hãng trên trang chủ", "Giữ hai mốc 1–3 và 3–5 ngày làm việc."],
    ["lanes", "Tuyến phổ biến", "Tiêu đề, nút và ảnh từng nước. Có thể dán đường dẫn hoặc tải ảnh lên."],
    ["about", "Khối về chúng tôi", ""],
    ["flow", "Quy trình 6 bước", ""],
    ["why", "Vì sao chọn", ""],
    ["reviews", "Phản hồi minh họa", "Lời trên trang là minh họa, chưa phải đánh giá Google."],
    ["consult", "Form liên hệ", ""],
    ["footer", "Dòng giới thiệu chân trang", ""]
  ];

  var fieldNames = {
    src: "Đường dẫn ảnh",
    alt: "Chữ mô tả ảnh",
    title: "Tiêu đề",
    text: "Nội dung",
    kicker: "Dòng nhỏ phía trên",
    note: "Dòng chú thích",
    name: "Tên thẻ",
    line1: "Dịch vụ nhanh",
    time1: "Mốc ngày, dịch vụ nhanh",
    line2: "Dịch vụ tiết kiệm",
    time2: "Mốc ngày, dịch vụ tiết kiệm",
    fit: "Phù hợp với",
    btn: "Chữ nút",
    lead: "Đoạn dẫn",
    cta: "Chữ nút",
    body: "Đoạn giới thiệu",
    image: "Đường dẫn ảnh",
    formTitle: "Tiêu đề form",
    brand: "Dòng chân trang",
    time: "Giờ hiển thị",
    slides: "Ảnh",
    items: "Mục",
    steps: "Bước"
  };

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var raw = String(reader.result || "");
        resolve(raw.slice(raw.indexOf(",") + 1));
      };
      reader.onerror = function () { reject(new Error("Không đọc được ảnh.")); };
      reader.readAsDataURL(file);
    });
  }

  async function uploadSiteImage(file) {
    if (remote && cloud) {
      var ext = String(file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      var path = "uploads/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
      var sent = await cloud.storage.from("site").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
      if (sent.error) throw new Error(sent.error.message);
      return cloud.storage.from("site").getPublicUrl(path).data.publicUrl;
    }
    var saved = await api("/api/upload", { method: "POST", body: JSON.stringify({ name: file.name, type: file.type, data: await fileToBase64(file) }) });
    return saved.url;
  }

  function escapeHtml(value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function cleanHtml(value) {
    return String(value || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+="[^"]*"/gi, "").replace(/\son\w+='[^']*'/gi, "");
  }

  function canVisualEdit(main) {
    if (/<(form|table|iframe|select|textarea|input)\b/i.test(main)) return false;
    if (/class="[^"]*\bprose\b/.test(main)) return true;
    if (/class="[^"]*\bpage-head\b/.test(main)) return true;
    if (/class="[^"]*\bcard\b/.test(main)) return true;
    return false;
  }

  function contentHost(main) {
    if (!main) return null;
    var prose = main.querySelector(".prose");
    if (prose) return prose;
    var section = null;
    Array.prototype.some.call(main.children, function (node) {
      if (node.classList && node.classList.contains("page-head")) return false;
      section = node;
      return true;
    });
    if (!section) return null;
    if (section.matches && section.matches("section.section")) return section.querySelector(":scope > .wrap") || section;
    return (section.querySelector && section.querySelector(":scope > .wrap")) || section;
  }

  function parseArticle(main) {
    var doc = new DOMParser().parseFromString("<main>" + main + "</main>", "text/html");
    var host = contentHost(doc.querySelector("main"));
    var blocks = [];
    if (host) Array.prototype.forEach.call(host.children, function (node) {
      var tag = node.tagName.toLowerCase();
      if (tag === "article" && node.classList.contains("card")) {
        var titleNode = node.querySelector(":scope > h2, :scope > h3");
        var clone = node.cloneNode(true);
        var cloneTitle = clone.querySelector(":scope > h2, :scope > h3");
        if (cloneTitle) cloneTitle.remove();
        blocks.push({ type: "card", id: node.id || "", title: titleNode ? titleNode.textContent.trim() : "", html: clone.innerHTML.trim() });
      } else if (tag === "h2" || tag === "h3") blocks.push({ type: "heading", level: tag, text: node.textContent.trim() });
      else if (tag === "ul" || tag === "ol") {
        blocks.push({ type: "list", ordered: tag === "ol", items: Array.prototype.map.call(node.querySelectorAll("li"), function (item) { return item.innerHTML.trim(); }) });
      } else if (tag === "img") blocks.push({ type: "image", src: node.getAttribute("src") || "", alt: node.getAttribute("alt") || "" });
      else if (tag === "p" && node.querySelector("img") && node.children.length === 1) {
        var img = node.querySelector("img");
        blocks.push({ type: "image", src: img.getAttribute("src") || "", alt: img.getAttribute("alt") || "" });
      } else blocks.push({ type: "html", html: node.outerHTML });
    });
    var cover = doc.querySelector(".page-head img, .article-cover");
    return {
      kicker: (doc.querySelector(".page-head .kicker") || {}).textContent || "",
      heading: (doc.querySelector(".page-head h1, h1") || {}).textContent || "",
      lead: (doc.querySelector(".page-head .lead, .lead") || {}).textContent || "",
      cover: cover ? { src: cover.getAttribute("src") || "", alt: cover.getAttribute("alt") || "" } : { src: "", alt: "" },
      blocks: blocks,
      raw: main
    };
  }

  function blockHtml(block) {
    if (block.type === "heading") return "<" + (block.level || "h2") + ">" + escapeHtml(block.text) + "</" + (block.level || "h2") + ">";
    if (block.type === "list") {
      var tag = block.ordered ? "ol" : "ul";
      return "<" + tag + ">" + (block.items || []).filter(Boolean).map(function (item) { return "<li>" + cleanHtml(item) + "</li>"; }).join("") + "</" + tag + ">";
    }
    if (block.type === "image") {
      if (!block.src) return "";
      return '<p><img src="' + escapeHtml(block.src) + '" alt="' + escapeHtml(block.alt || "") + '"></p>';
    }
    if (block.type === "card") {
      return '<article class="card"' + (block.id ? ' id="' + escapeHtml(block.id) + '"' : "") + ">" + (block.title ? "<h3>" + escapeHtml(block.title) + "</h3>" : "") + cleanHtml(block.html || "") + "</article>";
    }
    return cleanHtml(block.html || "");
  }

  function buildArticle(parsed) {
    var doc = new DOMParser().parseFromString("<main>" + parsed.raw + "</main>", "text/html");
    var main = doc.querySelector("main");
    var kicker = main.querySelector(".page-head .kicker");
    var heading = main.querySelector(".page-head h1, h1");
    var lead = main.querySelector(".page-head .lead, .lead");
    var head = main.querySelector(".page-head .wrap") || main.querySelector(".page-head");
    if (!kicker && parsed.kicker && head) {
      kicker = doc.createElement("p");
      kicker.className = "kicker";
      if (heading) head.insertBefore(kicker, heading);
      else head.appendChild(kicker);
    }
    if (!lead && parsed.lead && head) {
      lead = doc.createElement("p");
      lead.className = "lead";
      head.appendChild(lead);
    }
    if (kicker) kicker.textContent = parsed.kicker;
    if (heading) heading.textContent = parsed.heading;
    if (lead) lead.textContent = parsed.lead;
    var oldCover = main.querySelector(".page-head img, .article-cover");
    if (oldCover) oldCover.remove();
    if (parsed.cover && parsed.cover.src && head) {
      var img = doc.createElement("img");
      img.className = "article-cover";
      img.src = parsed.cover.src;
      img.alt = parsed.cover.alt || parsed.heading || "";
      head.appendChild(img);
    }
    var host = contentHost(main);
    if (host) host.innerHTML = parsed.blocks.map(blockHtml).join("\n");
    return main.innerHTML;
  }

  function previewSrc(src) {
    if (!src) return "";
    try { return new URL(src, location.origin + "/" + currentPath).href; } catch (error) { return src; }
  }

  function bindFields(container, value) {
    if (Array.isArray(value)) {
      var reads = value.map(function (item, index) {
        var box = document.createElement("div");
        box.className = "sub";
        var heading = document.createElement("h3");
        heading.textContent = "Mục " + (index + 1);
        box.appendChild(heading);
        var read = bindFields(box, item);
        container.appendChild(box);
        return read;
      });
      return function () { return reads.map(function (read) { return read(); }); };
    }
    var readers = {};
    var hidden = {};
    Object.keys(value).forEach(function (key) {
      var child = value[key];
      if (key === "href" || key === "kind") {
        hidden[key] = child;
        return;
      }
      if (child && typeof child === "object") {
        var group = document.createElement("div");
        var title = document.createElement("h3");
        title.textContent = fieldNames[key] || key;
        group.appendChild(title);
        readers[key] = bindFields(group, child);
        container.appendChild(group);
        return;
      }
      var label = document.createElement("label");
      label.className = "field";
      label.appendChild(document.createTextNode(fieldNames[key] || key));
      var long = String(child).length > 70 || key === "text" || key === "body" || key === "lead" || key === "note" || key === "fit" || key === "brand";
      var input = document.createElement(long ? "textarea" : "input");
      if (long) input.className = "short";
      input.value = child == null ? "" : String(child);
      label.appendChild(input);
      container.appendChild(label);
      readers[key] = function () { return input.value.trim(); };
      if (key === "src" || key === "image") {
        var file = document.createElement("input");
        file.type = "file";
        file.accept = "image/*";
        var note = document.createElement("span");
        note.className = "msg";
        file.addEventListener("change", async function () {
          if (!file.files || !file.files[0]) return;
          try {
            say(note, "Đang tải ảnh...", true);
            input.value = await uploadSiteImage(file.files[0]);
            say(note, "Đã tải. Bấm Lưu để khách thấy ảnh.", true);
          } catch (error) {
            say(note, error.message, false);
          }
        });
        label.appendChild(file);
        label.appendChild(note);
      }
    });
    return function () {
      var out = {};
      Object.keys(hidden).forEach(function (key) { out[key] = hidden[key]; });
      Object.keys(readers).forEach(function (key) { out[key] = readers[key](); });
      return out;
    };
  }

  function blankValue(value) {
    if (Array.isArray(value)) return value.some(blankValue);
    if (value && typeof value === "object") return Object.keys(value).some(function (key) { return blankValue(value[key]); });
    return String(value || "").trim() === "";
  }

  async function paintHome(root) {
    var cms;
    try {
      cms = await api("/api/cms");
      if (cms.lanes && !cms.lanes.photos) {
        var home = await fetch("/index.html").then(function (response) { return response.text(); });
        var doc = new DOMParser().parseFromString(home, "text/html");
        cms.lanes.photos = Array.prototype.map.call(doc.querySelectorAll(".lane img"), function (img) {
          return { src: img.getAttribute("src") || "", alt: img.getAttribute("alt") || "" };
        });
      }
    } catch (error) {
      var fail = document.createElement("article");
      fail.className = "card";
      fail.textContent = error.message;
      root.appendChild(fail);
      return;
    }
    var note = document.createElement("p");
    note.className = "desc";
    note.textContent = remote
      ? "Lưu trên Supabase. Khách thấy chữ mới khi tải lại trang chủ."
      : "Lưu xong, mục đó được ghi vào trang chủ trên máy này. Đoạn SEO đầu trang vẫn sửa bằng mục Tất cả trang.";
    root.appendChild(note);
    homeSections.forEach(function (meta) {
      var key = meta[0];
      var data = cms[key];
      if (!data) return;
      var card = document.createElement("article");
      card.className = "card";
      var heading = document.createElement("h2");
      heading.textContent = meta[1];
      card.appendChild(heading);
      if (meta[2]) {
        var hint = document.createElement("p");
        hint.className = "desc";
        hint.textContent = meta[2];
        card.appendChild(hint);
      }
      var read = bindFields(card, data);
      var row = document.createElement("p");
      row.className = "row";
      var save = document.createElement("button");
      save.type = "button";
      save.className = "btn";
      save.textContent = "Lưu mục này";
      var msg = document.createElement("span");
      msg.className = "msg";
      save.addEventListener("click", async function () {
        var next = read();
        if (blankValue(next)) {
          say(msg, "Điền đủ các ô trước khi lưu.", false);
          return;
        }
        try {
          await api("/api/cms", { method: "POST", body: JSON.stringify({ section: key, data: next }) });
          say(msg, remote ? "Đã lưu trên Supabase." : "Đã ghi lên trang chủ.", true);
        } catch (error) {
          say(msg, error.message, false);
        }
      });
      row.appendChild(save);
      row.appendChild(msg);
      card.appendChild(row);
      root.appendChild(card);
    });
  }

  function paintEditor(root, list) {
    var card = document.createElement("article");
    card.className = "card";
    var postsMode = view === "posts";
    var toolbar = document.createElement("div");
    toolbar.className = "row";
    if (postsMode) {
      var addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn";
      addBtn.textContent = "+ Thêm bài";
      addBtn.addEventListener("click", function () {
        showAddScreen();
      });
      toolbar.appendChild(addBtn);
    }
    var search = document.createElement("input");
    search.className = "search";
    search.placeholder = "Tìm theo tên bài hoặc tiêu đề";
    var box = document.createElement("div");
    box.className = "list";
    var createForm = document.createElement("form");
    createForm.hidden = true;
    createForm.innerHTML = '<h3>Thêm bài mới</h3><label class="field">Tiêu đề bài<input name="title" required></label><label class="field">Đường dẫn<input name="slug" placeholder="tu-dong-theo-tieu-de"></label><label class="field">Đoạn dẫn<textarea name="lead" class="short"></textarea></label><label class="field">Mô tả Google<textarea name="description" class="short"></textarea></label><p class="row"><button class="btn" type="submit">Lưu bài mới</button><button class="btn light" type="button" id="cancel-create">Hủy</button><span class="msg"></span></p>';
    createForm.title.addEventListener("input", function () {
      if (!createForm.slug.dataset.locked) createForm.slug.value = slugify(createForm.title.value);
    });
    createForm.slug.addEventListener("input", function () { createForm.slug.dataset.locked = "1"; });
    createForm.querySelector("#cancel-create").addEventListener("click", function () { showListScreen(); });
    createForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      var msg = createForm.querySelector(".msg");
      try {
        var created = await api("/api/article", { method: "POST", body: JSON.stringify({ title: createForm.title.value.trim(), slug: createForm.slug.value.trim(), lead: createForm.lead.value.trim(), description: createForm.description.value.trim() }) });
        var pageData = await api("/api/pages");
        pages = pageData.pages;
        list = pages.filter(function (page) { return isArticlePath(page.path); });
        await showEditScreen(created.path);
        say(form.querySelector("#save-msg"), "Đã thêm bài. Sửa nội dung rồi bấm Lưu bài.", true);
      } catch (error) {
        say(msg, error.message, false);
      }
    });
    var form = document.createElement("form");
    form.hidden = true;
    form.innerHTML = '<p class="desc" id="edit-path"></p><label class="field">Tiêu đề trình duyệt<input name="title" required></label><label class="field">Mô tả Google<textarea name="description" class="short"></textarea></label><label class="field">Canonical<input name="canonical" placeholder="Để trống nếu giữ nguyên"></label><div id="visual-edit"></div><div id="html-edit" hidden><label class="field">Nội dung trang<textarea name="main"></textarea></label></div><p class="row"><button class="btn" type="submit">Lưu bài</button><button class="btn light" type="button" id="toggle-html">Sửa mã HTML</button><a class="btn light" id="edit-open" target="_blank" rel="noopener">Xem trang</a><button class="btn light" type="button" id="delete-page" hidden>Xóa bài</button><span class="msg" id="save-msg"></span></p>';
    var parsed = null;
    var htmlMode = false;
    async function removeArticle(file) {
      if (!isArticlePath(file)) return;
      if (!confirm("Xóa bài này? Khách sẽ không còn thấy bài trên website.")) return;
      await api("/api/article", { method: "POST", body: JSON.stringify({ action: "delete", path: file }) });
      var pageData = await api("/api/pages");
      pages = pageData.pages;
      list = pages.filter(function (page) { return postsMode ? isArticlePath(page.path) : true; });
      if (postsMode) list = pages.filter(function (page) { return isArticlePath(page.path); });
      currentPath = "";
      form.hidden = true;
      showListScreen();
    }
    var crumb = document.createElement("p");
    crumb.className = "crumb";
    var listPane = document.createElement("div");
    var editPane = document.createElement("div");
    editPane.hidden = true;
    var backRow = document.createElement("p");
    backRow.className = "row editor-actions";
    var exitBtn = document.createElement("button");
    exitBtn.type = "button";
    exitBtn.className = "btn light";
    exitBtn.textContent = "Thoát";
    exitBtn.addEventListener("click", function () { showListScreen(); });
    backRow.appendChild(exitBtn);
    function showListScreen() {
      editorAct = "";
      editorPath = "";
      currentPath = "";
      listPane.hidden = false;
      editPane.hidden = true;
      createForm.hidden = true;
      form.hidden = true;
      var item = itemByView(view);
      setViewHeading(item ? item.label : "Quản trị", item ? item.desc : "");
      crumb.textContent = "Bảng điều khiển / " + (item ? item.label : "Quản trị");
      writeAdminHash(view, "", "");
      paintList();
      var main = document.querySelector(".main");
      if (main) main.scrollTop = 0;
    }
    function showAddScreen() {
      editorAct = "add";
      editorPath = "";
      currentPath = "";
      listPane.hidden = true;
      editPane.hidden = false;
      createForm.hidden = false;
      form.hidden = true;
      createForm.title.value = "";
      createForm.slug.value = "";
      createForm.lead.value = "";
      createForm.description.value = "";
      say(createForm.querySelector(".msg"), "", true);
      setViewHeading("Thêm bài", "Điền tiêu đề rồi lưu để vào trang sửa nội dung.");
      crumb.textContent = "Bảng điều khiển / Bài viết / Thêm mới";
      writeAdminHash(view, "add", "");
      var main = document.querySelector(".main");
      if (main) main.scrollTop = 0;
    }
    async function showEditScreen(file) {
      editorAct = "edit";
      editorPath = file;
      listPane.hidden = true;
      editPane.hidden = false;
      createForm.hidden = true;
      await openPage(file, form);
      var item = itemByView(view);
      setViewHeading(postsMode ? "Sửa bài" : "Sửa trang", file);
      crumb.textContent = "Bảng điều khiển / " + (item ? item.label : "Quản trị") + " / Sửa";
      writeAdminHash(view, "edit", file);
      var main = document.querySelector(".main");
      if (main) main.scrollTop = 0;
    }
    function paintList() {
      var query = search.value.trim().toLowerCase();
      box.replaceChildren();
      list.filter(function (page) {
        return !query || page.path.toLowerCase().indexOf(query) >= 0 || page.title.toLowerCase().indexOf(query) >= 0;
      }).forEach(function (page) {
        if (!postsMode) {
          var button = document.createElement("button");
          button.type = "button";
          button.className = page.path === currentPath ? "on" : "";
          button.innerHTML = "<strong></strong><small></small>";
          button.querySelector("strong").textContent = page.title || page.path;
          button.querySelector("small").textContent = page.path;
          button.addEventListener("click", function () { showEditScreen(page.path); });
          box.appendChild(button);
          return;
        }
        var row = document.createElement("div");
        row.className = "post-row" + (page.path === currentPath ? " on" : "");
        row.innerHTML = "<div class=\"grow\"><strong></strong><small></small></div>";
        row.querySelector("strong").textContent = page.title || page.path;
        row.querySelector("small").textContent = page.path;
        [["Sửa", "edit"], ["Xem", "view"], ["Xóa", "delete"]].forEach(function (pair) {
          var action = document.createElement(pair[1] === "view" ? "a" : "button");
          action.className = "btn light";
          action.textContent = pair[0];
          if (pair[1] === "view") {
            action.href = page.path;
            action.target = "_blank";
            action.rel = "noopener";
          } else {
            action.type = "button";
            action.addEventListener("click", function () {
              if (pair[1] === "edit") {
                showEditScreen(page.path);
              } else removeArticle(page.path).catch(function (error) { alert(error.message); });
            });
          }
          row.appendChild(action);
        });
        box.appendChild(row);
      });
    }
    function readBlocks() {
      return Array.prototype.map.call(form.querySelectorAll(".edit-block"), function (node) {
        var type = node.getAttribute("data-type");
        if (type === "heading") return { type: "heading", level: node.querySelector("[name=level]").value, text: node.querySelector("[name=text]").value.trim() };
        if (type === "list") {
          var listNode = node.querySelector("[name=items]");
          return {
            type: "list",
            ordered: listNode.tagName.toLowerCase() === "ol",
            items: Array.prototype.map.call(listNode.querySelectorAll("li"), function (item) { return item.innerHTML.trim(); }).filter(Boolean)
          };
        }
        if (type === "image") return { type: "image", src: node.querySelector("[name=src]").value.trim(), alt: node.querySelector("[name=alt]").value.trim() };
        if (type === "card") return { type: "card", id: node.getAttribute("data-id") || "", title: node.querySelector("[name=card-title]").value.trim(), html: node.querySelector("[name=html]").innerHTML };
        return { type: "html", html: node.querySelector("[name=html]").innerHTML };
      });
    }
    function readVisual() {
      if (!parsed) return pageField(form, "main").value;
      parsed.heading = form.querySelector("[name=heading]").value.trim();
      parsed.lead = form.querySelector("[name=lead]").value.trim();
      parsed.kicker = form.querySelector("[name=kicker]").value.trim();
      parsed.cover.src = form.querySelector("[name=cover-src]").value.trim();
      parsed.cover.alt = form.querySelector("[name=cover-alt]").value.trim();
      parsed.blocks = readBlocks();
      return buildArticle(parsed);
    }
    function paintVisual() {
      var host = form.querySelector("#visual-edit");
      host.replaceChildren();
      if (!parsed) return;
      host.innerHTML = '<p class="desc">Sửa chữ trực tiếp. Liên kết trong đoạn văn được giữ. Bấm Thêm ảnh rồi chọn file từ máy.</p><label class="field">Dòng nhỏ phía trên<input name="kicker"></label><label class="field">Tiêu đề bài<input name="heading" required></label><label class="field">Đoạn dẫn<textarea name="lead" class="short"></textarea></label><div class="sub cover-box"><h3>Ảnh đại diện</h3><img class="edit-preview" alt=""><p class="desc" id="cover-empty">Chưa có ảnh đại diện.</p><label class="field">Chữ mô tả ảnh<input name="cover-alt"></label><label class="field">Đường dẫn ảnh<input name="cover-src" placeholder="Dán link ảnh nếu đã có"></label><label class="field">Tải ảnh lên<input name="cover-file" type="file" accept="image/*"></label><p class="row"><button class="btn light" type="button" id="cover-clear">Xóa ảnh đại diện</button></p><p class="msg" id="cover-msg"></p></div><div class="edit-blocks"></div><p class="row add-row"><button class="btn light" type="button" data-add="html">Thêm đoạn</button><button class="btn light" type="button" data-add="heading">Thêm tiêu đề</button><button class="btn light" type="button" data-add="list">Thêm danh sách</button><button class="btn light" type="button" data-add="image">Thêm ảnh</button><button class="btn light" type="button" data-add="card">Thêm thẻ</button></p>';
      form.kicker.value = parsed.kicker;
      form.heading.value = parsed.heading;
      form.lead.value = parsed.lead;
      form.querySelector("[name=cover-src]").value = parsed.cover.src || "";
      form.querySelector("[name=cover-alt]").value = parsed.cover.alt || "";
      var preview = form.querySelector(".cover-box .edit-preview");
      var empty = form.querySelector("#cover-empty");
      function showCover(src) {
        if (src) {
          preview.hidden = false;
          preview.src = previewSrc(src);
          empty.hidden = true;
        } else {
          preview.hidden = true;
          preview.removeAttribute("src");
          empty.hidden = false;
        }
      }
      showCover(parsed.cover.src);
      form.querySelector("[name=cover-src]").addEventListener("input", function () {
        parsed.cover.src = form.querySelector("[name=cover-src]").value.trim();
        showCover(parsed.cover.src);
      });
      form.querySelector("#cover-clear").addEventListener("click", function () {
        parsed.cover.src = "";
        form.querySelector("[name=cover-src]").value = "";
        showCover("");
      });
      form.querySelector("[name=cover-file]").addEventListener("change", async function (event) {
        var file = event.target.files && event.target.files[0];
        if (!file) return;
        var note = form.querySelector("#cover-msg");
        try {
          say(note, "Đang tải ảnh...", true);
          parsed.cover.src = await uploadSiteImage(file);
          form.querySelector("[name=cover-src]").value = parsed.cover.src;
          showCover(parsed.cover.src);
          say(note, "Đã tải. Bấm Lưu bài để khách thấy ảnh.", true);
        } catch (error) {
          say(note, error.message, false);
        }
      });
      var blocks = host.querySelector(".edit-blocks");
      function paintBlocks() {
        blocks.replaceChildren();
        parsed.blocks.forEach(function (block, index) {
          var node = document.createElement("div");
          node.className = "sub edit-block";
          node.setAttribute("data-type", block.type);
          var bar = document.createElement("div");
          bar.className = "row";
          var label = document.createElement("strong");
          label.textContent = block.type === "heading" ? "Tiêu đề" : block.type === "list" ? "Danh sách" : block.type === "image" ? "Ảnh" : block.type === "card" ? "Thẻ" : "Đoạn văn";
          if (block.type === "card") node.setAttribute("data-id", block.id || "");
          bar.appendChild(label);
          [["Lên", -1], ["Xuống", 1]].forEach(function (pair) {
            var move = document.createElement("button");
            move.type = "button";
            move.className = "btn light";
            move.textContent = pair[0];
            move.addEventListener("click", function () {
              var next = index + pair[1];
              if (next < 0 || next >= parsed.blocks.length) return;
              parsed.blocks = readBlocks();
              var swap = parsed.blocks[index];
              parsed.blocks[index] = parsed.blocks[next];
              parsed.blocks[next] = swap;
              paintBlocks();
            });
            bar.appendChild(move);
          });
          var remove = document.createElement("button");
          remove.type = "button";
          remove.className = "btn light";
          remove.textContent = "Xóa";
          remove.addEventListener("click", function () {
            parsed.blocks = readBlocks();
            parsed.blocks.splice(index, 1);
            paintBlocks();
          });
          bar.appendChild(remove);
          node.appendChild(bar);
          if (block.type === "heading") {
            node.insertAdjacentHTML("beforeend", '<label class="field">Kiểu<select name="level"><option value="h2">Tiêu đề lớn</option><option value="h3">Tiêu đề nhỏ</option></select></label><label class="field">Chữ<input name="text"></label>');
            node.querySelector("[name=level]").value = block.level || "h2";
            node.querySelector("[name=text]").value = block.text || "";
          } else if (block.type === "list") {
            var tools = document.createElement("div");
            tools.className = "row";
            var addItem = document.createElement("button");
            addItem.type = "button";
            addItem.className = "btn light";
            addItem.textContent = "Thêm mục";
            addItem.addEventListener("click", function () {
              var listNode = node.querySelector("[name=items]");
              var item = document.createElement("li");
              item.textContent = "";
              listNode.appendChild(item);
              item.focus();
            });
            var toggle = document.createElement("button");
            toggle.type = "button";
            toggle.className = "btn light";
            toggle.textContent = block.ordered ? "Bỏ đánh số" : "Đánh số";
            toggle.addEventListener("click", function () {
              parsed.blocks = readBlocks();
              parsed.blocks[index].ordered = !parsed.blocks[index].ordered;
              paintBlocks();
            });
            tools.appendChild(addItem);
            tools.appendChild(toggle);
            node.appendChild(tools);
            var listNode = document.createElement(block.ordered ? "ol" : "ul");
            listNode.className = "rich";
            listNode.setAttribute("name", "items");
            listNode.setAttribute("contenteditable", "true");
            (block.items && block.items.length ? block.items : [""]).forEach(function (item) {
              var li = document.createElement("li");
              li.innerHTML = item || "";
              listNode.appendChild(li);
            });
            node.appendChild(listNode);
          } else if (block.type === "card") {
            node.insertAdjacentHTML("beforeend", '<label class="field">Tiêu đề thẻ<input name="card-title"></label>');
            node.querySelector("[name=card-title]").value = block.title || "";
            var cardTools = document.createElement("div");
            cardTools.className = "row";
            [["Đậm", "bold"], ["Nghiêng", "italic"], ["Liên kết", "link"]].forEach(function (pair) {
              var button = document.createElement("button");
              button.type = "button";
              button.className = "btn light";
              button.textContent = pair[0];
              button.addEventListener("click", function () {
                node.querySelector("[name=html]").focus();
                if (pair[1] === "link") {
                  var href = prompt("Dán đường dẫn, ví dụ hang-dhl.html");
                  if (href) document.execCommand("createLink", false, href);
                } else document.execCommand(pair[1], false, null);
              });
              cardTools.appendChild(button);
            });
            node.appendChild(cardTools);
            var cardEditor = document.createElement("div");
            cardEditor.className = "rich";
            cardEditor.setAttribute("name", "html");
            cardEditor.setAttribute("contenteditable", "true");
            cardEditor.innerHTML = block.html || "<p></p>";
            node.appendChild(cardEditor);
          } else if (block.type === "image") {
            node.insertAdjacentHTML("beforeend", '<img class="edit-preview" alt=""><p class="desc img-empty">Chưa chọn ảnh.</p><label class="field">Chữ mô tả ảnh<input name="alt"></label><label class="field">Đường dẫn ảnh<input name="src" placeholder="Dán link ảnh nếu đã có"></label><label class="field">Đổi ảnh<input name="file" type="file" accept="image/*"></label><p class="msg"></p>');
            node.querySelector("[name=src]").value = block.src || "";
            node.querySelector("[name=alt]").value = block.alt || "";
            var image = node.querySelector(".edit-preview");
            var emptyImg = node.querySelector(".img-empty");
            function showImage(src) {
              if (src) {
                image.hidden = false;
                image.src = previewSrc(src);
                emptyImg.hidden = true;
              } else {
                image.hidden = true;
                image.removeAttribute("src");
                emptyImg.hidden = false;
              }
            }
            showImage(block.src);
            node.querySelector("[name=src]").addEventListener("input", function () {
              showImage(node.querySelector("[name=src]").value.trim());
            });
            node.querySelector("[name=file]").addEventListener("change", async function (event) {
              var file = event.target.files && event.target.files[0];
              if (!file) return;
              var note = node.querySelector(".msg");
              try {
                say(note, "Đang tải ảnh...", true);
                var url = await uploadSiteImage(file);
                node.querySelector("[name=src]").value = url;
                showImage(url);
                say(note, "Đã tải. Bấm Lưu bài để khách thấy ảnh.", true);
              } catch (error) {
                say(note, error.message, false);
              }
            });
          } else {
            var tools = document.createElement("div");
            tools.className = "row";
            [["Đậm", "bold"], ["Nghiêng", "italic"], ["Liên kết", "link"]].forEach(function (pair) {
              var button = document.createElement("button");
              button.type = "button";
              button.className = "btn light";
              button.textContent = pair[0];
              button.addEventListener("click", function () {
                node.querySelector("[name=html]").focus();
                if (pair[1] === "link") {
                  var href = prompt("Dán đường dẫn, ví dụ ../bao-gia.html");
                  if (href) document.execCommand("createLink", false, href);
                } else document.execCommand(pair[1], false, null);
              });
              tools.appendChild(button);
            });
            node.appendChild(tools);
            var editor = document.createElement("div");
            editor.className = "rich";
            editor.setAttribute("name", "html");
            editor.setAttribute("contenteditable", "true");
            editor.innerHTML = block.html || "<p></p>";
            node.appendChild(editor);
          }
          blocks.appendChild(node);
        });
      }
      paintBlocks();
      host.querySelectorAll("[data-add]").forEach(function (button) {
        button.addEventListener("click", function () {
          parsed.blocks = readBlocks();
          var kind = button.getAttribute("data-add");
          if (kind === "heading") parsed.blocks.push({ type: "heading", level: "h2", text: "" });
          else if (kind === "list") parsed.blocks.push({ type: "list", ordered: false, items: [""] });
          else if (kind === "image") parsed.blocks.push({ type: "image", src: "", alt: "" });
          else if (kind === "card") parsed.blocks.push({ type: "card", id: "", title: "", html: "<p></p>" });
          else parsed.blocks.push({ type: "html", html: "<p></p>" });
          paintBlocks();
          if (kind === "image") {
            var files = blocks.querySelectorAll('.edit-block[data-type="image"] [name=file]');
            if (files.length) files[files.length - 1].click();
          }
        });
      });
    }
    search.addEventListener("input", paintList);
    form.querySelector("#delete-page").addEventListener("click", function () {
      removeArticle(currentPath).catch(function (error) { say(form.querySelector("#save-msg"), error.message, false); });
    });
    form.querySelector("#toggle-html").addEventListener("click", function () {
      htmlMode = !htmlMode;
      if (htmlMode) pageField(form, "main").value = parsed ? readVisual() : pageField(form, "main").value;
      else if (canVisualEdit(pageField(form, "main").value)) {
        parsed = parseArticle(pageField(form, "main").value);
        paintVisual();
      }
      form.querySelector("#visual-edit").hidden = htmlMode;
      form.querySelector("#html-edit").hidden = !htmlMode;
      form.querySelector("#toggle-html").textContent = htmlMode ? "Sửa dễ hơn" : "Sửa mã HTML";
    });
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var msg = form.querySelector("#save-msg");
      try {
        var main = htmlMode || !parsed ? pageField(form, "main").value : readVisual();
        var title = pageField(form, "title").value.trim();
        if (!title || !String(main).trim()) throw new Error("Tiêu đề và nội dung không được trống.");
        await api("/api/page", { method: "POST", body: JSON.stringify({ path: currentPath, title: title, description: pageField(form, "description").value.trim(), canonical: pageField(form, "canonical").value.trim(), main: main }) });
        var found = pages.find(function (page) { return page.path === currentPath; });
        if (found) found.title = title;
        if (parsed) parsed.raw = main;
        pageField(form, "main").value = main;
        paintList();
        say(msg, remote ? "Đã lưu trên Supabase." : "Đã lưu trang.", true);
      } catch (error) {
        say(msg, error.message, false);
      }
    });
    if (postsMode) toolbar && listPane.appendChild(toolbar);
    listPane.appendChild(search);
    listPane.appendChild(box);
    editPane.appendChild(backRow);
    editPane.appendChild(createForm);
    editPane.appendChild(form);
    card.appendChild(crumb);
    card.appendChild(listPane);
    card.appendChild(editPane);
    root.appendChild(card);
    form._paintList = paintList;
    form._paintVisual = paintVisual;
    form._setParsed = function (next) { parsed = next; htmlMode = false; };
    if (postsMode && editorAct === "add") showAddScreen();
    else if (editorAct === "edit" && editorPath) showEditScreen(editorPath).catch(function (error) { alert(error.message); showListScreen(); });
    else showListScreen();
  }

  async function openPage(file, form) {
    var data = await api("/api/page?path=" + encodeURIComponent(file));
    currentPath = file;
    form.hidden = false;
    pageField(form, "title").value = data.title || "";
    pageField(form, "description").value = data.description || "";
    pageField(form, "canonical").value = data.canonical || "";
    pageField(form, "main").value = data.main.trim();
    form.querySelector("#edit-path").textContent = file;
    form.querySelector("#edit-open").href = file;
    form.querySelector("#delete-page").hidden = !isArticlePath(file);
    var visual = canVisualEdit(data.main);
    form._setParsed(visual ? parseArticle(data.main) : null);
    form.querySelector("#visual-edit").hidden = !visual;
    form.querySelector("#html-edit").hidden = visual;
    form.querySelector("#toggle-html").hidden = !visual;
    form.querySelector("#toggle-html").textContent = "Sửa mã HTML";
    if (visual) form._paintVisual();
    else form.querySelector("#visual-edit").replaceChildren();
    if (form._paintList) form._paintList();
    say(form.querySelector("#save-msg"), "", true);
  }

  var note = document.querySelector("#cloud-note");
  if (note) note.textContent = remote ? "Đăng nhập bằng user đã tạo trong Supabase." : "Chưa nối Supabase. Trên máy này dùng email và mật khẩu local. Site công khai chưa sửa được từ xa.";

  function enter(email) {
    document.querySelector("#user-label").textContent = email || "Admin";
    document.querySelector("#avatar").textContent = String(email || "A").trim().charAt(0).toUpperCase();
    document.body.classList.add("in");
    boot().catch(function (error) {
      document.body.classList.remove("in");
      say(document.querySelector("#login-msg"), error.message, false);
    });
  }

  window.addEventListener("hashchange", function () {
    if (ignoreHash || !document.body.classList.contains("in") || !pages.length) return;
    var route = readAdminHash();
    var nextView = route.view || "dashboard";
    if (nextView === view && (route.act || "") === (editorAct || "") && (route.path || "") === (editorPath || "")) return;
    go(nextView, route.act, route.path);
  });

  if (remote) {
    cloud.auth.getSession().then(function (result) {
      var session = result.data && result.data.session;
      if (!session) return;
      token = session.access_token;
      enter(session.user.email);
    });
  } else if (token) {
    enter("Admin");
  }
})();
