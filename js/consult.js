(function () {
  var form = document.getElementById("consult-form");
  if (!form) return;

  document.addEventListener("submit", function (event) {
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

    var leads = [];
    try { leads = JSON.parse(localStorage.getItem("bb-leads") || "[]"); } catch (e) { leads = []; }
    var lead = { name: name, phone: phone, email: email, need: need, note: note, at: new Date().toISOString() };
    leads.push(lead);
    localStorage.setItem("bb-leads", JSON.stringify(leads));
    fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lead)
    }).catch(function () {});
    var cfg = window.BB_SUPABASE || {};
    if (cfg.url && cfg.key && window.supabase) {
      window.supabase.createClient(cfg.url, cfg.key).from("leads").insert({
        name: name, phone: phone, email: email, need: need, note: note
      });
    }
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
