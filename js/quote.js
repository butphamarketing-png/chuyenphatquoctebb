(function () {
  const en = document.documentElement.lang === "en";
  const money = new Intl.NumberFormat("vi-VN");
  const params = new URLSearchParams(location.search);
  const asked = params.get("country");
  let data = window.BB_TARIFF || null;
  let countries = [];
  let boundForm = null;

  function fillCountries(form, next) {
    if (!form || !next || !Array.isArray(next.countries)) return;
    data = next;
    const keep = form.country.value;
    countries = data.countries.slice().sort((a, b) => (en ? a.en : a.vi).localeCompare(en ? b.en : b.vi, en ? "en" : "vi"));
    form.country.innerHTML = "";
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = en ? "Choose a country" : "Chọn nước";
    form.country.appendChild(placeholder);
    countries.forEach((item) => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = en ? item.en : item.vi;
      form.country.appendChild(option);
    });
    const wanted = keep || asked;
    if (wanted && countries.some((item) => item.id === wanted || item.code === wanted)) {
      const hit = countries.find((item) => item.id === wanted) || countries.find((item) => item.code === wanted);
      form.country.value = hit.id;
    }
  }

  function billed(kg) {
    return Math.ceil(kg * 2) / 2;
  }

  function rate(kind, kg, zone) {
    const weight = billed(kg);
    const index = zone - 1;
    if (kind === "doc" && weight <= 2) return { weight, vnd: data.doc[String(weight)][index], perKg: false };
    if (weight <= 30) return { weight, vnd: data.parcel[String(weight)][index], perKg: false };
    const band = weight <= 70 ? data.over.a : weight <= 300 ? data.over.b : data.over.c;
    return { weight, vnd: Math.round(weight * band[index]), perKg: band[index] };
  }

  function bind(form, result) {
    if (boundForm === form) return;
    boundForm = form;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const item = countries.find((row) => row.id === form.country.value);
      const kg = Number(String(form.weight.value).replace(",", "."));
      if (!item) {
        result.innerHTML = en ? '<p class="warn">Choose a destination.</p>' : '<p class="warn">Chọn nước nhận.</p>';
        return;
      }
      if (!Number.isFinite(kg) || kg <= 0 || kg > 1000) {
        result.innerHTML = en ? '<p class="warn">Enter a weight from 0.1 to 1,000 kg.</p>' : '<p class="warn">Nhập số kg từ 0,1 đến 1.000.</p>';
        return;
      }
      const kind = form.kind.value;
      const q = rate(kind, kg, item.zone);
      const name = en ? item.en : item.vi;
      const detail = q.perKg
        ? `${q.weight} kg × ${money.format(q.perKg)} ₫/kg`
        : (en ? `Billed weight ${q.weight} kg` : `Cân tính cước ${q.weight} kg`);
      const note = en
        ? "Included: ESS, the weekly fuel surcharge and VAT 8%. Destination duty is separate."
        : "Đã gồm phụ phí ESS, phụ phí nhiên liệu hằng tuần và VAT 8%. Thuế nước nhận tính riêng.";
      result.innerHTML = `
    <p class="tag">${en ? "Export tariff from 1 Dec 2026" : "Bảng cước xuất, hiệu lực 01/12/2026"} · Zone ${item.zone}</p>
    <div class="price">${money.format(q.vnd)} ₫</div>
    <p>${en ? "VAT 8% is included" : "Đã gồm VAT 8%"}</p>
    <p>${name}. ${detail}.</p>
    <p>${note}</p>
    <p><a class="btn" href="tel:0941192193">${en ? "Call 0941 192 193" : "Gọi 0941 192 193"}</a> <a class="btn light" href="tel:0768979766">${en ? "Call 0768 9797 66" : "Gọi 0768 9797 66"}</a></p>
  `;
    });
  }

  async function boot() {
    const form = document.querySelector("#quote-form");
    const result = document.querySelector("#quote-result");
    if (!form || !result) return;
    fillCountries(form, data || window.BB_TARIFF);
    bind(form, result);
    if (!window.BB_loadJson) return;
    const remote = await window.BB_loadJson("json:tariff");
    const liveForm = document.querySelector("#quote-form");
    if (remote && liveForm) fillCountries(liveForm, remote);
  }

  boot();
  document.addEventListener("bb:live", boot);
})();
