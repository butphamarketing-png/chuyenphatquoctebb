(function () {
  var form = document.getElementById("consult-form");
  if (!form) return;

  document.addEventListener("submit", async function (event) {
    var form = event.target;
    if (!form || form.id !== "consult-form") return;
    event.preventDefault();
    var msg = form.querySelector(".consult-msg");
    var data = new FormData(form);
    var name = String(data.get("name") || "").trim();
    var phone = String(data.get("phone") || "").replace(/[^\d+]/g, "");
    var email = String(data.get("email") || "").trim();
    var need = String(data.get("need") || "").trim();
    var note = String(data.get("note") || "").trim();
    var digits = phone.replace(/\D/g, "");

    var nameInput = form.querySelector("[name=name]");
    var phoneInput = form.querySelector("[name=phone]");
    var emailInput = form.querySelector("[name=email]");
    var needInput = form.querySelector("[name=need]");
    var emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    function mark(input, error) {
      input.classList.toggle("bad", Boolean(error));
      input.setAttribute("aria-invalid", error ? "true" : "false");
      var label = input.closest("label");
      var note = label.querySelector(".field-err");
      if (!note) {
        note = document.createElement("span");
        note.className = "field-err";
        label.appendChild(note);
      }
      note.textContent = error || "";
    }

    mark(nameInput, name ? "" : "Điền họ và tên.");
    mark(phoneInput, digits.length >= 9 ? "" : "Số điện thoại chưa đủ.");
    mark(emailInput, emailOk ? "" : "Email chưa đúng định dạng.");
    mark(needInput, need ? "" : "Chọn nhu cầu dịch vụ.");

    if (!name || digits.length < 9 || !need || !emailOk) {
      msg.textContent = "";
      msg.className = "consult-msg";
      return;
    }

    var lead = {
      name: name,
      phone: phone,
      email: email,
      need: need,
      note: note,
      track: digits.slice(0, 40),
      source: "homepage",
      at: new Date().toISOString()
    };
    var button = form.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    msg.textContent = "Đang gửi yêu cầu...";
    msg.className = "consult-msg";

    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    var apiSaved = false;
    try {
      var apiRes = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead)
      });
      apiSaved = apiRes.ok;
    } catch (error) {}

    var cloudSaved = false;
    var cfg = window.BB_SUPABASE || {};
    if ((!apiSaved || local) && cfg.url && cfg.key && window.supabase) {
      try {
        var inserted = await window.supabase.createClient(cfg.url, cfg.key, {
          auth: { persistSession: false, autoRefreshToken: false }
        }).from("leads").insert({
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          need: lead.need,
          note: lead.note,
          track: lead.track,
          source: lead.source
        });
        cloudSaved = !inserted.error;
      } catch (error) {}
    }
    var saved = cloudSaved || (apiSaved && !local);

    if (button) button.disabled = false;
    if (!saved) {
      msg.textContent = "Chưa gửi được yêu cầu. Gọi 0941 192 193 hoặc nhắn Zalo giúp mình.";
      msg.className = "consult-msg";
      return;
    }

    var leads = [];
    try { leads = JSON.parse(localStorage.getItem("bb-leads") || "[]"); } catch (e) { leads = []; }
    leads.push(lead);
    localStorage.setItem("bb-leads", JSON.stringify(leads));
    form.reset();
    form.querySelectorAll(".bad").forEach(function (input) { input.classList.remove("bad"); });
    form.querySelectorAll(".field-err").forEach(function (note) { note.textContent = ""; });
    msg.textContent = "Đã nhận yêu cầu. B&B sẽ gọi lại số " + phone + ".";
    msg.className = "consult-msg ok";
  });

  document.addEventListener("input", function (event) {
    if (!event.target.closest || !event.target.closest("#consult-form")) return;
    var input = event.target;
    if (!input.classList || !input.classList.contains("bad")) return;
    input.classList.remove("bad");
    input.removeAttribute("aria-invalid");
    var note = input.closest("label").querySelector(".field-err");
    if (note) note.textContent = "";
  });
})();
