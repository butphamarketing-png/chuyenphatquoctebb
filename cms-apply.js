const fs = require("fs");
const path = require("path");

function esc(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function replaceOnce(html, from, to, label) {
  if (!html.includes(from)) throw new Error("Không tìm thấy khối " + label + " trên trang chủ.");
  return html.replace(from, to);
}

function applyCms(root, cms) {
  const file = path.join(root, "index.html");
  let html = fs.readFileSync(file, "utf8");

  if (cms.hero && cms.hero.slides) {
    const slides = cms.hero.slides;
    const block = `    <section class="banner" aria-label="Ảnh">
      <img class="on" src="${esc(slides[0].src)}" alt="${esc(slides[0].alt)}">
      <img src="${esc(slides[1].src)}" alt="${esc(slides[1].alt)}">
      <img src="${esc(slides[2].src)}" alt="${esc(slides[2].alt)}">`;
    html = html.replace(/<section class="banner" aria-label="Ảnh">[\s\S]*?<button class="slide-btn prev"/, block + "\n      <button class=\"slide-btn prev\"");
  }

  if (cms.perks) {
    cms.perks.forEach((perk, index) => {
      const re = /<div class="perk" data-reveal="item">[\s\S]*?<strong>([\s\S]*?)<\/strong><span>([\s\S]*?)<\/span>/g;
      let i = 0;
      html = html.replace(re, (match, _a, _b) => {
        if (i++ !== index) return match;
        return match.replace(`<strong>${_a}</strong><span>${_b}</span>`, `<strong>${esc(perk.title)}</strong><span>${esc(perk.text)}</span>`);
      });
    });
  }

  if (cms.carriers) {
    html = html.replace(
      /<p class="kicker" data-reveal="up">[\s\S]*?<\/p>\s*<h2 class="center" data-reveal="up">[\s\S]*?<\/h2>\s*<p class="sub center" data-reveal="up">[\s\S]*?<\/p>/,
      `<p class="kicker" data-reveal="up">${esc(cms.carriers.kicker)}</p>
        <h2 class="center" data-reveal="up">${esc(cms.carriers.title)}</h2>
        <p class="sub center" data-reveal="up">${esc(cms.carriers.note)}</p>`
    );
    cms.carriers.items.forEach((item) => {
      const re = new RegExp(`<article class="carrier">\\s*<p class="carrier-name">[\\s\\S]*?<a class="btn-line ${item.kind}" href="[^"]*">[^<]*</a>`);
      html = html.replace(re, `<article class="carrier">
            <p class="carrier-name">${esc(item.name)}</p>
            <div class="body">
              <h3>Thời gian giao</h3>
              <table class="times"><tr><td>${esc(item.line1)}</td><td>${esc(item.time1)}</td></tr><tr><td>${esc(item.line2)}</td><td>${esc(item.time2)}</td></tr></table>
              <h3>Phù hợp với</h3>
              <p>${esc(item.fit)}</p>
              <a class="btn-line ${item.kind}" href="${esc(item.href)}">${esc(item.btn)}</a>`);
    });
  }

  if (cms.lanes) {
    html = html.replace(
      /<h2 class="routes-title">[\s\S]*?<\/h2>\s*<p class="sub">[\s\S]*?<\/p>/,
      `<h2 class="routes-title">${esc(cms.lanes.title)}</h2>
            <p class="sub">${esc(cms.lanes.lead)}</p>`
    );
    html = html.replace(
      /<a class="btn routes-all" data-reveal="up" href="bao-gia.html">[\s\S]*?<\/a>/,
      `<a class="btn routes-all" data-reveal="up" href="bao-gia.html">${esc(cms.lanes.cta)}</a>`
    );
  }

  if (cms.about) {
    html = html.replace(
      /<h2 class="routes-title">Về chúng tôi<\/h2>\s*<p>[\s\S]*?<\/p>/,
      `<h2 class="routes-title">${esc(cms.about.title)}</h2>
          <p>${esc(cms.about.body)}</p>`
    );
    html = html.replace(
      /<img src="assets\/slides\/2\.jpg" alt="Kho hàng B&amp;B" data-reveal="left">/,
      `<img src="${esc(cms.about.image)}" alt="Kho hàng B&amp;B" data-reveal="left">`
    );
  }

  if (cms.flow) {
    html = html.replace(
      /<h2 id="flow-title" class="flow-title" data-reveal="up">[\s\S]*?<\/h2>\s*<p class="flow-lead" data-reveal="up">[\s\S]*?<\/p>/,
      `<h2 id="flow-title" class="flow-title" data-reveal="up">${esc(cms.flow.title)}</h2>
        <p class="flow-lead" data-reveal="up">${esc(cms.flow.lead)}</p>`
    );
    cms.flow.steps.forEach((step, index) => {
      html = html.replace(
        new RegExp(`<b>Bước ${index + 1}</b><strong>[\\s\\S]*?</strong><p>[\\s\\S]*?</p>`),
        `<b>Bước ${index + 1}</b><strong>${esc(step.title)}</strong><p>${esc(step.text)}</p>`
      );
    });
  }

  if (cms.why) {
    html = html.replace(
      /<h2 id="why-title" class="why-title" data-reveal="up">[\s\S]*?<\/h2>\s*<p class="why-lead" data-reveal="up">[\s\S]*?<\/p>/,
      `<h2 id="why-title" class="why-title" data-reveal="up">${esc(cms.why.title)}</h2>
        <p class="why-lead" data-reveal="up">${esc(cms.why.lead)}</p>`
    );
    const whyBlock = html.match(/<div class="why-grid">[\s\S]*?<\/div>\s*<\/div>\s*<\/section>/);
    if (whyBlock) {
      let i = 0;
      const next = whyBlock[0].replace(/<strong>[\s\S]*?<\/strong>\s*<p>[\s\S]*?<\/p>/g, () => {
        const item = cms.why.items[i++] || { title: "", text: "" };
        return `<strong>${esc(item.title)}</strong>
            <p>${esc(item.text)}</p>`;
      });
      html = html.replace(whyBlock[0], next);
    }
  }

  if (cms.reviews) {
    html = html.replace(
      /<h2 id="reviews-title" class="reviews-title">[\s\S]*?<\/h2>\s*<p class="reviews-lead">[\s\S]*?<\/p>/,
      `<h2 id="reviews-title" class="reviews-title">${esc(cms.reviews.title)}</h2>
        <p class="reviews-lead">${esc(cms.reviews.lead)}</p>`
    );
    const reviewsFile = path.join(root, "js", "reviews.js");
    let js = fs.readFileSync(reviewsFile, "utf8");
    const list = cms.reviews.items.map((item) => `    {\n      text: ${JSON.stringify(item.text)},\n      time: ${JSON.stringify(item.time)}\n    }`).join(",\n");
    js = js.replace(/var slides = \[[\s\S]*?\];/, `var slides = [\n${list}\n  ];`);
    fs.writeFileSync(reviewsFile, js);
  }

  if (cms.consult) {
    html = html.replace(
      /<h2 id="consult-title" class="consult-title">[\s\S]*?<\/h2>\s*<p>[\s\S]*?<\/p>/,
      `<h2 id="consult-title" class="consult-title">${esc(cms.consult.title)}</h2>
          <p>${esc(cms.consult.lead)}</p>`
    );
    html = html.replace(
      /(<form class="consult-card"[\s\S]*?)<h3>[\s\S]*?<\/h3>/,
      `$1<h3>${esc(cms.consult.formTitle)}</h3>`
    );
  }

  if (cms.footer) {
    html = html.replace(
      /<p>B&amp;B Express nhận gửi hàng quốc tế[\s\S]*?<\/p>/,
      `<p>${esc(cms.footer.brand)}</p>`
    );
  }

  fs.writeFileSync(file, html);
}

module.exports = { applyCms };
