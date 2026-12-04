(function () {
  "use strict";
  var C = window.MORAR_CONFIG || {};
  var RUBROS = ["Comida y repostería", "Salud y bienestar", "Belleza y estética", "Educación y clases",
    "Servicios profesionales (contable y legal)", "Inmobiliaria y finanzas", "Tecnología y reparaciones",
    "Diseño, marketing e impresión", "Ropa y accesorios", "Hogar y limpieza", "Mascotas",
    "Transporte y delivery", "Eventos", "Otro"];
  var SEP = "; ";
var SB_H = function () { return { apikey: C.supabaseKey, Authorization: "Bearer " + C.supabaseKey, "Content-Type": "application/json" }; };

  // Parte de arriba (igual en todas las páginas)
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

  function slugify(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "negocio";
  }

  function linkSeguro(s) {
    s = String(s || "").trim();
    if (!s) return "";
    if (!/^https?:\/\//i.test(s)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return "";
      s = "https://" + s.replace(/^\/+/, "");
    }
    try {
      var u = new URL(s);
      if ((u.protocol !== "https:" && u.protocol !== "http:") || u.hostname.indexOf(".") < 1) return "";
      return u.href;
    } catch (e) { return ""; }
  }

  function nombreRed(href) {
    try {
      var h = new URL(href).hostname.replace(/^www\./, "");
      var mapa = [["instagram.com", "Instagram"], ["facebook.com", "Facebook"], ["fb.com", "Facebook"],
        ["tiktok.com", "TikTok"], ["youtube.com", "YouTube"], ["youtu.be", "YouTube"], ["linkedin.com", "LinkedIn"],
        ["wa.me", "WhatsApp"], ["whatsapp.com", "WhatsApp"], ["x.com", "X"], ["twitter.com", "X"]];
      for (var i = 0; i < mapa.length; i++) if (h === mapa[i][0] || h.slice(-mapa[i][0].length - 1) === "." + mapa[i][0]) return mapa[i][1];
    } catch (e) {}
    return "Web";
  }

  function baseUrlSitio() {
    var path = location.pathname.replace(/[^/]*$/, "");
    return location.origin + path;
  }

  function urlPerfil(item) {
    if (!item || !item.id) return baseUrlSitio();
    return baseUrlSitio() + "perfil.html?n=" + encodeURIComponent(item.id);
  }

  function qrInfoPara(item) {
    if (!item) {
      return {
        id: "directorio-morar",
        edificio: C.edificio || "Edificio Morar",
        negocio: "Directorio de Vecinos",
        vecino: "",
        dpto: "",
        rubro: "Todos los negocios del edificio",
        redesResumen: "Escanea para explorar y filtrar por rubro",
        url: baseUrlSitio()
      };
    }
    var redesNames = (item.redes || []).map(nombreRed);
    var redesUnicas = redesNames.filter(function (v, idx) { return redesNames.indexOf(v) === idx; });
    return {
      id: item.id,
      edificio: C.edificio || "Edificio Morar",
      negocio: item.negocio,
      vecino: item.vecino,
      dpto: item.dpto,
      rubro: (item.rubros || []).join(" · "),
      redesResumen: redesUnicas.length ? "Redes: " + redesUnicas.join(" · ") : "Tarjeta digital de vecino",
      url: urlPerfil(item)
    };
  }

  function copiarTexto(texto, msgEl) {
    function ok() { if (msgEl) msgEl.textContent = "¡Enlace copiado al portapapeles!"; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(ok, function () {
        if (msgEl) msgEl.textContent = "Copia el enlace mostrado arriba.";
      });
    } else {
      var ta = document.createElement("textarea");
      ta.value = texto;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); ok(); } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  /* ---------- Datos ---------- */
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
  function clave(h) {
    h = h.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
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
    var negocio = String(o.negocio || "").slice(0, 80);
    var dpto = String(o.dpto || "").slice(0, 20);
    return {
      id: String(o.id || (slugify(negocio) + "-" + slugify(dpto))).slice(0, 72),
      negocio: negocio,
      vecino: String(o.vecino || "").slice(0, 60),
      rubros: rubros,
      servicios: String(o.servicios || "").slice(0, 220),
      dpto: dpto,
      redes: redes.map(linkSeguro).filter(Boolean).slice(0, 5)
    };
  }

  function cargarNegocios() {
  if (C.supabaseUrl) {
    return fetch(C.supabaseUrl + "/rest/v1/morar_negocios?select=id,negocio,vecino,rubro,servicios,dpto,redes&activo=eq.true&edificio=eq.edificio-morar&order=creado_en.asc", { headers: SB_H(), cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (a) { return Array.isArray(a) ? a : []; })
      .catch(function () { return []; });
  }
    if (C.apiUrl) {
      return fetch(C.apiUrl, { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) { return Array.isArray(j && j.negocios) ? j.negocios : []; })
        .catch(function () {
          return fetch("data/negocios.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
        });
    }
    var url = C.sheetCsvUrl ? C.sheetCsvUrl : "data/negocios.json";
    return fetch(url, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return C.sheetCsvUrl ? r.text().then(csvToItems) : r.json(); })
      .catch(function () { return []; });
  }

  /* ---------- Página 1: Resumen dinámico + Modal QR ---------- */
  var lista = document.getElementById("lista");
  if (lista) {
    var params = new URLSearchParams(location.search);
    var items = [], rubroSel = params.get("rubro") || "", q = "";
    var lblRubro = document.getElementById("lbl-rubro");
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

    // Modal QR
    var modal = document.getElementById("modal-qr");
    var qrSelectWrap = document.getElementById("qr-select-wrap");
    var qrSelect = document.getElementById("qr-select");
    var qrCanvas = document.getElementById("qr-canvas");
    var qrLinkTxt = document.getElementById("qr-link-txt");
    var qrBtnDl = document.getElementById("qr-descargar");
    var qrBtnPerfil = document.getElementById("qr-abrir-perfil");
    var qrBtnCopiar = document.getElementById("qr-copiar");
    var qrCopyMsg = document.getElementById("qr-copy-msg");
    var qrActual = null;

    function pintarModalQR(item) {
      qrActual = qrInfoPara(item);
      if (qrCopyMsg) qrCopyMsg.textContent = "";
      if (window.MorarQR && qrCanvas) window.MorarQR.renderCardCanvas(qrCanvas, qrActual);
      if (qrLinkTxt) qrLinkTxt.textContent = qrActual.url;
      if (qrBtnPerfil) {
        qrBtnPerfil.href = qrActual.url;
        qrBtnPerfil.textContent = item ? "Abrir tarjeta Linktree ›" : "Abrir directorio ›";
      }
    }

    function abrirModalQR(itemSeleccionado) {
      if (!modal) return;
      if (qrSelect && qrSelectWrap) {
        qrSelect.textContent = "";
        var optDir = el("option", "", "Directorio completo (" + (C.edificio || "Edificio Morar") + ")");
        optDir.value = "__dir__";
        qrSelect.appendChild(optDir);
        items.forEach(function (it) {
          var o = el("option", "", it.negocio + (it.dpto ? " · Dpto " + it.dpto : ""));
          o.value = it.id;
          qrSelect.appendChild(o);
        });
        qrSelectWrap.hidden = items.length === 0;
        qrSelect.value = itemSeleccionado ? itemSeleccionado.id : (items[0] ? items[0].id : "__dir__");
      }
      var target = itemSeleccionado || (items[0] || null);
      pintarModalQR(target);
      if (typeof modal.showModal === "function") modal.showModal();
      else modal.setAttribute("open", "");
    }

    if (qrSelect) {
      qrSelect.addEventListener("change", function () {
        var val = qrSelect.value;
        var found = items.filter(function (i) { return i.id === val; })[0] || null;
        pintarModalQR(val === "__dir__" ? null : found);
      });
    }
    var btnAbrirQr = document.getElementById("abrir-qr");
    if (btnAbrirQr) btnAbrirQr.addEventListener("click", function () { abrirModalQR(null); });
    var btnCerrarQr = document.getElementById("cerrar-qr");
    if (btnCerrarQr) btnCerrarQr.addEventListener("click", function () { if (modal.close) modal.close(); else modal.removeAttribute("open"); });
    if (qrBtnDl) qrBtnDl.addEventListener("click", function () { if (qrActual && window.MorarQR) window.MorarQR.downloadPng(qrActual); });
    if (qrBtnCopiar) qrBtnCopiar.addEventListener("click", function () { if (qrActual) copiarTexto(qrActual.url, qrCopyMsg); });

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
        var qrRow = el("div", "card-qr-row");
        var aPerfil = el("a", "card-qr-link", "Ver tarjeta / Linktree ›");
        aPerfil.href = "perfil.html?n=" + encodeURIComponent(it.id);
        qrRow.appendChild(aPerfil);
  var aEd = el("a", "card-qr-link", "Editar / retirar");
  aEd.href = "editar.html?id=" + encodeURIComponent(it.id);
  qrRow.appendChild(aEd);
        var bQr = el("button", "card-qr-dl", "QR descargable");
        bQr.type = "button";
        bQr.addEventListener("click", function () { abrirModalQR(it); });
        qrRow.appendChild(bQr);
        c.appendChild(qrRow);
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

    cargarNegocios()
      .then(function (data) { items = (Array.isArray(data) ? data : []).map(norm).filter(function (i) { return i.negocio; }); })
      .then(function () { buildTotales(); buildChips(); guardarRubro(); render(); });
  }

  /* ---------- Página 2: Formulario + Generación inmediata de QR ---------- */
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
    var tieneApi = !!C.apiUrl;
  var tieneSb = !!(C.supabaseUrl && C.supabaseKey);
    var tieneGoogle = !!(gf.action && gf.campos && gf.campos.negocio);
    var tieneFormspree = !!C.formspreeUrl;
    var tieneWa = digits(C.whatsappAdmin).length >= 8;
    if (!tieneSb && !tieneApi && !tieneGoogle && !tieneFormspree && !tieneWa) {
      document.getElementById("aviso-config").hidden = false;
    }

    var out = document.getElementById("resultado"), btn = document.getElementById("enviar");
    var postCard = document.getElementById("post-registro-qr");
    var postCanvas = document.getElementById("post-qr-canvas");
    var postLink = document.getElementById("post-qr-link");
    var postPerfil = document.getElementById("post-qr-perfil");
    var postDl = document.getElementById("post-qr-descargar");
    var postCopiar = document.getElementById("post-qr-copiar");
    var postCopyMsg = document.getElementById("post-qr-copy-msg");
    var ultimoQrInfo = null;

    if (postDl) postDl.addEventListener("click", function () { if (ultimoQrInfo && window.MorarQR) window.MorarQR.downloadPng(ultimoQrInfo); });
    if (postCopiar) postCopiar.addEventListener("click", function () { if (ultimoQrInfo) copiarTexto(ultimoQrInfo.url, postCopyMsg); });

    var show = function (cls, text) { out.textContent = ""; out.appendChild(el("div", "msg " + cls, text)); };
    var limpiarError = function () { if (out.querySelector(".msg.err")) out.textContent = ""; };
    form.addEventListener("input", limpiarError);
    form.addEventListener("change", limpiarError);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.elements.web.value) return;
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
        servicios: f.servicios.value.trim(), dpto: f.dpto.value.trim(), redes: redes,
        consentimiento: true, web: (f.web ? f.web.value.trim() : "")
      };
      var mostrarExitoConQR = function (guardado, codigo) {
        form.reset(); otroWrap.hidden = true; btn.disabled = false;
        show("ok", "¡Listo, " + d.vecino + "! " + d.negocio + " ya quedó publicado en el directorio del Edificio Morar.");
    if (codigo) { var bx = el("div", "msg ok", "Tu código de edición es: " + codigo + " — guárdalo (captura de pantalla o nota). Lo necesitas para modificar o retirar tu ficha y no se vuelve a mostrar."); bx.style.marginTop = "10px"; bx.style.fontWeight = "700"; out.appendChild(bx); }
        if (postCard && guardado) {
          var itemNorm = norm(guardado);
          ultimoQrInfo = qrInfoPara(itemNorm);
          if (window.MorarQR && postCanvas) window.MorarQR.renderCardCanvas(postCanvas, ultimoQrInfo);
          if (postLink) postLink.textContent = ultimoQrInfo.url;
          if (postPerfil) postPerfil.href = ultimoQrInfo.url;
          if (postCopyMsg) postCopyMsg.textContent = "";
          postCard.hidden = false;
          postCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      };
      var fail = function () { btn.disabled = false; show("err", "No se pudo guardar en este momento. Inténtalo de nuevo en unos segundos."); };
      btn.disabled = true;

      if (tieneSb) {
    fetch(C.supabaseUrl + "/rest/v1/rpc/morar_registrar", { method: "POST", headers: SB_H(), body: JSON.stringify({ p_datos: d }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) { if (res.ok && res.j && res.j.ok && res.j.negocio) mostrarExitoConQR(res.j.negocio, res.j.codigo); else fail(); }, fail);
  } else if (tieneApi) {
        fetch(C.apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(d)
        })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (res) {
            if (res.ok && res.j && res.j.ok && res.j.negocio) mostrarExitoConQR(res.j.negocio);
            else fail();
          }, fail);
      } else if (tieneGoogle) {
        var body = new URLSearchParams();
        var dTxt = { negocio: d.negocio, vecino: d.vecino, rubro: d.rubro, servicios: d.servicios, dpto: d.dpto, redes: redes.join(" ") };
        Object.keys(gf.campos).forEach(function (k) { if (gf.campos[k] && dTxt[k] != null) body.append(gf.campos[k], dTxt[k]); });
        fetch(gf.action, { method: "POST", mode: "no-cors", body: body }).then(function () { mostrarExitoConQR(d); }, fail);
      } else if (tieneFormspree) {
        fetch(C.formspreeUrl, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(d) })
          .then(function (r) { return r.ok ? mostrarExitoConQR(d) : fail(); }, fail);
      } else if (tieneWa) {
        var t = "Registro de negocio – " + (C.edificio || "Edificio") +
          "\nNegocio: " + d.negocio + "\nVecino: " + d.vecino + "\nRubro: " + d.rubro +
          "\nServicios: " + d.servicios + "\nDpto: " + d.dpto + (redes.length ? "\nRedes: " + redes.join(" ") : "");
        var w = window.open("https://wa.me/" + digits(C.whatsappAdmin) + "?text=" + encodeURIComponent(t), "_blank");
        if (w) w.opener = null;
        btn.disabled = false;
        show("ok", w ? "Se abrió WhatsApp con tu registro. Envía el mensaje para terminar." : "Permite las ventanas emergentes para abrir WhatsApp.");
      } else {
        btn.disabled = false; show("err", "El formulario aún no tiene destino configurado.");
      }
    });
  }

  /* ---------- Página 3: Tarjeta gratuita tipo Linktree (perfil.html?n=<id>) ---------- */
  var perfilWrap = document.getElementById("perfil-wrap");
  if (perfilWrap) {
    var idBuscado = new URLSearchParams(location.search).get("n") || "";
    function renderNoEncontrado() {
      perfilWrap.textContent = "";
      perfilWrap.appendChild(el("h2", "", "No encontramos esta tarjeta"));
      perfilWrap.appendChild(el("p", "lead", "Puede que el enlace haya cambiado o el vecino haya pedido retirar su negocio."));
      var a = el("a", "btn", "Ver todos los negocios del edificio ›");
      a.href = "index.html";
      perfilWrap.appendChild(a);
    }

    function renderPerfil(raw) {
      var it = norm(raw);
      document.title = it.negocio + " · " + (C.edificio || "Edificio Morar");
      perfilWrap.textContent = "";

      var iniciales = it.negocio.split(/\s+/).slice(0, 2).map(function (w) { return w[0] || ""; }).join("").toUpperCase() || "EM";
      perfilWrap.appendChild(el("div", "perfil-avatar", iniciales));
      perfilWrap.appendChild(el("h2", "", it.negocio));
      var meta = [it.vecino && "Vecino: " + it.vecino, it.dpto && "Dpto " + it.dpto].filter(Boolean).join(" · ");
      if (meta) perfilWrap.appendChild(el("p", "perfil-meta", meta));

      var tags = el("div", "perfil-tags");
      it.rubros.forEach(function (r) { tags.appendChild(el("span", "tag", r)); });
      perfilWrap.appendChild(tags);

      if (it.servicios) perfilWrap.appendChild(el("p", "perfil-serv", it.servicios));

      if (it.redes.length) {
        var lt = el("div", "linktree-list");
        it.redes.forEach(function (href) {
          var a = el("a", "linktree-btn");
          a.href = href; a.target = "_blank"; a.rel = "noopener nofollow ugc";
          a.appendChild(el("span", "", nombreRed(href) + " ›"));
          a.appendChild(el("small", "", href.replace(/^https?:\/\/(www\.)?/, "")));
          lt.appendChild(a);
        });
        perfilWrap.appendChild(lt);
      }

      var qrBox = el("div", "perfil-qr-box");
      var cv = document.createElement("canvas");
      cv.className = "qr-preview";
      cv.setAttribute("aria-label", "Código QR de " + it.negocio);
      var qInfo = qrInfoPara(it);
      if (window.MorarQR) window.MorarQR.renderCardCanvas(cv, qInfo);
      qrBox.appendChild(cv);
      qrBox.appendChild(el("p", "qr-link-txt", qInfo.url));

      var acts = el("div", "qr-modal-actions");
      var bDl = el("button", "btn", "Descargar mi QR (PNG)");
      bDl.type = "button";
      bDl.addEventListener("click", function () { if (window.MorarQR) window.MorarQR.downloadPng(qInfo); });
      acts.appendChild(bDl);

      var copyMsg = el("p", "qr-copy-msg");
      var bCopy = el("button", "btn secondary", "Copiar enlace");
      bCopy.type = "button";
      bCopy.addEventListener("click", function () { copiarTexto(qInfo.url, copyMsg); });
      acts.appendChild(bCopy);

      var bPrint = el("button", "btn secondary", "Imprimir / PDF");
      bPrint.type = "button";
      bPrint.addEventListener("click", function () { window.print(); });
      acts.appendChild(bPrint);

      var aBack = el("a", "btn secondary", "Ver todos los negocios ›");
      aBack.href = "index.html";
      acts.appendChild(aBack);

      qrBox.appendChild(acts);
      qrBox.appendChild(copyMsg);
      perfilWrap.appendChild(qrBox);
    }

    if (!idBuscado) {
      renderNoEncontrado();
    } else if (C.apiUrl && !C.supabaseUrl) {
      fetch(C.apiUrl + "?id=" + encodeURIComponent(idBuscado), { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) { if (j && j.ok && j.negocio) renderPerfil(j.negocio); else renderNoEncontrado(); })
        .catch(function () {
          cargarNegocios().then(function (arr) {
            var found = (arr || []).map(norm).filter(function (x) { return x.id === idBuscado; })[0];
            if (found) renderPerfil(found); else renderNoEncontrado();
          });
        });
    } else {
      cargarNegocios().then(function (arr) {
        var found = (arr || []).map(norm).filter(function (x) { return x.id === idBuscado; })[0];
        if (found) renderPerfil(found); else renderNoEncontrado();
      });
    }
  }
})();
