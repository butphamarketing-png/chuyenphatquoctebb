const menuBtn = document.querySelector(".menu-btn");
const nav = document.querySelector(".nav");
menuBtn?.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
});

(function () {
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "to-top";
  btn.setAttribute("aria-label", "Lên đầu trang");
  btn.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="ring" cx="18" cy="18" r="16"></circle><path d="M18 23V14M13.5 17.5 18 13l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
  document.body.appendChild(btn);
  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? window.scrollY / max : 0;
    btn.style.setProperty("--p", String(p));
    btn.classList.toggle("show", window.scrollY > 400);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  btn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();

document.querySelectorAll(".nav-item > a").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (window.matchMedia("(max-width: 1040px)").matches) {
      event.preventDefault();
      link.parentElement.classList.toggle("open");
    }
  });
});

(function () {
  var path = location.pathname.replace(/\\/g, "/");
  var lang = "vi";
  if (/\/en(\/|$)/.test(path)) lang = "en";
  else if (/\/ko(\/|$)/.test(path)) lang = "ko";
  else if (/\/ja(\/|$)/.test(path)) lang = "ja";
  else if (/\/zh-tw(\/|$)/.test(path)) lang = "zh-tw";
  var inArticles = /\/bai-viet\//.test(path);
  var viNested = lang === "vi" && path.split("/").filter(Boolean).length > 1;
  var root = lang === "vi" ? (viNested ? "../" : "") : "../";
  var actions = document.querySelector(".header-actions");
  if (actions && !actions.querySelector(".lang-select")) {
    var sel = document.createElement("select");
    sel.className = "lang-select";
    sel.setAttribute("aria-label", { vi: "Ngôn ngữ", en: "Language", ko: "언어", ja: "言語", "zh-tw": "語言" }[lang]);
    var file = path.split("/").filter(Boolean).pop() || "index.html";
    if (file === "en" || file === "ko" || file === "ja" || file === "zh-tw") file = "index.html";
    if (file && !/\.html$/i.test(file)) file += ".html";
    var viToEn = {
      "index.html": "index.html",
      "gioi-thieu.html": "about.html",
      "dich-vu.html": "services.html",
      "quoc-te.html": "services.html",
      "quoc-gia.html": "countries.html",
      "bai-viet.html": "articles.html",
      "bao-gia.html": "quote.html",
      "tra-cuu.html": "tracking.html",
      "cong-cu.html": "tools.html",
      "lien-he.html": "contact.html",
      "hang-cam.html": "restricted.html",
      "hs-code.html": "hs.html",
      "ma-buu-chinh.html": "postal.html",
      "dieu-khoan.html": "terms.html",
      "bao-mat.html": "privacy.html",
      "boi-thuong.html": "claims.html",
      "khieu-nai.html": "complaints.html",
      "hang-dhl.html": "dhl.html",
      "hang-fedex.html": "fedex.html",
      "hang-ups.html": "ups.html",
      "phan-hoi.html": "reviews.html",
      "gui-hang-di-anh.html": "uk.html",
      "gui-hang-di-ba-lan.html": "poland.html",
      "gui-hang-di-bi.html": "belgium.html",
      "gui-hang-di-campuchia.html": "cambodia.html",
      "gui-hang-di-canada.html": "canada.html",
      "gui-hang-di-dai-loan.html": "taiwan.html",
      "gui-hang-di-dan-mach.html": "denmark.html",
      "gui-hang-di-duc.html": "germany.html",
      "gui-hang-di-ha-lan.html": "netherlands.html",
      "gui-hang-di-han-quoc.html": "korea.html",
      "gui-hang-di-hong-kong.html": "hong-kong.html",
      "gui-hang-di-lao.html": "laos.html",
      "gui-hang-di-malaysia.html": "malaysia.html",
      "gui-hang-di-my.html": "us.html",
      "gui-hang-di-na-uy.html": "norway.html",
      "gui-hang-di-new-zealand.html": "new-zealand.html",
      "gui-hang-di-nga.html": "russia.html",
      "gui-hang-di-nhat-ban.html": "japan.html",
      "gui-hang-di-phan-lan.html": "finland.html",
      "gui-hang-di-phap.html": "france.html",
      "gui-hang-di-philippines.html": "philippines.html",
      "gui-hang-di-sec.html": "czechia.html",
      "gui-hang-di-singapore.html": "singapore.html",
      "gui-hang-di-thai-lan.html": "thailand.html",
      "gui-hang-di-thuy-dien.html": "sweden.html",
      "gui-hang-di-thuy-si.html": "switzerland.html",
      "gui-hang-di-trung-quoc.html": "china.html",
      "gui-hang-di-uae.html": "uae.html",
      "gui-hang-di-uc.html": "australia.html",
      "gui-hang-di-ukraine.html": "ukraine.html"
    };
    var articleMap = {
      "gui-hang-di-my.html": "article-us.html",
      "gui-hang-di-anh.html": "article-uk.html",
      "gui-hang-di-ba-lan.html": "article-poland.html",
      "gui-hang-di-bi.html": "article-belgium.html",
      "gui-hang-di-campuchia.html": "article-cambodia.html",
      "gui-hang-di-canada.html": "article-canada.html",
      "gui-hang-di-dai-loan.html": "article-taiwan.html",
      "gui-hang-di-dan-mach.html": "article-denmark.html",
      "gui-hang-di-duc.html": "article-germany.html",
      "gui-hang-di-ha-lan.html": "article-netherlands.html",
      "gui-hang-di-han-quoc.html": "article-korea.html",
      "gui-hang-di-hong-kong.html": "article-hong-kong.html",
      "gui-hang-di-lao.html": "article-laos.html",
      "gui-hang-di-malaysia.html": "article-malaysia.html",
      "gui-hang-di-na-uy.html": "article-norway.html",
      "gui-hang-di-new-zealand.html": "article-new-zealand.html",
      "gui-hang-di-nga.html": "article-russia.html",
      "gui-hang-di-nhat-ban.html": "article-japan.html",
      "gui-hang-di-phan-lan.html": "article-finland.html",
      "gui-hang-di-phap.html": "article-france.html",
      "gui-hang-di-philippines.html": "article-philippines.html",
      "gui-hang-di-sec.html": "article-czechia.html",
      "gui-hang-di-singapore.html": "article-singapore.html",
      "gui-hang-di-thai-lan.html": "article-thailand.html",
      "gui-hang-di-thuy-dien.html": "article-sweden.html",
      "gui-hang-di-thuy-si.html": "article-switzerland.html",
      "gui-hang-di-trung-quoc.html": "article-china.html",
      "gui-hang-di-uae.html": "article-uae.html",
      "gui-hang-di-uc.html": "article-australia.html",
      "gui-hang-di-ukraine.html": "article-ukraine.html",
      "sau-tuyen-pho-bien.html": "article-routes.html",
      "cach-tinh-cuoc.html": "article-rates.html",
      "can-the-tich.html": "article-cbm.html",
      "tra-cuu-van-don.html": "article-tracking.html",
      "gui-pin-laptop.html": "article-batteries.html",
      "giay-to-gui-hang.html": "article-papers.html",
      "gui-hang-co-dong-thue-khong.html": "article-duty.html",
      "dong-goi-hang.html": "article-packing.html",
      "khai-gia-tri-hang.html": "article-value.html",
      "gui-qua-va-hanh-ly-du-hoc.html": "article-gifts.html",
      "gui-hang-duong-bien.html": "article-sea.html",
      "ban-tin-quy-dinh.html": "article-rules.html"
    };
    var enArticle = {};
    Object.keys(articleMap).forEach(function (key) { enArticle[articleMap[key]] = key; });
    var enToVi = {};
    Object.keys(viToEn).forEach(function (key) {
      if (!enToVi[viToEn[key]]) enToVi[viToEn[key]] = key;
    });
    var viHref = root + "index.html";
    var enHref = root + "en/index.html";
    if (lang === "en" && enArticle[file]) {
      viHref = "../bai-viet/" + enArticle[file];
      enHref = file;
    } else if (lang === "en" && /^article-/.test(file) && file !== "articles.html") {
      viHref = "../bai-viet/" + file.replace(/^article-/, "");
      enHref = file;
    } else if (lang === "en") {
      viHref = "../" + (enToVi[file] || "index.html");
      enHref = enToVi[file] ? file : "index.html";
    } else if (lang === "vi" && articleMap[file] && inArticles) {
      viHref = file;
      enHref = "../en/" + articleMap[file];
    } else if (lang === "vi" && inArticles) {
      viHref = file;
      enHref = "../en/article-" + file;
    } else if (lang === "vi") {
      viHref = file;
      enHref = root + "en/" + (viToEn[file] || "index.html");
    }
    [
      ["vi", "VI", viHref],
      ["en", "EN", enHref],
      ["ko", "KO", root + "ko/index.html"],
      ["ja", "JA", root + "ja/index.html"],
      ["zh-tw", "繁", root + "zh-tw/index.html"]
    ].forEach(function (item) {
      var opt = document.createElement("option");
      opt.value = item[2];
      opt.textContent = item[1];
      if (item[0] === lang) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", function () { location.href = sel.value; });
    actions.insertBefore(sel, actions.firstChild);
  }
  var topBtn = document.querySelector(".to-top");
  if (topBtn && lang !== "vi") {
    topBtn.setAttribute("aria-label", { en: "Back to top", ko: "맨 위로", ja: "ページ上部へ", "zh-tw": "回到頂端" }[lang]);
  }
  if (lang !== "vi") return;
  document.querySelectorAll(".foot-links").forEach(function (ul) {
    var about = ul.querySelector('a[href="' + root + 'gioi-thieu.html"]');
    if (!about) return;
    [
      ["hs-code.html", "Mã HS"],
      ["ma-buu-chinh.html", "Mã bưu chính"],
      ["hang-cam.html", "Hàng cấm"]
    ].forEach(function (pair) {
      var href = root + pair[0];
      if (ul.querySelector('a[href="' + href + '"]')) return;
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = href;
      a.textContent = pair[1];
      li.appendChild(a);
      ul.appendChild(li);
    });
  });
})();

(function () {
  var bar = document.querySelector(".callbar");
  if (!bar || bar.dataset.dock) return;
  var phones = Array.from(bar.querySelectorAll('a[href^="tel:"]')).filter(function (node) {
    return node.getAttribute("href").indexOf("0941192193") >= 0;
  });
  var zalo = bar.querySelector('a[href*="zalo.me"]');
  if (!phones.length || !zalo) return;
  var path = location.pathname.replace(/\\/g, "/");
  var mapLabel = "Bản đồ";
  var callLabel = "Gọi";
  if (/\/en\//.test(path)) { mapLabel = "Map"; callLabel = "Call"; }
  else if (/\/ko\//.test(path)) { mapLabel = "지도"; callLabel = "전화"; }
  else if (/\/ja\//.test(path)) { mapLabel = "地図"; callLabel = "電話"; }
  else if (/\/zh-tw\//.test(path)) { mapLabel = "地圖"; callLabel = "致電"; }
  var phoneSvg = '<span class="mark phone"><svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .57 3.6 1 1 0 0 1-.25 1L6.6 10.8z"/></svg></span>';
  var zaloSvg = '<span class="mark zalo"><svg width="22" height="22" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="18" fill="#0068FF"/><text x="18" y="22" text-anchor="middle" fill="#fff" font-size="9" font-family="Arial,sans-serif" font-weight="700">Zalo</text></svg></span>';
  var mapSvg = '<span class="mark map"><svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg></span>';
  function link(href, label, icon, external) {
    var node = document.createElement("a");
    node.href = href;
    node.innerHTML = icon + "<span></span>";
    node.lastElementChild.textContent = label;
    if (external) {
      node.target = "_blank";
      node.rel = "noopener";
    }
    return node;
  }
  bar.dataset.dock = "1";
  bar.classList.add("dock");
  var nodes = [
    link(zalo.href, "Zalo", zaloSvg, true),
    link("tel:0941192193", callLabel, phoneSvg, false),
    link(
    "https://www.google.com/maps/search/?api=1&query=10.869261741638184,106.61080932617188",
    mapLabel,
    mapSvg,
    true
  )];
  bar.replaceChildren.apply(bar, nodes);
})();
