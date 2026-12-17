window.BBAdmin = (function () {
  function needCloud(root, cloud) {
    if (cloud) return true;
    var note = document.createElement("p");
    note.textContent = "Mục này chỉ lưu khi đăng nhập trên site công khai.";
    root.appendChild(note);
    return false;
  }

  function box(title, text) {
    var card = document.createElement("article");
    card.className = "card";
    var heading = document.createElement("h2");
    heading.textContent = title;
    card.appendChild(heading);
    if (text) {
      var desc = document.createElement("p");
      desc.className = "desc";
      desc.textContent = text;
      card.appendChild(desc);
    }
    var msg = document.createElement("span");
    msg.className = "msg";
    return { card: card, msg: msg };
  }

  function field(label, node) {
    var wrap = document.createElement("label");
    wrap.className = "field";
    wrap.appendChild(document.createTextNode(label));
    wrap.appendChild(node);
    return wrap;
  }

  function input(value) {
    var node = document.createElement("input");
    node.value = value == null ? "" : String(value);
    return node;
  }

  function button(label) {
    var node = document.createElement("button");
    node.type = "button";
    node.className = "btn";
    node.textContent = label;
    return node;
  }

  async function loadSetting(cloud, id) {
    var stored = await cloud.from("site_settings").select("value").eq("id", id).maybeSingle();
    if (stored.error) throw new Error(stored.error.message);
    if (!stored.data || !stored.data.value) return null;
    return JSON.parse(stored.data.value);
  }

  async function saveSetting(cloud, id, label, value) {
    var saved = await cloud.from("site_settings").upsert({ id: id, label: label, value: JSON.stringify(value) });
    if (saved.error) throw new Error(saved.error.message);
  }

  async function readScriptJson(url, marker) {
    var text = await fetch(url).then(function (response) { return response.text(); });
    var start = text.indexOf(marker);
    if (start < 0) throw new Error("Không đọc được " + url);
    var json = text.slice(start + marker.length).trim().replace(/;\s*$/, "");
    return JSON.parse(json);
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = src;
      script.onload = function () { resolve(); };
      script.onerror = function () { reject(new Error("Không tải được " + src)); };
      document.body.appendChild(script);
    });
  }

  function say(el, text, ok) {
    el.textContent = text || "";
    el.className = "msg" + (text ? (ok ? " ok" : " bad") : "");
  }

  async function paintRates(root, cloud) {
    if (!needCloud(root, cloud)) return;
    var data = await loadSetting(cloud, "json:tariff") || await readScriptJson("/js/tariff-data.js", "window.BB_TARIFF=");
    var view = box("Số cước", "Sửa vùng của một nước, hoặc giá của một ô. Khách thấy giá mới khi tải lại trang báo giá.");
    var country = document.createElement("select");
    data.countries.slice().sort(function (a, b) { return a.vi.localeCompare(b.vi, "vi"); }).forEach(function (item) {
      var option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.vi + " · vùng " + item.zone;
      country.appendChild(option);
    });
    var zone = input("1");
    function syncZone() {
      var item = data.countries.find(function (row) { return row.id === country.value; });
      zone.value = item ? String(item.zone) : "";
    }
    country.addEventListener("change", syncZone);
    syncZone();
    var saveZone = button("Lưu vùng");
    saveZone.addEventListener("click", async function () {
      var item = data.countries.find(function (row) { return row.id === country.value; });
      var next = Number(zone.value);
      if (!item || next < 1 || next > 13) { say(view.msg, "Vùng phải từ 1 đến 13.", false); return; }
      item.zone = next;
      try {
        await saveSetting(cloud, "json:tariff", "Bảng cước", data);
        country.options[country.selectedIndex].textContent = item.vi + " · vùng " + item.zone;
        say(view.msg, "Đã lưu vùng trên Supabase.", true);
      } catch (error) { say(view.msg, error.message, false); }
    });
    var kind = document.createElement("select");
    [["parcel", "Hàng kiện"], ["doc", "Chứng từ"], ["over", "Trên 30 kg, giá mỗi kg"]].forEach(function (pair) {
      var option = document.createElement("option");
      option.value = pair[0];
      option.textContent = pair[1];
      kind.appendChild(option);
    });
    var weight = document.createElement("select");
    function fillWeights() {
      var keys = kind.value === "over" ? ["a", "b", "c"] : Object.keys(data[kind.value]).sort(function (a, b) { return Number(a) - Number(b); });
      weight.replaceChildren();
      keys.forEach(function (key) {
        var option = document.createElement("option");
        option.value = key;
        option.textContent = kind.value === "over" ? (key === "a" ? "31–70 kg" : key === "b" ? "71–300 kg" : "Trên 300 kg") : key + " kg";
        weight.appendChild(option);
      });
    }
    kind.addEventListener("change", fillWeights);
    fillWeights();
    var priceZone = input("4");
    var price = input("");
    var savePrice = button("Lưu giá");
    savePrice.addEventListener("click", async function () {
      var index = Number(priceZone.value) - 1;
      var amount = Number(String(price.value).replace(/\./g, "").replace(",", ""));
      if (index < 0 || index > 12 || !Number.isFinite(amount) || amount < 0) { say(view.msg, "Nhập vùng 1–13 và số tiền.", false); return; }
      var table = kind.value === "over" ? data.over[weight.value] : data[kind.value][weight.value];
      if (!table) { say(view.msg, "Không có mốc kg này.", false); return; }
      table[index] = Math.round(amount);
      try {
        await saveSetting(cloud, "json:tariff", "Bảng cước", data);
        say(view.msg, "Đã lưu giá trên Supabase.", true);
      } catch (error) { say(view.msg, error.message, false); }
    });
    view.card.appendChild(field("Nước", country));
    view.card.appendChild(field("Vùng", zone));
    view.card.appendChild(saveZone);
    view.card.appendChild(field("Loại giá", kind));
    view.card.appendChild(field("Mốc kg", weight));
    view.card.appendChild(field("Vùng của ô giá", priceZone));
    view.card.appendChild(field("Số tiền, đồng", price));
    view.card.appendChild(savePrice);
    view.card.appendChild(view.msg);
    root.appendChild(view.card);
  }

  async function paintBanned(root, cloud) {
    if (!needCloud(root, cloud)) return;
    if (!window.BB_BANNED_DEFAULT) await loadScript("/js/banned.js");
    var rows = await loadSetting(cloud, "json:banned") || window.BB_BANNED_DEFAULT.map(function (row) { return Object.assign({}, row); });
    var cols = ["us", "ca", "au", "gb", "kr", "jp"];
    var names = { us: "Mỹ", ca: "Canada", au: "Úc", gb: "Anh", kr: "Hàn", jp: "Nhật" };
    var view = box("Hàng cấm", "ok là nhận nếu khai đúng, call là liên hệ, no là không nhận.");
    var table = document.createElement("div");
    function paint() {
      table.replaceChildren();
      rows.forEach(function (row, index) {
        var line = document.createElement("div");
        line.className = "sub";
        var name = input(row.name);
        name.addEventListener("input", function () { row.name = name.value; });
        line.appendChild(field("Tên hàng", name));
        cols.forEach(function (col) {
          var select = document.createElement("select");
          [["ok", "Nhận nếu khai đúng"], ["call", "Liên hệ"], ["no", "Không nhận"]].forEach(function (pair) {
            var option = document.createElement("option");
            option.value = pair[0];
            option.textContent = names[col] + " · " + pair[1];
            if (row[col] === pair[0]) option.selected = true;
            select.appendChild(option);
          });
          select.addEventListener("change", function () { row[col] = select.value; });
          line.appendChild(field(names[col], select));
        });
        var remove = button("Xóa mặt hàng");
        remove.className = "btn light";
        remove.addEventListener("click", function () { rows.splice(index, 1); paint(); });
        line.appendChild(remove);
        table.appendChild(line);
      });
    }
    paint();
    var add = button("Thêm mặt hàng");
    add.className = "btn light";
    add.addEventListener("click", function () {
      rows.push({ name: "", en: "", keys: "", us: "call", ca: "call", au: "call", gb: "call", kr: "call", jp: "call" });
      paint();
    });
    var save = button("Lưu hàng cấm");
    save.addEventListener("click", async function () {
      try {
        await saveSetting(cloud, "json:banned", "Hàng cấm", rows);
        say(view.msg, "Đã lưu trên Supabase.", true);
      } catch (error) { say(view.msg, error.message, false); }
    });
    view.card.appendChild(table);
    view.card.appendChild(add);
    view.card.appendChild(save);
    view.card.appendChild(view.msg);
    root.appendChild(view.card);
  }

  async function paintHs(root, cloud) {
    if (!needCloud(root, cloud)) return;
    if (!window.BB_HS_DEFAULT) await loadScript("/js/hs.js");
    var stored = await loadSetting(cloud, "json:hs");
    var chapters = (stored && stored.chapters) || window.BB_HS_DEFAULT.chapters.map(function (row) { return row.slice(); });
    var goods = (stored && stored.goods) || window.BB_HS_DEFAULT.goods.map(function (row) { return Object.assign({}, row); });
    var view = box("Mã HS", "Sửa tên chương và các mã hàng mẫu. Trang này không tính thuế.");
    var list = document.createElement("div");
    chapters.forEach(function (chap) {
      var line = document.createElement("div");
      line.className = "row";
      var code = input(chap[0]);
      var name = input(chap[1]);
      code.addEventListener("input", function () { chap[0] = code.value.trim(); });
      name.addEventListener("input", function () { chap[1] = name.value.trim(); });
      line.appendChild(code);
      line.appendChild(name);
      list.appendChild(line);
    });
    var goodsBox = document.createElement("div");
    goods.forEach(function (item) {
      var line = document.createElement("div");
      line.className = "sub";
      [["code", "Mã"], ["name", "Tên hàng"], ["chap", "Chương"], ["keys", "Từ khóa tìm"]].forEach(function (pair) {
        var node = input(item[pair[0]]);
        node.addEventListener("input", function () { item[pair[0]] = node.value.trim(); });
        line.appendChild(field(pair[1], node));
      });
      goodsBox.appendChild(line);
    });
    var save = button("Lưu mã HS");
    save.addEventListener("click", async function () {
      try {
        await saveSetting(cloud, "json:hs", "Mã HS", { chapters: chapters, goods: goods });
        say(view.msg, "Đã lưu trên Supabase.", true);
      } catch (error) { say(view.msg, error.message, false); }
    });
    view.card.appendChild(list);
    view.card.appendChild(goodsBox);
    view.card.appendChild(save);
    view.card.appendChild(view.msg);
    root.appendChild(view.card);
  }

  async function paintPostal(root, cloud) {
    if (!needCloud(root, cloud)) return;
    var rows = await loadSetting(cloud, "json:postal") || await readScriptJson("/js/postal-data.js", "window.BB_POSTAL=");
    var view = box("Mã bưu chính", "Tìm phường hoặc mã, sửa rồi lưu. Danh sách đầy đủ được ghi lên Supabase.");
    var query = input("");
    query.placeholder = "Ví dụ: Ba Đình hoặc 10000";
    var list = document.createElement("div");
    function paint() {
      var text = query.value.trim().toLowerCase();
      list.replaceChildren();
      if (text.length < 2) return;
      rows.filter(function (row) {
        return String(row[0]).toLowerCase().indexOf(text) >= 0 || String(row[1]).toLowerCase().indexOf(text) >= 0 || String(row[2]).indexOf(text) === 0;
      }).slice(0, 30).forEach(function (row) {
        var line = document.createElement("div");
        line.className = "row";
        [0, 1, 2].forEach(function (index) {
          var node = input(row[index]);
          node.addEventListener("input", function () { row[index] = node.value.trim(); });
          line.appendChild(node);
        });
        list.appendChild(line);
      });
    }
    query.addEventListener("input", paint);
    var save = button("Lưu mã bưu chính");
    save.addEventListener("click", async function () {
      try {
        await saveSetting(cloud, "json:postal", "Mã bưu chính", rows);
        say(view.msg, "Đã lưu trên Supabase.", true);
      } catch (error) { say(view.msg, error.message, false); }
    });
    view.card.appendChild(field("Tìm", query));
    view.card.appendChild(list);
    view.card.appendChild(save);
    view.card.appendChild(view.msg);
    root.appendChild(view.card);
  }

  function linksIn(html, selector) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var seen = {};
    return Array.prototype.map.call(doc.querySelectorAll(selector), function (link) {
      var file = String(link.getAttribute("href") || "").split("?")[0].split("/").pop();
      if (!file || seen[file]) return null;
      seen[file] = true;
      var text = Array.prototype.find.call(link.childNodes, function (node) { return node.nodeType === 3 && node.textContent.trim(); });
      return { file: file, label: text ? text.textContent.trim() : link.textContent.trim() };
    }).filter(Boolean);
  }

  async function paintMenu(root, cloud) {
    if (!needCloud(root, cloud)) return;
    var stored = await loadSetting(cloud, "json:menu");
    var html = await fetch("/index.html").then(function (response) { return response.text(); });
    var menu = stored || { nav: linksIn(html, ".nav > a, .nav-item > a"), footer: linksIn(html, "footer.site a") };
    var view = box("Menu", "Đổi tên các mục. Đường dẫn file giữ nguyên.");
    function group(title, items) {
      var block = document.createElement("div");
      var heading = document.createElement("h3");
      heading.textContent = title;
      block.appendChild(heading);
      items.forEach(function (item) {
        var node = input(item.label);
        node.addEventListener("input", function () { item.label = node.value.trim(); });
        block.appendChild(field(item.file, node));
      });
      return block;
    }
    var save = button("Lưu menu");
    save.addEventListener("click", async function () {
      try {
        await saveSetting(cloud, "json:menu", "Menu", menu);
        say(view.msg, "Đã lưu trên Supabase.", true);
      } catch (error) { say(view.msg, error.message, false); }
    });
    view.card.appendChild(group("Đầu trang", menu.nav || []));
    view.card.appendChild(group("Chân trang", menu.footer || []));
    view.card.appendChild(save);
    view.card.appendChild(view.msg);
    root.appendChild(view.card);
  }

  return { paintRates: paintRates, paintBanned: paintBanned, paintHs: paintHs, paintPostal: paintPostal, paintMenu: paintMenu };
})();
