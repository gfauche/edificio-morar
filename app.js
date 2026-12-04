(function () {
  "use strict";
  var C = window.MORAR_CONFIG || {};
  var RUBROS = ["Comida y repostería", "Salud y bienestar", "Belleza y estética", "Educación y clases",
    "Servicios profesionales (contable y legal)", "Inmobiliaria y finanzas", "Tecnología y reparaciones",
    "Diseño, marketing e impresión", "Ropa y accesorios", "Hogar y limpieza", "Mascotas",
    "Transporte y delivery", "Eventos", "Otro"];
  var SEP = "; ";

  // Parte de arriba (igual en ambas páginas)
  document.querySelectorAll("[data-edificio]").forEach(function (n) { n.textContent = C.edificio || "Edificio Morar"; });
  document.querySelectorAll("[data-direccion]").forEach(function (n) {
    if (C.direccion) n.textContent = C.direccion; else n.hidden = true;
  });

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function digits(s) { return String(s || "").replace(/\D/g, ""); }

  // Acepta solo enlaces http(s) con dominio; agrega https:// si falta.
  function linkSeguro(s) {
    s = String(s || "").trim();
    if (!s) return "";
    if (!/^https?:\/\//i.test(s)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return "";   // javascript:, data:, etc.
      s = "https://" + s.replace(/^\/+/, "");
    }
    try {
      var u = new URL(s);
      if ((u.protocol !== "https:" && u.protocol !== "http:") || u.hostname.indexOf(".") < 1) return "";
      return u.href;
    } catch (e) { return ""; }
  }
  function nombreRed(href) {
    var h = new URL(href).hostname.replace(/^www\./, "");
    var mapa = [["instagram.com", "Instagram"], ["facebook.com", "Facebook"], ["fb.com", "Facebook"],
      ["tiktok.com", "TikTok"], ["youtube.com", "YouTube"], ["youtu.be", "YouTube"], ["linkedin.com", "LinkedIn"],
      ["wa.me", "WhatsApp"], ["whatsapp.com", "WhatsApp"], ["x.com", "X"], ["twitter.com", "X"]];
    for (var i = 0; i < mapa.length; i++) if (h === mapa[i][0] || h.slice(-mapa[i][0].length - 1) === "." + mapa[i][0]) return mapa[i][1];
    return "Web";
  }

  /* ---------- Datos del resumen ---------- */
  function parseCSV(text) {
    var rows = [], row = [], cur = "", q = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cur); cur = ""; }
      else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
      else if (ch !== "\r") cur += ch;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  // Reconoce los títulos de las columnas aunque vengan como en el Google Form ("Nombre del negocio", "Dpto", …).
  function clave(h) {
    h = h.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    if (/negocio/.test(h)) return "negocio";
    if (/vecino|nombre/.test(h)) return "vecino";
    if (/rubro/.test(h)) return "rubro";
    if (/servicio/.test(h)) return "servicios";
    if (/dpto|depart|depa/.test(h)) return "dpto";
    if (/red|link|enlace/.test(h)) return "redes";
    return "";
  }
  function csvToItems(text) {
    var rows = parseCSV(text).filter(function (r) { return r.join("").trim(); });
    if (!rows.length) return [];
    var head = rows[0].map(clave);
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (k, i) { if (k && !o[k]) o[k] = (r[i] || "").trim(); });
      return o;
    });
  }
  function norm(o) {
    var redes = Array.isArray(o.redes) ? o.redes : String(o.redes || "").split(/[\s|,]+/);
    var rubros = (Array.isArray(o.rubro) ? o.rubro : String(o.rubro || "").split(/;/))
      .map(function (r) { return r.trim().slice(0, 60); }).filter(Boolean);
    return {
      negocio: String(o.negocio || "").slice(0, 80),
      vecino: String(o.vecino || "").slice(0, 60),
      rubros: rubros,
      servicios: String(o.servicios || "").slice(0, 220),
      dpto: String(o.dpto || "").slice(0, 20),
      redes: redes.map(linkSeguro).filter(Boolean).slice(0, 5)
    };
  }

  var lista = document.getElementById("lista");
  if (lista) {
    var params = new URLSearchParams(location.search);
    var items = [], rubroSel = params.get("rubro") || "", q = "";
    var lblRubro = document.getElementById("lbl-rubro");
    // El rubro elegido queda en el link (?rubro=…) para compartir solo ese rubro.
    var guardarRubro = function () {
      var p = new URLSearchParams(location.search);
      if (rubroSel) p.set("rubro", rubroSel); else p.delete("rubro");
      var qs = p.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    };
    var chips = document.getElementById("chips"), count = document.getElementById("count"),
        vacio = document.getElementById("vacio"), inp = document.getElementById("q"),
        totales = document.getElementById("totales");

    document.getElementById("imprimir").addEventListener("click", function () { window.print(); });
    document.getElementById("fecha-print").textContent = "Resumen al " + new Date().toLocaleDateString("es-PE");

    var render = function () {
      var term = q.toLowerCase();
      var vis = items.filter(function (it) {
        if (rubroSel && it.rubros.indexOf(rubroSel) < 0) return false;
        return !term || [it.negocio, it.vecino, it.rubros.join(" "), it.servicios, it.dpto].join(" ").toLowerCase().indexOf(term) !== -1;
      });
      lista.textContent = "";
      vis.forEach(function (it) {
        var c = el("article", "card");
        c.appendChild(el("h3", "", it.negocio));
        var quien = [it.vecino && "Vecino: " + it.vecino, it.dpto && "Dpto " + it.dpto].filter(Boolean).join(" · ");
        if (quien) c.appendChild(el("p", "quien", quien));
        var tags = el("div");
        it.rubros.forEach(function (r) { tags.appendChild(el("span", "tag", r)); });
        c.appendChild(tags);
        if (it.servicios) c.appendChild(el("p", "", it.servicios));
        if (it.redes.length) {
          var rd = el("div", "redes");
          it.redes.forEach(function (href) {
            var a = el("a", "", nombreRed(href));
            a.href = href; a.target = "_blank"; a.rel = "noopener nofollow ugc";
            rd.appendChild(a);
          });
          c.appendChild(rd);
        }
        lista.appendChild(c);
      });
      vacio.hidden = items.length > 0;
      count.textContent = items.length && (rubroSel || term) ? "Mostrando " + vis.length + " de " + items.length : "";
    };
    var buildChips = function () {
      var conteo = {};
      items.forEach(function (i) { i.rubros.forEach(function (r) { conteo[r] = (conteo[r] || 0) + 1; }); });
      var rubros = Object.keys(conteo).sort(function (a, b) { return conteo[b] - conteo[a] || a.localeCompare(b, "es"); });
      chips.textContent = "";
      if (rubroSel && !conteo[rubroSel]) rubroSel = "";
      lblRubro.hidden = !rubros.length;
      if (!rubros.length) return;
      ["Todos"].concat(rubros).forEach(function (r) {
        var b = el("button", "chip", r === "Todos" ? "Todos (" + items.length + ")" : r + " (" + conteo[r] + ")");
        b.type = "button";
        b.setAttribute("aria-pressed", String((r === "Todos" && !rubroSel) || r === rubroSel));
        b.addEventListener("click", function () { rubroSel = r === "Todos" ? "" : r; guardarRubro(); buildChips(); render(); });
        chips.appendChild(b);
      });
    };
    var buildTotales = function () {
      if (!items.length) { totales.textContent = ""; return; }
      var rub = {}, dptos = {};
      items.forEach(function (i) { i.rubros.forEach(function (r) { rub[r] = 1; }); if (i.dpto) dptos[i.dpto.toLowerCase()] = 1; });
      var n = items.length, nr = Object.keys(rub).length, nd = Object.keys(dptos).length;
      totales.textContent = "";
      [[n, n === 1 ? " negocio" : " negocios"], [nr, nr === 1 ? " rubro" : " rubros"], [nd, nd === 1 ? " dpto" : " dptos"]]
        .forEach(function (p, idx) {
          if (idx) totales.appendChild(document.createTextNode(" · "));
          totales.appendChild(el("strong", "", String(p[0])));
          totales.appendChild(document.createTextNode(p[1]));
        });
    };
    inp.addEventListener("input", function () { q = inp.value.trim(); render(); });

    var url = C.sheetCsvUrl ? C.sheetCsvUrl : "data/negocios.json";
    fetch(url, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return C.sheetCsvUrl ? r.text().then(csvToItems) : r.json(); })
      .then(function (data) { items = (Array.isArray(data) ? data : []).map(norm).filter(function (i) { return i.negocio; }); })
      .catch(function () { items = []; })
      .then(function () { buildTotales(); buildChips(); guardarRubro(); render(); });
  }

  /* ---------- Formulario ---------- */
  var form = document.getElementById("form");
  if (form) {
    var cont = document.getElementById("rubros"), otroWrap = document.getElementById("otro-wrap");
    RUBROS.forEach(function (r) {
      var lab = el("label", "check"), cb = document.createElement("input");
      cb.type = "checkbox"; cb.name = "rubro"; cb.value = r;
      lab.appendChild(cb); lab.appendChild(el("span", "", r));
      cont.appendChild(lab);
    });
    var otroCb = form.querySelector('input[name=rubro][value="Otro"]');
    otroCb.addEventListener("change", function () { otroWrap.hidden = !otroCb.checked; });

    var gf = C.googleForm || {};
    var tieneGoogle = !!(gf.action && gf.campos && gf.campos.negocio);
    var tieneFormspree = !!C.formspreeUrl;
    var tieneWa = digits(C.whatsappAdmin).length >= 8;
    if (!tieneGoogle && !tieneFormspree && !tieneWa) document.getElementById("aviso-config").hidden = false;

    var out = document.getElementById("resultado"), btn = document.getElementById("enviar");
    var show = function (cls, text) { out.textContent = ""; out.appendChild(el("div", "msg " + cls, text)); };
    var limpiarError = function () { if (out.querySelector(".msg.err")) out.textContent = ""; };
    form.addEventListener("input", limpiarError);
    form.addEventListener("change", limpiarError);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.elements.web.value) return; // trampa antispam
      var f = form.elements;
      var marcados = Array.prototype.filter.call(form.querySelectorAll("input[name=rubro]"), function (c) { return c.checked; })
        .map(function (c) { return c.value === "Otro" ? "Otro: " + f.rubroOtro.value.trim() : c.value; });
      var faltan = ["negocio", "vecino"].filter(function (k) { return !f[k].value.trim(); });
      if (!faltan.length && !marcados.length) { show("err", "Marca al menos un rubro."); cont.querySelector("input").focus(); return; }
      if (otroCb.checked && !f.rubroOtro.value.trim()) { show("err", "Escribe cuál es el otro rubro."); f.rubroOtro.focus(); return; }
      faltan = faltan.concat(["servicios", "dpto"].filter(function (k) { return !f[k].value.trim(); }));
      if (faltan.length) { show("err", "Completa los campos marcados con *."); f[faltan[0]].focus(); return; }
      var redes = [], malas = [];
      ["red1", "red2", "red3"].forEach(function (k) {
        var v = f[k].value.trim(); if (!v) return;
        var s = linkSeguro(v); if (s) redes.push(s); else malas.push(k);
      });
      if (malas.length) { show("err", "Revisa el link: debe ser una dirección web, por ejemplo https://instagram.com/tu-negocio"); f[malas[0]].focus(); return; }
      if (!f.consentimiento.checked) { show("err", "Marca la autorización para poder publicar tu negocio."); f.consentimiento.focus(); return; }

      var d = {
        negocio: f.negocio.value.trim(), vecino: f.vecino.value.trim(), rubro: marcados.join(SEP),
        servicios: f.servicios.value.trim(), dpto: f.dpto.value.trim(), redes: redes.join(" ")
      };
      var ok = function () {
        form.reset(); otroWrap.hidden = true; btn.disabled = false;
        show("ok", "¡Listo, " + d.vecino + "! Recibimos el registro de " + d.negocio + ". Aparecerá en el resumen cuando se revise.");
      };
      var fail = function () { btn.disabled = false; show("err", "No se pudo enviar. Inténtalo de nuevo en un momento."); };
      btn.disabled = true;

      if (tieneGoogle) {
        var body = new URLSearchParams();
        Object.keys(gf.campos).forEach(function (k) { if (gf.campos[k] && d[k] != null) body.append(gf.campos[k], d[k]); });
        fetch(gf.action, { method: "POST", mode: "no-cors", body: body }).then(ok, fail);
      } else if (tieneFormspree) {
        fetch(C.formspreeUrl, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(d) })
          .then(function (r) { return r.ok ? ok() : fail(); }, fail);
      } else if (tieneWa) {
        var t = "Registro de negocio – " + (C.edificio || "Edificio") +
          "\nNegocio: " + d.negocio + "\nVecino: " + d.vecino + "\nRubro: " + d.rubro +
          "\nServicios: " + d.servicios + "\nDpto: " + d.dpto + (d.redes ? "\nRedes: " + d.redes : "");
        var w = window.open("https://wa.me/" + digits(C.whatsappAdmin) + "?text=" + encodeURIComponent(t), "_blank");
        if (w) w.opener = null;
        btn.disabled = false;
        show("ok", w ? "Se abrió WhatsApp con tu registro. Envía el mensaje para terminar." : "Permite las ventanas emergentes para abrir WhatsApp y enviar tu registro.");
      } else {
        btn.disabled = false; show("err", "El formulario aún no tiene destino configurado.");
      }
    });
  }
})();
