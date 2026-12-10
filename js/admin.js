(function () {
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
      { view: "all", label: "Tất cả trang", desc: "Mở bất kỳ trang HTML nào" }
    ]},
    { key: "tools", label: "CÔNG CỤ", items: [
      { view: "quote", label: "Bảng cước", desc: "Trang báo giá theo kg" },
      { view: "track", label: "Tra cứu vận đơn", desc: "Trang khách dán mã vận đơn" }
    ]}
  ];

  function say(el, text, ok) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "msg" + (text ? (ok ? " ok" : " bad") : "");
  }

  async function api(path, options) {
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
      var data = await api("/api/login", { method: "POST", body: JSON.stringify({ password: new FormData(form).get("password") }) });
      token = data.token;
      sessionStorage.setItem("bb-admin", token);
      var email = String(new FormData(form).get("email") || "Admin");
      document.querySelector("#user-label").textContent = email;
      document.querySelector("#avatar").textContent = email.trim().charAt(0).toUpperCase();
      document.body.classList.add("in");
      await boot();
    } catch (error) {
      say(msg, error.message, false);
    }
  });

  document.querySelector("#logout").addEventListener("click", function () {
    token = "";
    sessionStorage.removeItem("bb-admin");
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
    else if (name === "home") paintEditor(root, pages.filter(function (page) { return page.path === "index.html" || page.path === "en/index.html"; }));
    else if (name === "posts") paintEditor(root, pages.filter(function (page) { return page.path.indexOf("bai-viet/") === 0 || page.path.indexOf("en/article") === 0; }));
    else if (name === "routes") paintEditor(root, pages.filter(function (page) { return page.path.indexOf("gui-hang-di-") === 0; }));
    else if (name === "services") paintEditor(root, pages.filter(function (page) { return /^(dich-vu|hang-dhl|hang-fedex|hang-ups|en\/services|en\/dhl|en\/fedex|en\/ups)\.html$/.test(page.path); }));
    else if (name === "policies") paintEditor(root, pages.filter(function (page) { return /dieu-khoan|bao-mat|boi-thuong|khieu-nai|en\/(terms|privacy|claims|complaints)/.test(page.path); }));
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
    card.querySelector(".desc").textContent = pages.length + " trang · Chọn khu vực để chỉnh sửa";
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
    card.innerHTML = "<h2>Hộp thư liên hệ</h2><p class=\"desc\">Yêu cầu gửi khi server local đang chạy. Lưu trong data/leads.json trên máy này.</p>";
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
          await api("/api/leads", { method: "POST", body: JSON.stringify({ remove: index }) });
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
    card.innerHTML = "<h2>Điểm nhận và điện thoại</h2><p class=\"desc\">Lưu xong, cụm chữ cũ được thay trên mọi trang. Đổi từng dòng cho đúng.</p>";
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
        var items = [...form.querySelectorAll("input")].map(function (input) { return { id: input.name, value: input.value.trim() }; });
        var saved = await api("/api/settings", { method: "POST", body: JSON.stringify({ items: items }) });
        say(msg, "Đã lưu. Có " + saved.files + " file đổi chữ.", true);
      } catch (error) {
        say(msg, error.message, false);
      }
    });
    card.appendChild(form);
    root.appendChild(card);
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
    form.innerHTML = '<p class="desc" id="edit-path"></p><label class="field">Tiêu đề trình duyệt<input name="title" required></label><label class="field">Nội dung trang<textarea name="main" required></textarea></label><p class="row"><button class="btn" type="submit">Lưu trang</button><a class="btn light" id="edit-open" target="_blank" rel="noopener">Xem trang</a><span class="msg"></span></p>';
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
        await api("/api/page", { method: "POST", body: JSON.stringify({ path: currentPath, title: form.title.value.trim(), main: form.main.value }) });
        var found = pages.find(function (page) { return page.path === currentPath; });
        if (found) found.title = form.title.value.trim();
        paintList();
        say(msg, "Đã lưu trang.", true);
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
    form.main.value = data.main.trim();
    form.querySelector("#edit-path").textContent = file;
    form.querySelector("#edit-open").href = file;
    say(form.querySelector(".msg"), "", true);
  }

  if (token) {
    document.body.classList.add("in");
    boot().catch(function () { document.body.classList.remove("in"); });
  }
})();
