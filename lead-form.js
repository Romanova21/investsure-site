/* Lead form on the home pages (#contact): sends the request by email to info@investsure.ca through FormSubmit
   (https://formsubmit.co/ajax/<address>) with fetch and a JSON body. All texts live in the page markup, so this
   file is the same for en, ru and uk. Without fetch (or with scripting off) the browser posts the form to
   FormSubmit itself and FormSubmit redirects back to the page's #lead-thanks. ES5 only, no tracking. */
(function () {
  var form = document.getElementById("leadForm");
  if (!form || !window.fetch || !window.JSON) return;

  var byId = function (id) { return document.getElementById(id); };
  var fields = byId("leadFields"), button = byId("leadSubmit"), sending = byId("leadSending"),
      invalid = byId("leadInvalid"), error = byId("leadError"), thanks = byId("lead-thanks"),
      replyTo = byId("leadReplyTo"), pageField = byId("leadPage"), emailField = byId("leadEmail"),
      situation = byId("leadSituation");
  var subjectBase = form.getAttribute("data-subject") || "Website request";
  var endpoint = form.getAttribute("action").replace("https://formsubmit.co/", "https://formsubmit.co/ajax/");
  var busy = false;

  /* the script validates and reports inline; the browser's bubbles stay for the no-script path */
  form.noValidate = true;

  function show(el, on) { if (!el) return; if (on) el.removeAttribute("hidden"); else el.setAttribute("hidden", ""); }
  function markInvalid(el, on) {
    if (on) { el.className += (el.className ? " " : "") + "is-invalid"; el.setAttribute("aria-invalid", "true"); }
    else { el.className = el.className.replace(/(^|\s)is-invalid(?!\S)/g, ""); el.removeAttribute("aria-invalid"); }
  }
  function validate() {
    var first = null, i, el;
    for (i = 0; i < form.elements.length; i++) {
      el = form.elements[i];
      if (!el.name || el.type === "hidden" || el.type === "submit") continue;
      var ok = typeof el.checkValidity !== "function" || el.checkValidity();
      markInvalid(el, !ok);
      if (!ok && !first) first = el;
    }
    return first;
  }
  function collect() {
    var data = {}, i, el;
    for (i = 0; i < form.elements.length; i++) {
      el = form.elements[i];
      if (!el.name || el.disabled) continue;
      if (el.type === "submit" || el.type === "button") continue;
      if (el.type === "checkbox" && !el.checked) continue;
      if (el.name === "_next") continue; /* only for the no-script redirect */
      data[el.name] = el.value;
    }
    return data;
  }
  function prepare() {
    var email = emailField ? emailField.value.replace(/^\s+|\s+$/g, "") : "";
    if (replyTo) { replyTo.disabled = !email; replyTo.value = email; }
    if (pageField) pageField.value = window.location.href;
    var subject = subjectBase;
    if (situation && situation.selectedIndex > 0) subject += " — " + situation.options[situation.selectedIndex].text;
    var subj = form.elements["_subject"]; if (subj) subj.value = subject;
  }
  function setBusy(on) {
    busy = on;
    if (button) { button.disabled = on; if (on) button.setAttribute("aria-busy", "true"); else button.removeAttribute("aria-busy"); }
    show(sending, on);
  }
  function succeed() {
    setBusy(false);
    show(fields, false);
    show(error, false);
    if (thanks) { thanks.className += " is-shown"; try { thanks.focus(); } catch (e) {} }
    form.reset();
  }
  function failWith() {
    setBusy(false);
    show(error, true);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    show(error, false);
    var first = validate();
    if (first) { show(invalid, true); try { first.focus(); } catch (err) {} return; }
    show(invalid, false);
    prepare();
    var data = collect();
    if (data._honey) { succeed(); return; } /* a bot filled the hidden field: pretend and send nothing */
    setBusy(true);
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(data)
    }).then(function (r) {
      return r.json().then(function (j) { return { ok: r.ok, j: j }; }, function () { return { ok: r.ok, j: null }; });
    }).then(function (res) {
      if (res.ok && res.j && (res.j.success === "true" || res.j.success === true)) succeed(); else failWith();
    }, failWith);
  });

  /* a corrected field loses its red border as soon as it is valid */
  function onEdit(e) {
    var el = e.target; if (!el || !el.name || typeof el.checkValidity !== "function") return;
    if (el.checkValidity()) markInvalid(el, false);
    if (invalid && !invalid.hasAttribute("hidden") && form.checkValidity()) show(invalid, false);
  }
  form.addEventListener("input", onEdit);
  form.addEventListener("change", onEdit);
})();
