(function () {
  var cfg = window.BB_SUPABASE || {};
  var remote = Boolean(cfg.url && cfg.key && window.supabase);
  var cloud = remote ? window.supabase.createClient(cfg.url, cfg.key) : null;
  var token = sessionStorage.getItem("bb-admin") || "";
  var pages = [];
  var leads = [];
  var view = "dashboard";
  var openGroups = { dashboard: true, content: true };
  var currentPath = "";

  var groups = [
    { key: "dashboard", label: "TỔNG QUAN", items: [
      { view: "dashboard", label: "Tổng quan", desc: "Bản đồ các mục quản lý" }
    ]},
    { key: "content", label: "NỘI DUNG", items: [
      { view: "inbox", label: "Hộp thư liên hệ", desc: "Form báo giá từ trang chủ", badge: true },
      { view: "posts", label: "Bài viết", desc: "Sửa tiêu đề và nội dung bài" },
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
      var pages = [];
      xml.replace(/<loc>([^<]+)<\/loc>/g, function (_, loc) {
        var file = pagePathFromLoc(loc);
        if (file === "adminbp.html" || file === "quan-tri.html") return;
        pages.push({ path: file, title: titles[file] || file });
      });
      return { pages: pages };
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
      var html = await fetch("/" + file).then(function (response) { return response.text(); });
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
      return { ok: true };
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
        button.addEventListener("click", function () { go(item.view); });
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
    go(view);
  }

  function go(name) {
    view = name;
    currentPath = "";
    var item = itemByView(name);
    document.querySelector("#view-title").textContent = item ? item.label : "Quản trị";
    document.querySelector("#view-desc").textContent = item ? item.desc : "";
    paintNav();
    var root = document.querySelector("#view");
    root.replaceChildren();
    if (name === "dashboard") paintDashboard(root);
    else if (name === "inbox") paintInbox(root);
    else if (name === "info") paintInfo(root);
    else if (name === "home") paintHome(root);
    else if (name === "posts") paintEditor(root, pages.filter(function (page) { return page.path.indexOf("bai-viet/") === 0 || page.path.indexOf("en/article") === 0; }));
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
  }

  function paintDashboard(root) {
    var stats = document.createElement("div");
    stats.className = "stats";
    [["Số trang", pages.length], ["Yêu cầu báo giá", leads.length], ["Bài viết", pages.filter(function (page) { return page.path.indexOf("bai-viet/") === 0; }).length]].forEach(function (pair) {
      var card = document.createElement("article");
      card.className = "stat";
      card.innerHTML = "<span></span><b></b>";
      card.querySelector("span").textContent = pair[0];
      card.querySelector("b").textContent = String(pair[1]);
      stats.appendChild(card);
    });
    root.appendChild(stats);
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

  async function uploadSiteImage(file) {
    var ext = String(file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    var path = "uploads/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
    var sent = await cloud.storage.from("site").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
    if (sent.error) throw new Error(sent.error.message);
    return cloud.storage.from("site").getPublicUrl(path).data.publicUrl;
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
      if ((key === "src" || key === "image") && remote) {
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
    var search = document.createElement("input");
    search.className = "search";
    search.placeholder = "Tìm theo tên file hoặc tiêu đề";
    var box = document.createElement("div");
    box.className = "list";
    var form = document.createElement("form");
    form.hidden = true;
    form.innerHTML = '<p class="desc" id="edit-path"></p><label class="field">Tiêu đề trình duyệt<input name="title" required></label><label class="field">Mô tả Google<textarea name="description" class="short"></textarea></label><label class="field">Canonical<input name="canonical" placeholder="Để trống nếu giữ nguyên"></label><label class="field">Nội dung trang<textarea name="main" required></textarea></label><p class="row"><button class="btn" type="submit">Lưu trang</button><a class="btn light" id="edit-open" target="_blank" rel="noopener">Xem trang</a><span class="msg"></span></p>';
    function paintList() {
      var query = search.value.trim().toLowerCase();
      box.replaceChildren();
      list.filter(function (page) {
        return !query || page.path.toLowerCase().indexOf(query) >= 0 || page.title.toLowerCase().indexOf(query) >= 0;
      }).forEach(function (page) {
        var button = document.createElement("button");
        button.type = "button";
        button.innerHTML = "<strong></strong><small></small>";
        button.querySelector("strong").textContent = page.title || page.path;
        button.querySelector("small").textContent = page.path;
        button.addEventListener("click", function () { openPage(page.path, form); });
        box.appendChild(button);
      });
    }
    search.addEventListener("input", paintList);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var msg = form.querySelector(".msg");
      try {
        await api("/api/page", { method: "POST", body: JSON.stringify({ path: currentPath, title: form.title.value.trim(), description: form.description.value.trim(), canonical: form.canonical.value.trim(), main: form.main.value }) });
        var found = pages.find(function (page) { return page.path === currentPath; });
        if (found) found.title = form.title.value.trim();
        paintList();
        say(msg, remote ? "Đã lưu trên Supabase." : "Đã lưu trang.", true);
      } catch (error) {
        say(msg, error.message, false);
      }
    });
    card.appendChild(search);
    card.appendChild(box);
    card.appendChild(form);
    root.appendChild(card);
    paintList();
    if (list.length === 1) openPage(list[0].path, form);
  }

  async function openPage(file, form) {
    var data = await api("/api/page?path=" + encodeURIComponent(file));
    currentPath = file;
    form.hidden = false;
    form.title.value = data.title;
    form.description.value = data.description || "";
    form.canonical.value = data.canonical || "";
    form.main.value = data.main.trim();
    form.querySelector("#edit-path").textContent = file;
    form.querySelector("#edit-open").href = file;
    say(form.querySelector(".msg"), "", true);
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
