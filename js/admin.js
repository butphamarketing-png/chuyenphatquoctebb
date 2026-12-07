(function () {
  var token = sessionStorage.getItem("bb-admin") || "";
  var pages = [];
  var currentPath = "";

  var login = document.querySelector("#login");
  var app = document.querySelector("#app");
  var logout = document.querySelector("#logout");

  function say(el, text, ok) {
    el.textContent = text || "";
    el.className = "msg" + (text ? (ok ? " ok" : " bad") : "");
  }

  async function api(path, options) {
    var response = await fetch(path, Object.assign({
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token }
    }, options || {}));
    var data = await response.json().catch(function () { return {}; });
    if (response.status === 401 && path !== "/api/login") {
      token = "";
      sessionStorage.removeItem("bb-admin");
      showLogin();
    }
    if (!response.ok) throw new Error(data.error || "Không lưu được.");
    return data;
  }

  function showLogin() {
    login.hidden = false;
    app.hidden = true;
    logout.hidden = true;
  }

  function showApp() {
    login.hidden = true;
    app.hidden = false;
    logout.hidden = false;
    loadHome();
  }

  document.querySelector("#login-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var msg = document.querySelector("#login-msg");
    try {
      var data = await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ password: new FormData(event.target).get("password") })
      });
      token = data.token;
      sessionStorage.setItem("bb-admin", token);
      say(msg, "", true);
      showApp();
    } catch (error) {
      say(msg, error.message, false);
    }
  });

  logout.addEventListener("click", function () {
    token = "";
    sessionStorage.removeItem("bb-admin");
    showLogin();
  });

  document.querySelectorAll(".side button").forEach(function (button) {
    button.addEventListener("click", function () {
      document.querySelectorAll(".side button").forEach(function (item) { item.classList.remove("on"); });
      button.classList.add("on");
      ["home", "info", "pages", "leads"].forEach(function (name) {
        document.querySelector("#tab-" + name).hidden = button.dataset.tab !== name;
      });
      if (button.dataset.tab === "info") loadInfo();
      if (button.dataset.tab === "pages") loadPages();
      if (button.dataset.tab === "leads") loadLeads();
    });
  });

  async function loadHome() {
    var pageData = await api("/api/pages");
    var leadData = await api("/api/leads");
    var info = await api("/api/settings");
    pages = pageData.pages;
    document.querySelector("#count-pages").textContent = String(pages.length);
    document.querySelector("#count-leads").textContent = String(leadData.leads.length);
    document.querySelector("#count-info").textContent = String(info.items.length);
  }

  async function loadInfo() {
    var data = await api("/api/settings");
    var form = document.querySelector("#info-form");
    form.replaceChildren();
    data.items.forEach(function (item) {
      var label = document.createElement("label");
      label.textContent = item.label;
      var input = document.createElement("input");
      input.name = item.id;
      input.value = item.value;
      input.required = true;
      label.appendChild(input);
      form.appendChild(label);
    });
  }

  document.querySelector("#info-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var msg = document.querySelector("#info-msg");
    var form = event.target;
    var items = [...form.querySelectorAll("input")].map(function (input) {
      return { id: input.name, value: input.value.trim() };
    });
    try {
      var data = await api("/api/settings", { method: "POST", body: JSON.stringify({ items: items }) });
      say(msg, "Đã lưu. Có " + data.files + " file đổi chữ.", true);
    } catch (error) {
      say(msg, error.message, false);
    }
  });

  function paintPages() {
    var query = document.querySelector("#page-search").value.trim().toLowerCase();
    var list = document.querySelector("#page-list");
    list.replaceChildren();
    pages.filter(function (page) {
      return !query || page.path.toLowerCase().includes(query) || page.title.toLowerCase().includes(query);
    }).forEach(function (page) {
      var button = document.createElement("button");
      button.type = "button";
      button.innerHTML = "<strong></strong><small></small>";
      button.querySelector("strong").textContent = page.title || page.path;
      button.querySelector("small").textContent = page.path;
      button.addEventListener("click", function () { openPage(page.path); });
      list.appendChild(button);
    });
  }

  async function loadPages() {
    if (!pages.length) {
      var data = await api("/api/pages");
      pages = data.pages;
    }
    paintPages();
  }

  document.querySelector("#page-search").addEventListener("input", paintPages);

  async function openPage(file) {
    var data = await api("/api/page?path=" + encodeURIComponent(file));
    currentPath = file;
    var form = document.querySelector("#page-form");
    form.hidden = false;
    form.title.value = data.title;
    form.main.value = data.main.trim();
    document.querySelector("#page-path").textContent = file;
    document.querySelector("#page-open").href = file;
    say(document.querySelector("#page-msg"), "", true);
  }

  document.querySelector("#page-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var msg = document.querySelector("#page-msg");
    var form = event.target;
    try {
      await api("/api/page", {
        method: "POST",
        body: JSON.stringify({ path: currentPath, title: form.title.value.trim(), main: form.main.value })
      });
      var found = pages.find(function (page) { return page.path === currentPath; });
      if (found) found.title = form.title.value.trim();
      paintPages();
      say(msg, "Đã lưu trang.", true);
    } catch (error) {
      say(msg, error.message, false);
    }
  });

  async function loadLeads() {
    var data = await api("/api/leads");
    var box = document.querySelector("#lead-table");
    box.replaceChildren();
    if (!data.leads.length) {
      box.textContent = "Chưa có yêu cầu.";
      return;
    }
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Lúc gửi</th><th>Họ tên</th><th>Điện thoại</th><th>Email</th><th>Nhu cầu</th><th>Nội dung</th><th></th></tr></thead>";
    var body = document.createElement("tbody");
    data.leads.forEach(function (lead, index) {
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
        loadLeads();
        loadHome();
      });
      action.appendChild(button);
      row.appendChild(action);
      body.appendChild(row);
    });
    table.appendChild(body);
    box.appendChild(table);
  }

  if (token) showApp();
})();
