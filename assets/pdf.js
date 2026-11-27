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

  PdfDoc.prototype.disk = function (cx, cyTop, r) {
    var cy = A4H - cyTop;
    var k = r * 0.5523;
    function c(x1, y1, x2, y2, x3, y3) {
      return num(x1) + " " + num(y1) + " " + num(x2) + " " + num(y2) + " " + num(x3) + " " + num(y3) + " c ";
    }
    this.op(
      num(cx + r) + " " + num(cy) + " m " +
      c(cx + r, cy + k, cx + k, cy + r, cx, cy + r) +
      c(cx - k, cy + r, cx - r, cy + k, cx - r, cy) +
      c(cx - r, cy - k, cx - k, cy - r, cx, cy - r) +
      c(cx + k, cy - r, cx + r, cy - k, cx + r, cy) +
      "f"
    );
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

  PdfDoc.prototype.paintLogo = function (x, yTop, w) {
    if (!this.logoImage) return 0;
    var h = w * this.logoImage.h / this.logoImage.w;
    var y = A4H - yTop - h;
    this.op("q " + num(w) + " 0 0 " + num(h) + " " + num(x) + " " + num(y) + " cm /Im1 Do Q");
    return h;
  };

  PdfDoc.prototype.footer = function () {
    this.stroke(0.85, 0.7, 0.35);
    this.line(36, A4H - 28, A4W - 36, A4H - 28, 1.1);
    this.fill(0.45, 0.28, 0.12);
    this.text("matematikpark.com", 36, A4H - 24, 9, { maxWidth: A4W - 72, align: "center" });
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
      var xobj = this.logoImage ? " /XObject << /Im1 IMGID 0 R >>" : "";
      pageIds.push(push(
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + num(A4W) + " " + num(A4H) + "] " +
        "/Resources << /Font << /F1 FONT 0 R >>" + xobj + " >> /Contents " + contentIds[i] + " 0 R >>"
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
    var imgId = 0;
    if (this.logoImage) {
      var packedImg = await maybeDeflate(this.logoImage.rgb);
      imgId = push(streamObj(
        "<< /Type /XObject /Subtype /Image /Width " + this.logoImage.w + " /Height " + this.logoImage.h +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length " + packedImg.data.length +
        (packedImg.filter ? " /Filter /FlateDecode" : "") + " >>",
        packedImg.data
      ));
    }
    push("<< /Title " + utf16hex(title || "MatematikPark") + " /Producer (MatematikPark) >>");

    var kids = pageIds.map(function (id) { return id + " 0 R"; }).join(" ");
    objects[1] = strBytes("<< /Type /Pages /Kids [" + kids + "] /Count " + pageIds.length + " >>");
    for (i = 0; i < pageIds.length; i++) {
      var src = new TextDecoder().decode(objects[pageIds[i] - 1]);
      src = src.replace("FONT", String(fontObj));
      if (imgId) src = src.replace("IMGID", String(imgId));
      objects[pageIds[i] - 1] = strBytes(src);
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

  async function inflateZlib(u8) {
    if (typeof require === "function") {
      try {
        var zlib = require("zlib");
        return new Uint8Array(zlib.inflateSync(Buffer.from(u8)));
      } catch (err) { /* tarayıcı */ }
    }
    if (typeof DecompressionStream === "function") {
      var ab = await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
      return new Uint8Array(ab);
    }
    throw new Error("PNG açılamadı");
  }

  function paeth(a, b, c) {
    var p = a + b - c;
    var pa = Math.abs(p - a);
    var pb = Math.abs(p - b);
    var pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  }

  async function prepareLogo(bytes) {
    var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (u8.length < 24 || u8[0] !== 137) return null;
    var view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var pos = 8;
    var width = 0;
    var height = 0;
    var colorType = -1;
    var plte = null;
    var trns = null;
    var idats = [];
    while (pos + 12 <= u8.length) {
      var len = view.getUint32(pos);
      var type = String.fromCharCode(u8[pos + 4], u8[pos + 5], u8[pos + 6], u8[pos + 7]);
      var start = pos + 8;
      if (type === "IHDR") {
        width = view.getUint32(start);
        height = view.getUint32(start + 4);
        if (u8[start + 8] !== 8 || u8[start + 12] !== 0) return null;
        colorType = u8[start + 9];
        if (colorType !== 2 && colorType !== 3 && colorType !== 6) return null;
      } else if (type === "PLTE") plte = u8.slice(start, start + len);
      else if (type === "tRNS") trns = u8.slice(start, start + len);
      else if (type === "IDAT") idats.push(u8.slice(start, start + len));
      else if (type === "IEND") break;
      pos = start + len + 4;
    }
    if (!width || !height) return null;
    var total = 0;
    idats.forEach(function (part) { total += part.length; });
    var zipped = new Uint8Array(total);
    var at = 0;
    idats.forEach(function (part) { zipped.set(part, at); at += part.length; });
    var raw = await inflateZlib(zipped);
    var channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;
    var stride = width * channels;
    var rows = [];
    var i = 0;
    for (var y = 0; y < height; y++) {
      var filter = raw[i++];
      var row = new Uint8Array(stride);
      for (var x = 0; x < stride; x++) {
        var left = x >= channels ? row[x - channels] : 0;
        var up = y ? rows[y - 1][x] : 0;
        var ul = y && x >= channels ? rows[y - 1][x - channels] : 0;
        var v = raw[i++];
        if (filter === 1) v = (v + left) & 255;
        else if (filter === 2) v = (v + up) & 255;
        else if (filter === 3) v = (v + ((left + up) >> 1)) & 255;
        else if (filter === 4) v = (v + paeth(left, up, ul)) & 255;
        row[x] = v;
      }
      rows.push(row);
    }
    var rgb = new Uint8Array(width * height * 3);
    var bg = [255, 255, 255];
    for (y = 0; y < height; y++) {
      for (x = 0; x < width; x++) {
        var r;
        var g;
        var b;
        var a = 255;
        if (colorType === 3) {
          var idx = rows[y][x];
          r = plte[idx * 3];
          g = plte[idx * 3 + 1];
          b = plte[idx * 3 + 2];
          if (trns && idx < trns.length) a = trns[idx];
        } else if (colorType === 6) {
          var o = x * 4;
          r = rows[y][o];
          g = rows[y][o + 1];
          b = rows[y][o + 2];
          a = rows[y][o + 3];
        } else {
          o = x * 3;
          r = rows[y][o];
          g = rows[y][o + 1];
          b = rows[y][o + 2];
        }
        if (r + g + b < 24) a = 0;
        var af = a / 255;
        var di = (y * width + x) * 3;
        rgb[di] = Math.round(r * af + bg[0] * (1 - af));
        rgb[di + 1] = Math.round(g * af + bg[1] * (1 - af));
        rgb[di + 2] = Math.round(b * af + bg[2] * (1 - af));
      }
    }
    var maxW = 280;
    var tw = width;
    var th = height;
    if (tw > maxW) {
      th = Math.max(1, Math.round(height * maxW / width));
      tw = maxW;
    }
    var scaled = new Uint8Array(tw * th * 3);
    for (y = 0; y < th; y++) {
      var sy = Math.min(height - 1, Math.floor(y * height / th));
      for (x = 0; x < tw; x++) {
        var sx = Math.min(width - 1, Math.floor(x * width / tw));
        var si = (sy * width + sx) * 3;
        var dj = (y * tw + x) * 3;
        scaled[dj] = rgb[si];
        scaled[dj + 1] = rgb[si + 1];
        scaled[dj + 2] = rgb[si + 2];
      }
    }
    return { w: tw, h: th, rgb: scaled };
  }

  function brandHead(doc, title, subtitle) {
    var y = 16;
    if (doc.logoImage) {
      var lw = 128;
      var lh = doc.paintLogo((A4W - lw) / 2, y, lw);
      y += lh + 4;
    }
    doc.fill(0.3, 0.16, 0.08);
    y += doc.text(title, 36, y, 16, { maxWidth: A4W - 72, align: "center" });
    if (subtitle) {
      doc.fill(0.45, 0.28, 0.12);
      y += doc.text(subtitle, 36, y, 10, { maxWidth: A4W - 72, align: "center" });
    }
    y += 4;
    doc.stroke(0.85, 0.7, 0.35);
    doc.line(48, y, A4W - 48, y, 1.3);
    return y + 12;
  }

  function drawProblems(doc, problems, y, withAnswers, bottom) {
    bottom = bottom || (A4H - 36);
    var cols = 2;
    var gap = 8;
    var rows = Math.ceil(problems.length / cols);
    var avail = Math.max(12, bottom - y);
    var rowH = Math.min(64, avail / rows);
    var size = rowH >= 32 ? 14 : rowH >= 24 ? 12 : 10;
    var colW = (A4W - 72 - gap) / cols;
    var i = 0;
    for (var r = 0; r < rows; r++) {
      for (var col = 0; col < cols && i < problems.length; col++, i++) {
        var p = problems[i];
        var x = 36 + col * (colW + gap);
        var yy = y + r * rowH;
        var label;
        if (withAnswers) label = p.a + " × " + p.b + " = " + p.answer;
        else if (p.mode === "factor") label = p.a + " × ____ = " + p.answer;
        else label = p.a + " × " + p.b + " = ____";
        var boxH = Math.max(12, rowH - 4);
        doc.fill(1, 0.98, 0.94);
        doc.rect(x, yy, colW, boxH, "f");
        doc.stroke(0.85, 0.7, 0.35);
        doc.rect(x, yy, colW, boxH, "S");
        var nSize = size >= 13 ? 8 : 7;
        var badge = nSize * 2.15;
        var numText = String(i + 1);
        var cx = x + 5 + badge / 2;
        var cy = yy + boxH / 2;
        doc.fill(1, 0.831, 0.302);
        doc.disk(cx, cy, badge / 2);
        doc.fill(0.3, 0.16, 0.08);
        var nw = doc.widthOf(numText, nSize);
        doc.text(numText, cx - nw / 2, cy - nSize * 0.72, nSize, { maxWidth: nw + 1 });
        doc.text(label, x + badge + 10, yy + (boxH - size) / 2, size, { maxWidth: colW - badge - 16 });
      }
    }
    return y + rows * rowH;
  }

  async function worksheetPdf(fontBytes, options) {
    var font = parseFont(fontBytes);
    var doc = new PdfDoc(font);
    if (options.logo) doc.logoImage = await prepareLogo(options.logo);
    doc.addPage();
    var title = options.title || "Çarpım Tablosu Çalışma Kâğıdı";
    var y = brandHead(doc, title);
    var problems = options.problems || buildProblems(options);
    var answerRoom = options.answerKey ? 36 : 0;
    drawProblems(doc, problems, y, false, A4H - 36 - answerRoom);
    if (options.answerKey) {
      var bits = problems.map(function (p, n) { return (n + 1) + ". " + p.answer; });
      doc.fill(0.45, 0.28, 0.12);
      doc.text("Cevaplar: " + bits.join("   "), 36, A4H - 34 - answerRoom, 8, { maxWidth: A4W - 72 });
    }
    doc.footer();
    return doc.build(title);
  }

  function drawGrid(doc, opts) {
    var n = 10;
    var top = opts.top || 150;
    var size = Math.min(42, (A4H - 56 - top) / (n + 1));
    var originX = (A4W - (n + 1) * size) / 2;
    var originY = top;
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
          doc.text(label, x, y + size * 0.28, header ? 11 : 10, { maxWidth: size, align: "center" });
        }
      }
    }
    return originY + (n + 1) * size;
  }

  async function libraryPdf(fontBytes, kind, logoBytes) {
    var font = parseFont(fontBytes);
    var logo = logoBytes ? await prepareLogo(logoBytes) : null;
    var doc = new PdfDoc(font);
    doc.logoImage = logo;
    doc.addPage();
    if (kind === "poster-color" || kind === "poster-bw") {
      var color = kind === "poster-color";
      var yHead = brandHead(doc, "Çarpım Tablosu 1'den 10'a", "Sınıf posteri");
      var gridBottom = drawGrid(doc, { products: true, color: color, top: yHead });
      doc.fill(0.3, 0.16, 0.08);
      doc.text("Satır ile sütunun kesiştiği kutu, o iki sayının çarpımıdır.", 36, gridBottom + 10, 11, { maxWidth: A4W - 72, align: "center" });
      doc.footer();
      return doc.build("Çarpım Tablosu Posteri");
    }
    if (kind === "blank") {
      var yBlank = brandHead(doc, "Boş Çarpım Tablosu", "Çarpımları sen yaz");
      drawGrid(doc, { products: false, color: true, top: yBlank });
      doc.footer();
      return doc.build("Boş Çarpım Tablosu");
    }
    if (kind === "facts") {
      var yFacts = brandHead(doc, "1'den 10'a Çarpım Tabloları", "Bütün işlemler tek sayfada");
      var colW = (A4W - 72 - 12) / 2;
      var rowH = (A4H - 40 - yFacts) / 5;
      for (var a = 1; a <= 10; a++) {
        var col = (a - 1) % 2;
        var row = Math.floor((a - 1) / 2);
        var x = 36 + col * (colW + 12);
        var yy = yFacts + row * rowH;
        doc.fill(1, 0.83, 0.3);
        doc.rect(x, yy, colW, 16, "f");
        doc.fill(0.3, 0.16, 0.08);
        doc.text(a + " çarpım tablosu", x + 6, yy + 2, 10, { maxWidth: colW - 12 });
        for (var b = 1; b <= 10; b++) {
          var innerCol = (b - 1) % 2;
          var innerRow = Math.floor((b - 1) / 2);
          doc.text(a + " × " + b + " = " + (a * b), x + 8 + innerCol * (colW / 2), yy + 22 + innerRow * 13, 9, { maxWidth: colW / 2 - 10 });
        }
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
        logo: logoBytes,
        answerKey: false
      });
    }
    if (kind === "mixed") {
      return worksheetPdf(fontBytes, {
        title: "Karışık Çarpma Alıştırmaları",
        tables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        count: 24,
        format: "result",
        shuffle: true,
        seed: 42,
        logo: logoBytes,
        answerKey: false
      });
    }
    if (kind === "cards") {
      var yCards = brandHead(doc, "Çarpım Kartları", "Kesik çizgiden kes. Cevap altta.");
      var pairs = [[2, 5], [3, 4], [4, 7], [5, 6], [5, 8], [6, 7], [6, 9], [7, 8], [8, 4], [8, 9], [9, 6], [10, 7]];
      var cols = 3;
      var rows = 4;
      var gap = 8;
      var cardW = (A4W - 72 - gap * (cols - 1)) / cols;
      var cardH = (A4H - 40 - yCards - gap * (rows - 1)) / rows;
      pairs.forEach(function (pair, i) {
        var c = i % cols;
        var r = Math.floor(i / cols);
        var x = 36 + c * (cardW + gap);
        var yy = yCards + r * (cardH + gap);
        doc.fill(1, 0.98, 0.94);
        doc.rect(x, yy, cardW, cardH, "f");
        doc.stroke(0.55, 0.35, 0.16);
        doc.op("[3 2] 0 d");
        doc.rect(x, yy, cardW, cardH, "S");
        doc.op("[] 0 d");
        doc.fill(0.3, 0.16, 0.08);
        doc.text(pair[0] + " × " + pair[1], x + 6, yy + cardH * 0.22, 16, { maxWidth: cardW - 12, align: "center" });
        doc.fill(0.85, 0.3, 0.15);
        doc.text(String(pair[0] * pair[1]), x + 6, yy + cardH * 0.58, 13, { maxWidth: cardW - 12, align: "center" });
      });
      doc.footer();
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
        logo: logoBytes,
        answerKey: false
      });
    }
    throw new Error("Bilinmeyen PDF türü: " + kind);
  }

  function drawCards(doc, facts, answers, startY) {
    var cols = 2;
    var rows = 4;
    var gap = 10;
    var top = startY || 72;
    if (!answers) brandHead(doc, "Çarpım Kartları", "Kesik çizgiden kes. Cevaplar dosyanın devamında.", false);
    var cardW = (A4W - 72 - gap) / cols;
    var cardH = (A4H - top - 48 - gap * (rows - 1)) / rows;
    var per = cols * rows;
    for (var i = 0; i < facts.length; i++) {
      if (i > 0 && i % per === 0) {
        doc.footer();
        doc.addPage();
        if (!answers) brandHead(doc, "Çarpım Kartları", "Devam", false);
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

  async function answerSheet(fontBytes, title, problems, logoBytes) {
    var font = parseFont(fontBytes);
    var doc = new PdfDoc(font);
    if (logoBytes) doc.logoImage = await prepareLogo(logoBytes);
    doc.addPage();
    var y = brandHead(doc, title, "Cevap anahtarı");
    var shown = problems.map(function (p) {
      return { a: p.a, b: p.b, mode: "result", answer: p.answer };
    });
    drawProblems(doc, shown, y, true);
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
