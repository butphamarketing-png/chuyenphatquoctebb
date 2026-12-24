(function () {
  if (/adminbp|quan-tri/i.test(location.pathname)) return;
  function storeId(key, store) {
    try {
      var value = store.getItem(key);
      if (value) return value;
      value = Math.random().toString(36).slice(2) + Date.now().toString(36);
      store.setItem(key, value);
      return value;
    } catch (error) {
      return "";
    }
  }
  var path = location.pathname.replace(/^\/+/, "") || "index.html";
  if (!/\.html$/i.test(path) && path.indexOf(".") < 0) path = path.replace(/\/$/, "") || "index.html";
  var payload = {
    path: path.slice(0, 300),
    referrer: String(document.referrer || "").slice(0, 500),
    visitor_id: storeId("bb-vid", localStorage),
    session_id: storeId("bb-sid", sessionStorage),
    ua: String(navigator.userAgent || "").slice(0, 300)
  };
  function saveDirect() {
    var cfg = window.BB_SUPABASE || {};
    if (!cfg.url || !cfg.key || !window.supabase) return;
    window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false }
    }).from("page_views").insert({
      path: payload.path,
      referrer: payload.referrer,
      visitor_id: payload.visitor_id,
      session_id: payload.session_id,
      ua: payload.ua
    });
  }
  fetch("/api/visit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true
  }).then(function (response) {
    if (!response.ok) saveDirect();
  }).catch(saveDirect);
})();

