/* PDF üretici. Node (araçlar) ve tarayıcı (çalışma kâğıdı) aynı dosyayı kullanır.
   Yazı tipi: Noto Sans (OFL). Türkçe karakterler gömülü TrueType ile basılır. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.MpPdf = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var A4W = 595.28;
  var A4H = 841.89;

  function parseFont(bytes) {
    var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var numTables = view.getUint16(4);
    var tables = {};
    for (var i = 0; i < numTables; i++) {
      var rec = 12 + i * 16;
      var tag = String.fromCharCode(u8[rec], u8[rec + 1], u8[rec + 2], u8[rec + 3]);
      tables[tag] = { off: view.getUint32(rec + 8), len: view.getUint32(rec + 12) };
    }
    function need(tag) {
      if (!tables[tag]) throw new Error("Yazı tipinde " + tag + " tablosu yok");
      return tables[tag].off;
    }
    var head = need("head");
    var unitsPerEm = view.getUint16(head + 18);
    var bbox = [
      view.getInt16(head + 36),
      view.getInt16(head + 38),
      view.getInt16(head + 40),
      view.getInt16(head + 42)
    ];
    var hhea = need("hhea");
    var ascent = view.getInt16(hhea + 4);
    var descent = view.getInt16(hhea + 6);
    var numHMetrics = view.getUint16(hhea + 34);
    var hmtx = need("hmtx");
    var widths = [];
    var lastAdv = 500;
    var maxGlyphs = Math.max(numHMetrics, 1);
    if (tables.maxp) maxGlyphs = Math.max(maxGlyphs, view.getUint16(tables.maxp.off + 4));
    for (var g = 0; g < maxGlyphs; g++) {
      var adv;
      if (g < numHMetrics) {
        adv = view.getUint16(hmtx + g * 4);
        lastAdv = adv;
      } else adv = lastAdv;
      widths[g] = Math.round(adv * 1000 / unitsPerEm);
    }

    var cmapOff = need("cmap");
    var nEnc = view.getUint16(cmapOff + 2);
    var chosen = null;
    var chosenScore = -1;
    for (var e = 0; e < nEnc; e++) {
      var er = cmapOff + 4 + e * 8;
      var plat = view.getUint16(er);
      var enc = view.getUint16(er + 2);
      var off = cmapOff + view.getUint32(er + 4);
      var format = view.getUint16(off);
      var score = 0;
      if (format === 12) score = 3;
      else if (format === 4 && (plat === 3 || plat === 0)) score = 2;
      else if (format === 4) score = 1;
      if (score > chosenScore) {
        chosenScore = score;
        chosen = { off: off, format: format, plat: plat, enc: enc };
      }
    }
    if (!chosen) throw new Error("cmap bulunamadı");

    var glyphOf;
    if (chosen.format === 12) {
      var nGroups = view.getUint32(chosen.off + 12);
      var groups = [];
      for (var gi = 0; gi < nGroups; gi++) {
        var go = chosen.off + 16 + gi * 12;
        groups.push({
          start: view.getUint32(go),
          end: view.getUint32(go + 4),
          glyph: view.getUint32(go + 8)
        });
      }
      glyphOf = function (cp) {
        var lo = 0, hi = groups.length - 1;
        while (lo <= hi) {
          var mid = (lo + hi) >> 1;
          var grp = groups[mid];
          if (cp < grp.start) hi = mid - 1;
          else if (cp > grp.end) lo = mid + 1;
          else return grp.glyph + (cp - grp.start);
        }
        return 0;
      };
    } else if (chosen.format === 4) {
      var off4 = chosen.off;
      var segCount = view.getUint16(off4 + 6) / 2;
      var endCount = [];
      var startCount = [];
      var idDelta = [];
      var idRangeOffset = [];
      var p = off4 + 14;
      for (var s = 0; s < segCount; s++) endCount.push(view.getUint16(p + s * 2));
      p += segCount * 2 + 2;
      for (s = 0; s < segCount; s++) startCount.push(view.getUint16(p + s * 2));
      p += segCount * 2;
      for (s = 0; s < segCount; s++) idDelta.push(view.getInt16(p + s * 2));
      p += segCount * 2;
      var rangePos = p;
      for (s = 0; s < segCount; s++) idRangeOffset.push(view.getUint16(p + s * 2));
      glyphOf = function (cp) {
        for (var i = 0; i < segCount; i++) {
          if (cp < startCount[i] || cp > endCount[i]) continue;
          if (idRangeOffset[i] === 0) return (cp + idDelta[i]) & 0xffff;
          var pos = rangePos + i * 2 + idRangeOffset[i] + (cp - startCount[i]) * 2;
          var gid = view.getUint16(pos);
          if (gid === 0) return 0;
          return (gid + idDelta[i]) & 0xffff;
        }
        return 0;
      };
    } else {
      throw new Error("Desteklenmeyen cmap biçimi");
    }

    return {
      bytes: u8,
      unitsPerEm: unitsPerEm,
      ascent: Math.round(ascent * 1000 / unitsPerEm),
      descent: Math.round(descent * 1000 / unitsPerEm),
      bbox: bbox.map(function (v) { return Math.round(v * 1000 / unitsPerEm); }),
      widths: widths,
      glyphOf: glyphOf
    };
  }

  function concat(parts) {
    var n = 0;
    for (var i = 0; i < parts.length; i++) n += parts[i].length;
    var out = new Uint8Array(n);
    var o = 0;
    for (i = 0; i < parts.length; i++) {
      out.set(parts[i], o);
      o += parts[i].length;
    }
    return out;
  }

  var enc = new TextEncoder();

  function strBytes(s) { return enc.encode(s); }

  async function maybeDeflate(u8) {
    try {
      if (typeof require === "function") {
        var zlib = require("zlib");
        return { data: new Uint8Array(zlib.deflateSync(Buffer.from(u8))), filter: true };
      }
    } catch (err) { /* tarayıcı */ }
    if (typeof CompressionStream === "function") {
      try {
        var cs = new CompressionStream("deflate");
        var ab = await new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer();
        return { data: new Uint8Array(ab), filter: true };
      } catch (err2) { /* sıkıştırmasız devam */ }
    }
    return { data: u8, filter: false };
  }

  function PdfDoc(font) {
    this.font = font;
    this.pages = [];
    this.used = new Map();
    this.page = null;
  }

  PdfDoc.prototype.addPage = function () {
    this.page = { ops: [] };
    this.pages.push(this.page);
    return this;
  };

  PdfDoc.prototype.op = function (s) {
    this.page.ops.push(s);
  };

  PdfDoc.prototype.use = function (cp) {
    var gid = this.font.glyphOf(cp) || 0;
    if (gid && !this.used.has(gid)) this.used.set(gid, cp);
    return gid;
  };

  PdfDoc.prototype.widthOf = function (text, size) {
    var w = 0;
    for (var ch of text) {
      var gid = this.font.glyphOf(ch.codePointAt(0)) || 0;
      w += this.font.widths[gid] || 500;
    }
    return w * size / 1000;
  };

  PdfDoc.prototype.hex = function (text) {
    var hex = "";
    for (var ch of text) {
      var gid = this.use(ch.codePointAt(0));
      hex += gid.toString(16).padStart(4, "0");
    }
    return hex;
  };

  PdfDoc.prototype.fill = function (r, g, b) { this.op(r + " " + g + " " + b + " rg"); };
  PdfDoc.prototype.stroke = function (r, g, b) { this.op(r + " " + g + " " + b + " RG"); };

  PdfDoc.prototype.rect = function (x, yTop, w, h, paint) {
    var y = A4H - yTop - h;
    this.op(num(x) + " " + num(y) + " " + num(w) + " " + num(h) + " re " + (paint === "S" ? "S" : "f"));
  };

  PdfDoc.prototype.line = function (x1, y1Top, x2, y2Top, width) {
    this.op((width || 0.6) + " w");
    this.op(num(x1) + " " + num(A4H - y1Top) + " m " + num(x2) + " " + num(A4H - y2Top) + " l S");
  };

  PdfDoc.prototype.text = function (text, x, yTop, size, opts) {
    opts = opts || {};
    var max = opts.maxWidth || (A4W - x - 36);
    var lines = wrap(this, text, size, max);
    var leading = size * 1.35;
    this.op("BT /F1 " + num(size) + " Tf");
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var drawX = x;
      if (opts.align === "center") drawX = x + (max - this.widthOf(line, size)) / 2;
      else if (opts.align === "right") drawX = x + max - this.widthOf(line, size);
      var baseline = A4H - (yTop + i * leading) - size;
      this.op("1 0 0 1 " + num(drawX) + " " + num(baseline) + " Tm <" + this.hex(line) + "> Tj");
    }
    this.op("ET");
    return lines.length * leading;
  };

  function wrap(doc, text, size, max) {
    var paragraphs = String(text).split("\n");
    var lines = [];
    paragraphs.forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(""); return; }
      var line = "";
      words.forEach(function (word) {
        var trial = line ? line + " " + word : word;
        if (doc.widthOf(trial, size) <= max) line = trial;
        else {
          if (line) lines.push(line);
          line = word;
        }
      });
      if (line) lines.push(line);
    });
    return lines.length ? lines : [""];
  }

  function num(n) {
    return (Math.round(n * 100) / 100).toString();
  }

  PdfDoc.prototype.footer = function () {
    this.stroke(0.45, 0.28, 0.12);
    this.line(36, A4H - 32, A4W - 36, A4H - 32, 0.4);
    this.fill(0.3, 0.16, 0.08);
    this.text("MatematikPark.com – Çarpım Tablosunu Oyun Oynayarak Öğren!", 36, A4H - 28, 8, { maxWidth: A4W - 72, align: "center" });
    this.text("https://matematikpark.com/carpim-tablosu-oyunlari/?kaynak=qr", 36, A4H - 16, 7.5, { maxWidth: A4W - 72, align: "center" });
  };

  PdfDoc.prototype.build = async function (title) {
    if (!this.pages.length) this.addPage();
    var fontPacked = await maybeDeflate(this.font.bytes);
    var contents = [];
    for (var i = 0; i < this.pages.length; i++) {
      var raw = strBytes(this.pages[i].ops.join("\n"));
      contents.push(await maybeDeflate(raw));
    }
    var objects = [];
    function push(body) { objects.push(typeof body === "string" ? strBytes(body) : body); return objects.length; }

    var fontObj = 0;
    var pagesId = 2;
    push("<< /Type /Catalog /Pages 2 0 R /Lang (tr-TR) >>");
    var pageIds = [];
    push("<< /Type /Pages /Kids [] /Count 0 >>");
    var contentIds = [];
    for (i = 0; i < contents.length; i++) {
      var dict = "<< /Length " + contents[i].data.length + (contents[i].filter ? " /Filter /FlateDecode" : "") + " >>";
      contentIds.push(push(streamObj(dict, contents[i].data)));
    }
    for (i = 0; i < contents.length; i++) {
      pageIds.push(push(
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + num(A4W) + " " + num(A4H) + "] " +
        "/Resources << /Font << /F1 " + "FONT" + " 0 R >> >> /Contents " + contentIds[i] + " 0 R >>"
      ));
    }
    var wParts = [];
    this.used.forEach(function (cp, gid) {
      wParts.push(gid + " [" + (this.font.widths[gid] || 500) + "]");
    }, this);
    var toUni = toUnicode(this.used);
    var toUniPacked = await maybeDeflate(strBytes(toUni));
    var toUniId = push(streamObj(
      "<< /Length " + toUniPacked.data.length + (toUniPacked.filter ? " /Filter /FlateDecode" : "") + " >>",
      toUniPacked.data
    ));
    var fileId = push(streamObj(
      "<< /Length " + fontPacked.data.length + " /Length1 " + this.font.bytes.length +
      (fontPacked.filter ? " /Filter /FlateDecode" : "") + " >>",
      fontPacked.data
    ));
    var box = this.font.bbox;
    var descId = push(
      "<< /Type /FontDescriptor /FontName /NotoSans-Regular /Flags 32 " +
      "/FontBBox [" + box.join(" ") + "] /ItalicAngle 0 /Ascent " + this.font.ascent +
      " /Descent " + this.font.descent + " /CapHeight " + Math.round(this.font.ascent * 0.7) +
      " /StemV 80 /FontFile2 " + fileId + " 0 R >>"
    );
    var cidId = push(
      "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /NotoSans-Regular " +
      "/CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> " +
      "/FontDescriptor " + descId + " 0 R /CIDToGIDMap /Identity /DW 500 /W [" + wParts.join(" ") + "] >>"
    );
    fontObj = push(
      "<< /Type /Font /Subtype /Type0 /BaseFont /NotoSans-Regular /Encoding /Identity-H " +
      "/DescendantFonts [" + cidId + " 0 R] /ToUnicode " + toUniId + " 0 R >>"
    );
    push("<< /Title " + utf16hex(title || "MatematikPark") + " /Producer (MatematikPark) >>");

    var kids = pageIds.map(function (id) { return id + " 0 R"; }).join(" ");
    objects[1] = strBytes("<< /Type /Pages /Kids [" + kids + "] /Count " + pageIds.length + " >>");
    for (i = 0; i < pageIds.length; i++) {
      var src = new TextDecoder().decode(objects[pageIds[i] - 1]);
      objects[pageIds[i] - 1] = strBytes(src.replace("FONT", String(fontObj)));
    }
    var infoId = objects.length;
    return serialize(objects, infoId);
  };

  function streamObj(dict, data) {
    var head = strBytes(dict + "\nstream\n");
    var tail = strBytes("\nendstream");
    return concat([head, data, tail]);
  }

  function utf16hex(text) {
    var hex = "FEFF";
    for (var ch of text) {
      var cp = ch.codePointAt(0);
      hex += cp.toString(16).padStart(4, "0");
    }
    return "<" + hex + ">";
  }

  function toUnicode(used) {
    var lines = [
      "/CIDInit /ProcSet findresource begin",
      "12 dict begin",
      "begincmap",
      "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
      "/CMapName /MatematikPark def",
      "/CMapType 2 def",
      "1 begincodespacerange",
      "<0000> <FFFF>",
      "endcodespacerange"
    ];
    var pairs = [];
    used.forEach(function (cp, gid) {
      if (gid) pairs.push([gid, cp]);
    });
    for (var i = 0; i < pairs.length; i += 100) {
      var slice = pairs.slice(i, i + 100);
      lines.push(slice.length + " beginbfchar");
      slice.forEach(function (pair) {
        lines.push("<" + pair[0].toString(16).padStart(4, "0") + "> <" + pair[1].toString(16).padStart(4, "0") + ">");
      });
      lines.push("endbfchar");
    }
    lines.push("endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end");
    return lines.join("\n");
  }

  function serialize(objects, infoId) {
    var header = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x36, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
    var chunks = [header];
    var offsets = [0];
    var pos = header.length;
    for (var i = 0; i < objects.length; i++) {
      var head = strBytes((i + 1) + " 0 obj\n");
      var tail = strBytes("\nendobj\n");
      offsets.push(pos);
      chunks.push(head, objects[i], tail);
      pos += head.length + objects[i].length + tail.length;
    }
    var xref = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
    for (i = 1; i <= objects.length; i++) {
      xref += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    xref += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R /Info " + infoId + " 0 R >>\nstartxref\n" + pos + "\n%%EOF";
    chunks.push(strBytes(xref));
    return concat(chunks);
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function buildProblems(options) {
    var tables = options.tables.slice();
    var count = options.count;
    var format = options.format || "result";
    var rng = mulberry32(options.seed >>> 0);
    var deck = [];
    tables.forEach(function (a) {
      for (var b = 1; b <= 10; b++) deck.push({ a: a, b: b });
    });
    var out = [];
    var last = "";
    var guard = 0;
    while (out.length < count && guard < count * 20) {
      guard++;
      var bag = deck.slice();
      if (options.shuffle !== false) {
        for (var i = bag.length - 1; i > 0; i--) {
          var j = Math.floor(rng() * (i + 1));
          var tmp = bag[i];
          bag[i] = bag[j];
          bag[j] = tmp;
        }
      }
      for (var k = 0; k < bag.length && out.length < count; k++) {
        var item = bag[k];
        var key = item.a + "x" + item.b;
        if (key === last && deck.length > 1) continue;
        var mode = format;
        if (format === "mixed") mode = rng() < 0.5 ? "result" : "factor";
        out.push({ a: item.a, b: item.b, mode: mode, answer: item.a * item.b });
        last = key;
      }
    }
    return out;
  }

  function headerBand(doc, title, subtitle, color) {
    if (color) {
      doc.fill(1, 0.9, 0.62);
      doc.rect(0, 0, A4W, 58, "f");
    } else {
      doc.stroke(0.2, 0.15, 0.1);
      doc.line(36, 56, A4W - 36, 56, 1);
    }
    doc.fill(0.3, 0.16, 0.08);
    doc.text(title, 36, 16, 18, { maxWidth: A4W - 72 });
    if (subtitle) doc.text(subtitle, 36, 38, 10, { maxWidth: A4W - 72 });
  }

  function nameLine(doc, y) {
    doc.fill(0.3, 0.16, 0.08);
    doc.text("Ad Soyad: ____________________    Sınıf: __________    Tarih: ______________", 36, y, 11, { maxWidth: A4W - 72 });
    return y + 22;
  }

  function drawProblems(doc, problems, y, withAnswers) {
    var colW = (A4W - 72 - 16) / 2;
    var rowH = 28;
    var i = 0;
    while (i < problems.length) {
      if (y > A4H - 70) {
        doc.footer();
        doc.addPage();
        y = 40;
      }
      for (var col = 0; col < 2 && i < problems.length; col++, i++) {
        var p = problems[i];
        var x = 36 + col * (colW + 16);
        var label;
        if (withAnswers) {
          label = p.a + " × " + p.b + " = " + p.answer;
        } else if (p.mode === "factor") {
          label = p.a + " × ____ = " + p.answer;
        } else {
          label = p.a + " × " + p.b + " = ____";
        }
        doc.fill(0.3, 0.16, 0.08);
        doc.text((i + 1) + ".  " + label, x, y, 13, { maxWidth: colW });
      }
      y += rowH;
    }
    return y;
  }

  async function worksheetPdf(fontBytes, options) {
    var font = parseFont(fontBytes);
    var doc = new PdfDoc(font);
    doc.addPage();
    var title = options.title || "Çarpım Tablosu Çalışma Kâğıdı";
    headerBand(doc, title, "MatematikPark", !!options.colorful);
    var y = nameLine(doc, 74);
    var problems = options.problems || buildProblems(options);
    drawProblems(doc, problems, y, false);
    doc.footer();
    if (options.answerKey) {
      doc.addPage();
      headerBand(doc, "Cevap Anahtarı", title, !!options.colorful);
      drawProblems(doc, problems, 74, true);
      doc.footer();
    }
    return doc.build(title);
  }

  function drawGrid(doc, opts) {
    var n = 10;
    var size = 42;
    var originX = (A4W - (n + 1) * size) / 2;
    var originY = 96;
    for (var r = 0; r <= n; r++) {
      for (var c = 0; c <= n; c++) {
        var x = originX + c * size;
        var y = originY + r * size;
        var header = r === 0 || c === 0;
        if (opts.color && header) {
          doc.fill(1, 0.84, 0.35);
          doc.rect(x, y, size, size, "f");
        } else if (opts.color && (r + c) % 2 === 0 && opts.products) {
          doc.fill(1, 0.97, 0.9);
          doc.rect(x, y, size, size, "f");
        }
        doc.stroke(0.35, 0.22, 0.12);
        doc.rect(x, y, size, size, "S");
        var label = "";
        if (r === 0 && c === 0) label = "×";
        else if (r === 0) label = String(c);
        else if (c === 0) label = String(r);
        else if (opts.products) label = String(r * c);
        if (label) {
          doc.fill(header ? 0.3 : 0.15, header ? 0.16 : 0.12, header ? 0.08 : 0.08);
          doc.text(label, x, y + 13, header ? 12 : 11, { maxWidth: size, align: "center" });
        }
      }
    }
  }

  async function libraryPdf(fontBytes, kind) {
    var font = parseFont(fontBytes);
    var doc = new PdfDoc(font);
    doc.addPage();
    if (kind === "poster-color" || kind === "poster-bw") {
      var color = kind === "poster-color";
      headerBand(doc, "Çarpım Tablosu 1'den 10'a", "Sınıf posteri", color);
      drawGrid(doc, { products: true, color: color });
      doc.fill(0.3, 0.16, 0.08);
      doc.text("Satır ile sütunun kesiştiği kutu, o iki sayının çarpımıdır.", 36, 96 + 11 * 42 + 12, 11, { maxWidth: A4W - 72 });
      doc.footer();
      return doc.build("Çarpım Tablosu Posteri");
    }
    if (kind === "blank") {
      headerBand(doc, "Boş Çarpım Tablosu", "Çarpımları sen yaz", false);
      drawGrid(doc, { products: false, color: false });
      doc.footer();
      return doc.build("Boş Çarpım Tablosu");
    }
    if (kind === "facts") {
      headerBand(doc, "1'den 10'a Çarpım Tabloları", "Tüm işlemler", true);
      var y = 74;
      for (var a = 1; a <= 10; a++) {
        if (y > A4H - 120) { doc.footer(); doc.addPage(); y = 40; }
        doc.fill(0.85, 0.3, 0.15);
        doc.text(a + "'ler", 36, y, 13, { maxWidth: 80 });
        var bits = [];
        for (var b = 1; b <= 10; b++) bits.push(a + "×" + b + "=" + (a * b));
        doc.fill(0.3, 0.16, 0.08);
        y += doc.text(bits.join("   "), 100, y, 10, { maxWidth: A4W - 140 });
        y += 8;
      }
      doc.footer();
      return doc.build("Çarpım Tabloları 1-10");
    }
    if (kind.indexOf("sheet-") === 0) {
      var n = Number(kind.slice(6));
      var problems = buildProblems({ tables: [n], count: 20, format: "mixed", shuffle: true, seed: 1000 + n });
      return worksheetPdf(fontBytes, {
        title: n + " Çarpım Tablosu Çalışma Kâğıdı",
        problems: problems,
        colorful: false,
        answerKey: false
      });
    }
    if (kind === "mixed") {
      return worksheetPdf(fontBytes, {
        title: "Karışık Çarpma Alıştırmaları",
        tables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        count: 40,
        format: "result",
        shuffle: true,
        seed: 42,
        colorful: false,
        answerKey: true
      });
    }
    if (kind === "cards") {
      var facts = [];
      for (a = 1; a <= 10; a++) for (b = 1; b <= 10; b++) facts.push({ q: a + " × " + b, a: String(a * b) });
      drawCards(doc, facts, false);
      doc.addPage();
      headerBand(doc, "Kartların cevap yüzü", "Soru yüzüyle aynı sırada", false);
      drawCards(doc, facts, true, 70);
      return doc.build("Çarpım Kartları");
    }
    if (kind === "test") {
      return worksheetPdf(fontBytes, {
        title: "Çarpım Tablosu Testi",
        tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
        count: 20,
        format: "result",
        shuffle: true,
        seed: 77,
        colorful: false,
        answerKey: false
      });
    }
    if (kind === "test-key") {
      return answerSheet(
        fontBytes,
        "Çarpım Tablosu Testi – Cevap Anahtarı",
        buildProblems({
          tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
          count: 20,
          format: "result",
          shuffle: true,
          seed: 77
        })
      );
    }
    throw new Error("Bilinmeyen PDF türü: " + kind);
  }

  function drawCards(doc, facts, answers, startY) {
    var cols = 2;
    var rows = 4;
    var gap = 10;
    var top = startY || 72;
    if (!answers) headerBand(doc, "Çarpım Kartları", "Kesik çizgiden kes. Cevaplar dosyanın devamında.", false);
    var cardW = (A4W - 72 - gap) / cols;
    var cardH = (A4H - top - 48 - gap * (rows - 1)) / rows;
    var per = cols * rows;
    for (var i = 0; i < facts.length; i++) {
      if (i > 0 && i % per === 0) {
        doc.footer();
        doc.addPage();
        if (!answers) headerBand(doc, "Çarpım Kartları", "Devam", false);
        else {
          doc.fill(0.3, 0.16, 0.08);
          doc.text("Cevap yüzü (devam)", 36, 28, 14, { maxWidth: 400 });
        }
      }
      var idx = i % per;
      var col = idx % cols;
      var row = Math.floor(idx / cols);
      var x = 36 + col * (cardW + gap);
      var y = (answers && i < per ? top : (answers ? 56 : top)) + row * (cardH + gap);
      if (answers && i >= per) y = 56 + row * (cardH + gap);
      doc.stroke(0.45, 0.3, 0.15);
      doc.op("[3 2] 0 d");
      doc.rect(x, y, cardW, cardH, "S");
      doc.op("[] 0 d");
      doc.fill(0.3, 0.16, 0.08);
      var label = answers ? facts[i].a : facts[i].q;
      var sub = answers ? facts[i].q : "Çarpım kartı";
      doc.text(label, x + 8, y + cardH / 2 - 16, answers ? 22 : 20, { maxWidth: cardW - 16, align: "center" });
      doc.fill(0.45, 0.28, 0.12);
      doc.text(sub, x + 8, y + cardH - 28, 9, { maxWidth: cardW - 16, align: "center" });
    }
    doc.footer();
  }

  async function answerSheet(fontBytes, title, problems) {
    var font = parseFont(fontBytes);
    var doc = new PdfDoc(font);
    doc.addPage();
    headerBand(doc, title, "Cevap anahtarı", false);
    var shown = problems.map(function (p) {
      return { a: p.a, b: p.b, mode: "result", answer: p.answer };
    });
    drawProblems(doc, shown, 74, true);
    doc.footer();
    return doc.build(title);
  }

  return {
    parseFont: parseFont,
    buildProblems: buildProblems,
    worksheetPdf: worksheetPdf,
    libraryPdf: libraryPdf,
    answerSheet: answerSheet,
    A4W: A4W,
    A4H: A4H
  };
});
