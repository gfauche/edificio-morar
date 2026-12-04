/* Generador QR ISO/IEC 18004 puro en navegador (sin dependencias ni APIs externas) + Tarjeta PNG descargable */
(function (root) {
  "use strict";

  // Tablas GF(256) con polinomio primitivo 0x11d
  var EXP = new Uint8Array(512);
  var LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function polyMul(p, q) {
    var out = new Uint8Array(p.length + q.length - 1);
    for (var i = 0; i < p.length; i++) {
      for (var j = 0; j < q.length; j++) {
        out[i + j] ^= gfMul(p[i], q[j]);
      }
    }
    return out;
  }

  function rsGenerator(ecLen) {
    var g = new Uint8Array([1]);
    for (var i = 0; i < ecLen; i++) {
      g = polyMul(g, new Uint8Array([1, EXP[i]]));
    }
    return g;
  }

  function rsEncode(data, ecLen) {
    var gen = rsGenerator(ecLen);
    var res = new Uint8Array(ecLen);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecLen - 1] = 0;
      if (factor !== 0) {
        for (var j = 0; j < ecLen; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return res;
  }

  // Especificación Nivel M (versiones 1..10): [totalCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignmentCoords]
  var SPECS_M = [
    null,
    [26, 10, 1, 16, 0, 0, []],
    [44, 16, 1, 28, 0, 0, [6, 18]],
    [70, 26, 1, 44, 0, 0, [6, 22]],
    [100, 18, 2, 32, 0, 0, [6, 26]],
    [134, 24, 2, 43, 0, 0, [6, 30]],
    [172, 16, 4, 27, 0, 0, [6, 34]],
    [196, 18, 4, 31, 0, 0, [6, 22, 38]],
    [242, 22, 2, 38, 2, 39, [6, 24, 42]],
    [292, 22, 3, 36, 2, 37, [6, 26, 46]],
    [346, 26, 4, 43, 1, 44, [6, 28, 50]]
  ];

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.prototype.slice.call(new TextEncoder().encode(str));
    }
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function encodeQR(text) {
    var bytes = toUtf8Bytes(String(text || ""));
    var ver = 0, spec = null, dataCap = 0;
    for (var v = 1; v < SPECS_M.length; v++) {
      var s = SPECS_M[v];
      var cap = s[2] * s[3] + s[4] * s[5];
      var headerBits = 4 + (v < 10 ? 8 : 16);
      if (headerBits + bytes.length * 8 <= cap * 8) {
        ver = v;
        spec = s;
        dataCap = cap;
        break;
      }
    }
    if (!ver) throw new Error("URL demasiado larga para QR");

    // Bit buffer: Mode 0100 (Byte), length, bytes, terminator, pad bytes
    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    }
    pushBits(4, 4);
    pushBits(bytes.length, ver < 10 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    var totalDataBits = dataCap * 8;
    for (var t = 0; t < 4 && bits.length < totalDataBits; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var padIdx = 0;
    while (bits.length < totalDataBits) {
      pushBits(padIdx++ % 2 === 0 ? 0xec : 0x11, 8);
    }

    var dataCodewords = new Uint8Array(dataCap);
    for (var b = 0; b < dataCap; b++) {
      var val = 0;
      for (var k = 0; k < 8; k++) val = (val << 1) | bits[b * 8 + k];
      dataCodewords[b] = val;
    }

    // Bloques y entrelazado Reed-Solomon
    var ecLen = spec[1], g1B = spec[2], g1D = spec[3], g2B = spec[4], g2D = spec[5];
    var blocks = [], ecs = [], off = 0;
    for (var b1 = 0; b1 < g1B; b1++) {
      var blk1 = dataCodewords.slice(off, off + g1D);
      off += g1D;
      blocks.push(blk1);
      ecs.push(rsEncode(blk1, ecLen));
    }
    for (var b2 = 0; b2 < g2B; b2++) {
      var blk2 = dataCodewords.slice(off, off + g2D);
      off += g2D;
      blocks.push(blk2);
      ecs.push(rsEncode(blk2, ecLen));
    }

    var interleaved = [];
    var maxDataLen = Math.max(g1D, g2D);
    for (var c = 0; c < maxDataLen; c++) {
      for (var bi = 0; bi < blocks.length; bi++) {
        if (c < blocks[bi].length) interleaved.push(blocks[bi][c]);
      }
    }
    for (var e = 0; e < ecLen; e++) {
      for (var bj = 0; bj < ecs.length; bj++) interleaved.push(ecs[bj][e]);
    }

    // Matriz size x size
    var size = ver * 4 + 17;
    var mat = [];
    var isFunc = [];
    for (var r = 0; r < size; r++) {
      mat.push(new Uint8Array(size));
      isFunc.push(new Uint8Array(size));
    }

    function setFunc(row, col, dark) {
      if (row < 0 || col < 0 || row >= size || col >= size) return;
      mat[row][col] = dark ? 1 : 0;
      isFunc[row][col] = 1;
    }

    function drawFinder(r0, c0) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var rr = r0 + dr, cc = c0 + dc;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
          var inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          var dark = inBox && (
            dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
          );
          setFunc(rr, cc, dark);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (var i2 = 8; i2 < size - 8; i2++) {
      setFunc(6, i2, i2 % 2 === 0);
      setFunc(i2, 6, i2 % 2 === 0);
    }

    // Alignment patterns
    var coords = spec[6];
    for (var ai = 0; ai < coords.length; ai++) {
      for (var aj = 0; aj < coords.length; aj++) {
        var ar = coords[ai], ac = coords[aj];
        if (isFunc[ar][ac]) continue;
        for (var dr2 = -2; dr2 <= 2; dr2++) {
          for (var dc2 = -2; dc2 <= 2; dc2++) {
            var d = Math.max(Math.abs(dr2), Math.abs(dc2));
            setFunc(ar + dr2, ac + dc2, d !== 1);
          }
        }
      }
    }

    // Reservar áreas de formato y versión
    for (var f = 0; f < 9; f++) {
      if (f !== 6) {
        setFunc(8, f, false);
        setFunc(f, 8, false);
      }
    }
    for (var f2 = 0; f2 < 8; f2++) {
      setFunc(8, size - 1 - f2, false);
      setFunc(size - 1 - f2, 8, false);
    }
    setFunc(size - 8, 8, true); // dark module

    if (ver >= 7) {
      var vRem = ver;
      for (var vb = 0; vb < 12; vb++) vRem = (vRem << 1) ^ ((vRem >> 11) * 0x1f25);
      var vBits = (ver << 12) | vRem;
      for (var vi = 0; vi < 18; vi++) {
        var bit = ((vBits >> vi) & 1) === 1;
        var a = size - 11 + (vi % 3);
        var b3 = Math.floor(vi / 3);
        setFunc(a, b3, bit);
        setFunc(b3, a, bit);
      }
    }

    // Colocar bits de datos en zig-zag
    var bitIdx = 0;
    var totalBits = interleaved.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      var upward = (((right + 1) & 2) === 0);
      for (var vert = 0; vert < size; vert++) {
        var row = upward ? size - 1 - vert : vert;
        for (var dx = 0; dx < 2; dx++) {
          var col = right - dx;
          if (isFunc[row][col]) continue;
          var bitVal = 0;
          if (bitIdx < totalBits) {
            bitVal = (interleaved[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          mat[row][col] = bitVal;
        }
      }
    }

    // Aplicar máscara 0 ((r + c) % 2 === 0) o evaluar la mejor de las 8 máscaras
    function maskBit(m, r, c) {
      switch (m) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
        case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
        default: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
      }
    }

    function writeFormat(grid, maskId) {
      // Nivel M = 00 -> 2 bits (0), maskId = 3 bits
      var data = (0 << 3) | maskId;
      var rem = data;
      for (var i3 = 0; i3 < 10; i3++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
      var fmt = ((data << 10) | rem) ^ 0x5412;
      for (var k = 0; k <= 5; k++) grid[8][k] = (fmt >> (14 - k)) & 1;
      grid[8][7] = (fmt >> 8) & 1;
      grid[8][8] = (fmt >> 7) & 1;
      grid[7][8] = (fmt >> 6) & 1;
      for (var k2 = 9; k2 < 15; k2++) grid[14 - k2][8] = (fmt >> (14 - k2)) & 1;
      for (var k3 = 0; k3 < 8; k3++) grid[size - 1 - k3][8] = (fmt >> (14 - k3)) & 1;
      for (var k4 = 8; k4 < 15; k4++) grid[8][size - 15 + k4] = (fmt >> (14 - k4)) & 1;
    }

    function penalty(grid) {
      var pen = 0;
      // Regla 1: rachas >= 5 en filas y columnas
      for (var r2 = 0; r2 < size; r2++) {
        var runH = 1, runV = 1;
        for (var c2 = 1; c2 < size; c2++) {
          if (grid[r2][c2] === grid[r2][c2 - 1]) { runH++; if (runH === 5) pen += 3; else if (runH > 5) pen++; }
          else runH = 1;
          if (grid[c2][r2] === grid[c2 - 1][r2]) { runV++; if (runV === 5) pen += 3; else if (runV > 5) pen++; }
          else runV = 1;
        }
      }
      // Regla 2: bloques 2x2
      for (var r3 = 0; r3 < size - 1; r3++) {
        for (var c3 = 0; c3 < size - 1; c3++) {
          var v0 = grid[r3][c3];
          if (v0 === grid[r3][c3 + 1] && v0 === grid[r3 + 1][c3] && v0 === grid[r3 + 1][c3 + 1]) pen += 3;
        }
      }
      return pen;
    }

    var bestGrid = null, bestPen = 1e9;
    for (var m = 0; m < 8; m++) {
      var g = [];
      for (var r4 = 0; r4 < size; r4++) {
        var rowArr = new Uint8Array(size);
        for (var c4 = 0; c4 < size; c4++) {
          rowArr[c4] = isFunc[r4][c4] ? mat[r4][c4] : (mat[r4][c4] ^ (maskBit(m, r4, c4) ? 1 : 0));
        }
        g.push(rowArr);
      }
      writeFormat(g, m);
      var p = penalty(g);
      if (p < bestPen) {
        bestPen = p;
        bestGrid = g;
      }
    }

    return { size: size, modules: bestGrid };
  }

  function drawQR(ctx, qr, x, y, drawSize, fg, bg) {
    var quiet = 4;
    var total = qr.size + quiet * 2;
    var cell = drawSize / total;
    ctx.fillStyle = bg || "#ffffff";
    ctx.fillRect(x, y, drawSize, drawSize);
    ctx.fillStyle = fg || "#0b3a6b";
    for (var r = 0; r < qr.size; r++) {
      for (var c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect(
            Math.floor(x + (c + quiet) * cell),
            Math.floor(y + (r + quiet) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    var words = String(text || "").split(/\s+/), lines = [], cur = "";
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
        if (lines.length >= maxLines - 1) break;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, maxLines);
  }

  function renderCardCanvas(canvas, info) {
    var W = 680, H = 860;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    // Fondo blanco limpio
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // Cabecera azul Edificio Morar
    ctx.fillStyle = "#0b3a6b";
    ctx.fillRect(0, 0, W, 154);

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "700 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText((info.edificio || "EDIFICIO MORAR").toUpperCase() + " · TARJETA DIGITAL", W / 2, 42);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 32px system-ui, -apple-system, Segoe UI, sans-serif";
    var titleLines = wrapLines(ctx, info.negocio || "Negocio", W - 70, 2);
    titleLines.forEach(function (ln, idx) {
      ctx.fillText(ln, W / 2, 86 + idx * 36);
    });

    // Subtítulo vecino / dpto / rubro
    ctx.fillStyle = "#14202e";
    ctx.font = "600 20px system-ui, -apple-system, Segoe UI, sans-serif";
    var meta = [info.vecino ? "Vecino: " + info.vecino : "", info.dpto ? "Dpto " + info.dpto : ""].filter(Boolean).join(" · ");
    if (meta) ctx.fillText(meta, W / 2, 194);

    if (info.rubro) {
      ctx.fillStyle = "#047857";
      ctx.font = "700 18px system-ui, -apple-system, Segoe UI, sans-serif";
      var rLine = wrapLines(ctx, info.rubro, W - 80, 1)[0];
      ctx.fillText(rLine, W / 2, 224);
    }

    // Marco + QR nítido de alta resolución
    var qrSize = 400;
    var qrX = (W - qrSize) / 2;
    var qrY = 248;
    ctx.strokeStyle = "#d9dee5";
    ctx.lineWidth = 3;
    ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);

    var qr = encodeQR(info.url);
    drawQR(ctx, qr, qrX, qrY, qrSize, "#0b3a6b", "#ffffff");

    // Redes y texto inferior
    ctx.fillStyle = "#14202e";
    ctx.font = "700 20px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("Escanea para ver servicios y redes sociales", W / 2, 694);

    if (info.redesResumen) {
      ctx.fillStyle = "#047857";
      ctx.font = "700 18px system-ui, -apple-system, Segoe UI, sans-serif";
      ctx.fillText(wrapLines(ctx, info.redesResumen, W - 80, 1)[0], W / 2, 728);
    }

    ctx.fillStyle = "#566475";
    ctx.font = "500 15px ui-monospace, Consolas, monospace";
    ctx.fillText(String(info.url || "").replace(/^https?:\/\//, ""), W / 2, 772);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 14px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("Directorio gratuito de vecinos · gfauche.github.io/edificio-morar", W / 2, 822);
    return canvas;
  }

  function downloadPng(info) {
    var canvas = document.createElement("canvas");
    renderCardCanvas(canvas, info);
    var slug = String(info.id || info.negocio || "negocio").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    var a = document.createElement("a");
    a.download = "QR-" + (slug || "negocio") + ".png";
    a.href = canvas.toDataURL("image/png");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  root.MorarQR = {
    encode: encodeQR,
    drawQR: drawQR,
    renderCardCanvas: renderCardCanvas,
    downloadPng: downloadPng
  };
})(window);