(function () {
  function freshFetch(input, init) {
    var next = Object.assign({}, init || {}, { cache: "no-store" });
    return fetch(input, next);
  }
  function freshClient() {
    var cfg = window.BB_SUPABASE || {};
    if (!cfg.url || !cfg.key || !window.supabase) return null;
    return window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: freshFetch }
    });
  }
  window.BB_loadJson = async function (id) {
    try {
      var client = freshClient();
      if (!client) return null;
      var stored = await Promise.race([
        client.from("site_settings").select("value").eq("id", id).maybeSingle(),
        new Promise(function (_, reject) {
          window.setTimeout(function () { reject(new Error("timeout")); }, 1800);
        })
      ]);
      if (!stored.data || !stored.data.value) return null;
      return JSON.parse(stored.data.value);
    } catch (error) {
      return null;
    }
  };
  var client = freshClient();
  if (!client) return;
  var builtin = {
    "phone-text": "0941 192 193",
    "phone-link": "0941192193",
    "phone2-text": "0768 9797 66",
    "phone2-link": "0768979766",
    "office-short": "38 Cộng Hòa, P. Tân Sơn Nhất, TP.HCM",
    "office-full": "38 Cộng Hòa, Phường Tân Sơn Nhất, Thành phố Hồ Chí Minh",
    "warehouse-short": "38/6 đường Thiên Quang, xã Bà Điểm, TP.HCM",
    "warehouse-full": "38/6 đường Thiên Quang, xã Bà Điểm, Thành phố Hồ Chí Minh",
    "hanoi-short": "23 Kho Lăng, Sóc Sơn",
    "hanoi-full": "Số 23 đường Kho Lăng, Sóc Sơn, Hà Nội"
  };

  function pagePath() {
    var path = location.pathname.replace(/^\/+/, "");
    if (!path || path.endsWith("/")) return (path + "index.html").replace(/^\/+/, "");
    if (!/\.html$/i.test(path)) return path + ".html";
    return path;
  }

  function replaceAll(from, to) {
    if (!from || from === to) return;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      if (!node.parentElement || node.parentElement.closest("script,style")) return;
      if (node.nodeValue.indexOf(from) >= 0) node.nodeValue = node.nodeValue.split(from).join(to);
    });
    document.body.querySelectorAll("[href],[title]").forEach(function (el) {
      ["href", "title"].forEach(function (attr) {
        var value = el.getAttribute(attr);
        if (value && value.indexOf(from) >= 0) el.setAttribute(attr, value.split(from).join(to));
      });
    });
  }

  function text(selector, value) {
    var node = document.querySelector(selector);
    if (node && value != null) node.textContent = value;
  }

  function applyHome(rows) {
    if (pagePath() !== "index.html") return;
    var cms = {};
    rows.forEach(function (row) {
      if (row.id.indexOf("cms:") !== 0) return;
      try { cms[row.id.slice(4)] = JSON.parse(row.value); } catch (error) { /* bỏ mục hỏng */ }
    });
    if (cms.hero && cms.hero.slides) {
      var images = document.querySelectorAll(".banner img");
      cms.hero.slides.forEach(function (slide, index) {
        if (!images[index]) return;
        images[index].src = slide.src;
        images[index].alt = slide.alt;
      });
    }
    if (cms.perks) {
      document.querySelectorAll(".perk").forEach(function (perk, index) {
        var item = cms.perks[index];
        if (!item) return;
        var strong = perk.querySelector("strong");
        var span = perk.querySelector("span");
        if (strong) strong.textContent = item.title;
        if (span) span.textContent = item.text;
      });
    }
    if (cms.carriers) {
      text(".kicker", cms.carriers.kicker);
      text("h2.center", cms.carriers.title);
      text("p.sub.center", cms.carriers.note);
      document.querySelectorAll(".carriers .carrier:not([data-clone])").forEach(function (article, index) {
        var item = cms.carriers.items[index];
        if (!item) return;
        textNode(article, ".carrier-name", item.name);
        var cells = article.querySelectorAll(".times td");
        if (cells[0]) cells[0].textContent = item.line1;
        if (cells[1]) cells[1].textContent = item.time1;
        if (cells[2]) cells[2].textContent = item.line2;
        if (cells[3]) cells[3].textContent = item.time2;
        var fit = article.querySelector(".body > p");
        if (fit) fit.textContent = item.fit;
        var link = article.querySelector("a.btn-line");
        if (link) link.textContent = item.btn;
      });
    }
    if (cms.lanes) {
      text(".routes-sec .routes-title", cms.lanes.title);
      text(".routes-sec .sub", cms.lanes.lead);
      text(".routes-all", cms.lanes.cta);
      if (cms.lanes.photos) {
        document.querySelectorAll(".lane img").forEach(function (img, index) {
          var photo = cms.lanes.photos[index];
          if (!photo) return;
          if (photo.src) img.src = photo.src;
          if (photo.alt) img.alt = photo.alt;
        });
      }
    }
    if (cms.about) {
      text(".about-sec .routes-title", cms.about.title);
      var aboutCopy = document.querySelector(".about-sec p");
      if (aboutCopy) aboutCopy.textContent = cms.about.body;
      var aboutImg = document.querySelector(".about-sec img");
      if (aboutImg) aboutImg.src = cms.about.image;
    }
    if (cms.flow) {
      text("#flow-title", cms.flow.title);
      text(".flow-lead", cms.flow.lead);
      document.querySelectorAll(".flow-steps li").forEach(function (step, index) {
        var item = cms.flow.steps[index];
        if (!item) return;
        var strong = step.querySelector("strong");
        var copy = step.querySelector("p");
        if (strong) strong.textContent = item.title;
        if (copy) copy.textContent = item.text;
      });
    }
    if (cms.why) {
      text("#why-title", cms.why.title);
      text(".why-lead", cms.why.lead);
      document.querySelectorAll(".why-grid article").forEach(function (article, index) {
        var item = cms.why.items[index];
        if (!item) return;
        var strong = article.querySelector("strong");
        var copy = article.querySelector("p");
        if (strong) strong.textContent = item.title;
        if (copy) copy.textContent = item.text;
      });
    }
    if (cms.reviews) {
      text("#reviews-title", cms.reviews.title);
      text(".reviews-lead", cms.reviews.lead);
      window.BB_REVIEWS = cms.reviews.items;
      if (window.BB_SET_REVIEWS) window.BB_SET_REVIEWS(cms.reviews.items);
    }
    if (cms.consult) {
      text("#consult-title", cms.consult.title);
      var consultCopy = document.querySelector(".consult-grid p");
      if (consultCopy) consultCopy.textContent = cms.consult.lead;
      var formTitle = document.querySelector("#consult-form h3");
      if (formTitle) formTitle.textContent = cms.consult.formTitle;
    }
  }

  function applyFooter(rows) {
    if ((document.documentElement.lang || "vi") !== "vi") return;
    var row = rows.find(function (item) { return item.id === "cms:footer"; });
    if (!row) return;
    try {
      var footer = JSON.parse(row.value);
      if (footer && footer.brand) text(".foot-brand p", footer.brand);
    } catch (error) { /* giữ chân trang trong file */ }
  }

  function refreshCarrierClones() {
    var track = document.querySelector(".carriers");
    if (!track || !track.dataset.loop) return;
    var cards = Array.prototype.slice.call(track.children);
    var originals = cards.filter(function (card) { return !card.getAttribute("data-clone"); });
    if (originals.length < 2) return;
    var firstClone = cards[0];
    var lastClone = cards[cards.length - 1];
    if (firstClone && firstClone.getAttribute("data-clone")) firstClone.innerHTML = originals[originals.length - 1].innerHTML;
    if (lastClone && lastClone.getAttribute("data-clone")) lastClone.innerHTML = originals[0].innerHTML;
  }

  function textNode(root, selector, value) {
    var node = root.querySelector(selector);
    if (node && value != null) node.textContent = value;
  }

  var path = pagePath();
  function applyArticles(index) {
    var added = (index && index.added) || [];
    var deleted = (index && index.deleted) || [];
    var list = document.querySelector(".post-list");
    if (list && (path === "bai-viet.html" || path === "en/articles.html")) {
      deleted.forEach(function (item) {
        var href = path === "en/articles.html" ? String(item).replace(/^en\//, "") : item;
        list.querySelectorAll("a.post-card").forEach(function (card) {
          if (card.getAttribute("href") === href || card.getAttribute("href") === item) card.remove();
        });
      });
      added.forEach(function (item) {
        var href = path === "en/articles.html" ? String(item.en || "").replace(/^en\//, "") : item.vi;
        var title = path === "en/articles.html" ? (item.enTitle || item.title) : item.title;
        var lead = path === "en/articles.html" ? (item.enLead || item.lead) : item.lead;
        if (!href || list.querySelector('a.post-card[href="' + href + '"]')) return;
        var card = document.createElement("a");
        card.className = "post-card";
        card.href = href;
        card.innerHTML = "<strong></strong><span></span>";
        card.querySelector("strong").textContent = title || href;
        card.querySelector("span").textContent = lead || "";
        list.appendChild(card);
      });
    }
    if (deleted.indexOf(path) >= 0) {
      var main = document.querySelector("main");
      if (main) {
        var vi = path.indexOf("en/") !== 0;
        main.innerHTML = vi
          ? '<section class="page-head"><div class="wrap"><h1>Bài viết đã được gỡ</h1><p class="lead">Bài này không còn trên website.</p></div></section><section class="section"><div class="wrap prose"><p><a href="../bai-viet.html">Về danh sách bài viết</a></p></div></section>'
          : '<section class="page-head"><div class="wrap"><h1>This article was removed</h1><p class="lead">This page is no longer on the website.</p></div></section><section class="section"><div class="wrap prose"><p><a href="articles.html">All articles</a></p></div></section>';
      }
    }
  }
  function fileOf(href) {
    var clean = String(href || "").split("?")[0].split("#")[0];
    var name = clean.split("/").pop();
    return name || "index.html";
  }

  function relabel(scope, items, selector) {
    if (!scope || !items) return;
    var used = {};
    scope.querySelectorAll(selector || "a[href]").forEach(function (link) {
      var file = fileOf(link.getAttribute("href"));
      if (used[file]) return;
      var hit = items.find(function (item) { return item.file === file; });
      if (!hit || !hit.label) return;
      used[file] = true;
      var text = Array.prototype.find.call(link.childNodes, function (node) {
        return node.nodeType === 3 && node.textContent.trim();
      });
      if (text) text.textContent = hit.label + (link.querySelector("svg") ? " " : "");
      else link.textContent = hit.label;
    });
  }

  function applyLive() {
    return client.from("pages").select("title,main_html").eq("path", path).maybeSingle().then(function (result) {
      if (result.error) throw result.error;
      var row = result.data;
      var main = document.querySelector("main");
      if (row && main && row.main_html) {
        main.innerHTML = row.main_html;
        if (row.title) document.title = row.title.replace(/<[^>]+>/g, "");
        var robots = document.querySelector('meta[name="robots"]');
        if (robots && /noindex/i.test(robots.getAttribute("content") || "")) robots.remove();
        var canon = document.querySelector('link[rel="canonical"]');
        if (canon) canon.setAttribute("href", "https://chuyenphatbbexpress.com/" + path);
        var ogUrl = document.querySelector('meta[property="og:url"]');
        if (ogUrl) ogUrl.setAttribute("content", "https://chuyenphatbbexpress.com/" + path);
        var ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle && row.title) ogTitle.setAttribute("content", row.title.replace(/<[^>]+>/g, ""));
      } else if (main && (/^bai-viet\/.+/.test(path) || /^en\/article-/.test(path)) && document.querySelector('meta[name="robots"][content="noindex,nofollow"]')) {
        var viMissing = path.indexOf("en/") !== 0;
        main.innerHTML = viMissing
          ? '<section class="page-head"><div class="wrap"><h1>Không thấy bài viết</h1><p class="lead">Đường dẫn này chưa có bài.</p></div></section><section class="section"><div class="wrap prose"><p><a href="../bai-viet.html">Về danh sách bài viết</a></p></div></section>'
          : '<section class="page-head"><div class="wrap"><h1>Article not found</h1><p class="lead">This address has no article.</p></div></section><section class="section"><div class="wrap prose"><p><a href="articles.html">All articles</a></p></div></section>';
      }
      return client.from("site_settings").select("id,value");
    }).then(function (result) {
      if (result.error) throw result.error;
      var rows = (result && result.data) || [];
      rows.slice().sort(function (a, b) {
        return (builtin[b.id] || "").length - (builtin[a.id] || "").length;
      }).forEach(function (row) {
        replaceAll(builtin[row.id], row.value);
      });
      var seoRow = rows.find(function (row) { return row.id === "seo:" + path; });
      if (seoRow) {
        try {
          var seo = JSON.parse(seoRow.value);
          if (seo.description) {
            var meta = document.querySelector('meta[name="description"]');
            if (meta) meta.setAttribute("content", seo.description);
            var og = document.querySelector('meta[property="og:description"]');
            if (og) og.setAttribute("content", seo.description);
          }
          if (seo.canonical) {
            var canon = document.querySelector('link[rel="canonical"]');
            if (canon) canon.setAttribute("href", seo.canonical);
          }
        } catch (error) { /* giữ mô tả trong file */ }
      }
      var menuRow = rows.find(function (row) { return row.id === "json:menu"; });
      if (menuRow) {
        try {
          var menu = JSON.parse(menuRow.value);
          relabel(document.querySelector(".nav"), menu.nav, ":scope > a, .nav-item > a");
          relabel(document.querySelector("footer.site"), menu.footer);
        } catch (error) { /* giữ menu trong file */ }
      }
      applyHome(rows);
      applyFooter(rows);
      refreshCarrierClones();
      var articleRow = rows.find(function (row) { return row.id === "articles:index"; });
      if (articleRow) {
        try { applyArticles(JSON.parse(articleRow.value)); } catch (error) { /* giữ danh sách trong file */ }
      }
      if (location.hash) {
        var target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) target.scrollIntoView();
      }
      document.dispatchEvent(new Event("bb:live"));
    });
  }

  function pull(attempt) {
    applyLive().catch(function () {
      if (attempt >= 3) return;
      window.setTimeout(function () { pull(attempt + 1); }, 700 * attempt);
    });
  }

  var lastPull = 0;
  function pullFresh() {
    lastPull = Date.now();
    pull(1);
  }
  pullFresh();
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - lastPull < 20000) return;
    pullFresh();
  });
})();
