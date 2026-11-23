(function () {
  var form = document.getElementById("sheet-form");
  if (!form || !window.MpPdf) return;
  var status = document.getElementById("sheet-status");
  var button = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var tables = [].slice.call(form.querySelectorAll('input[name="tablo"]:checked')).map(function (el) {
      return Number(el.value);
    });
    if (!tables.length) {
      status.textContent = "En az bir çarpım tablosu seç.";
      return;
    }
    var count = Number(form.querySelector('[name="adet"]').value);
    if ([10, 20, 50, 100].indexOf(count) < 0) {
      status.textContent = "Soru sayısı 10, 20, 50 veya 100 olmalı.";
      return;
    }
    var format = form.querySelector('[name="bicim"]').value;
    if (["result", "factor", "mixed"].indexOf(format) < 0) format = "result";
    button.disabled = true;
    status.textContent = "PDF hazırlanıyor…";
    var script = document.querySelector('script[src*="assets/pdf.js"]');
    var root = script ? script.src.replace(/assets\/pdf\.js.*$/, "") : "/";
    fetch(root + "assets/fonts/NotoSans-Regular.ttf")
      .then(function (res) {
        if (!res.ok) throw new Error("font");
        return res.arrayBuffer();
      })
      .then(function (buf) {
        return window.MpPdf.worksheetPdf(new Uint8Array(buf), {
          title: "Çarpım Tablosu Çalışma Kâğıdı",
          tables: tables,
          count: count,
          format: format,
          shuffle: form.querySelector('[name="karisik"]').checked,
          seed: (Date.now() ^ (Math.floor(Math.random() * 1e9))) >>> 0,
          colorful: form.querySelector('[name="renk"]:checked').value === "renkli",
          answerKey: form.querySelector('[name="cevap"]').checked
        });
      })
      .then(function (bytes) {
        var blob = new Blob([bytes], { type: "application/pdf" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "carpim-tablosu-calisma-kagidi.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
        status.textContent = "PDF indirildi. Öğrenci adı kâğıdın üzerinde boş bırakıldı; siteye yazılmaz.";
        if (window.mpEvent) {
          window.mpEvent("worksheet_generated", {
            worksheet_type: format,
            multiplication_table: tables.join(","),
            source_page: location.pathname
          });
          window.mpEvent("pdf_download", {
            worksheet_type: "calisma-kagidi-olusturucu",
            source_page: location.pathname
          });
        }
      })
      .catch(function () {
        status.textContent = "PDF oluşturulamadı. Hazır dosyalar çarpım tablosu PDF sayfasında.";
      })
      .then(function () { button.disabled = false; });
  });
})();
