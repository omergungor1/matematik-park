const fs = require("fs");
const path = require("path");
const MpPdf = require("../assets/pdf.js");

const root = path.join(__dirname, "..");
const config = Function("window", fs.readFileSync(path.join(root, "assets/site-config.js"), "utf8") + "\nreturn window.MP_CONFIG;")({});
const site = config.siteUrl.replace(/\/$/, "");

const GAMES = [
  ["claw", "Pens", "Doğru cevap pensiyi ödülle hizalar.", "ClawOpen.png"],
  ["fishing", "Çarpan avı", "İşlemi tamamlayan balığı yakala.", "FishingFish.png"],
  ["knockout", "Nakavt", "Sola ya da sağa yumruk at.", "PropBoxer.png"],
  ["train", "Çarpım treni", "Vagonları doğru sonuçlarla doldur.", "TrainEngineIcon.png"],
  ["safe", "Kasayı aç", "Şifreyi hesapla ve yaz.", "SafeClosed.png"],
  ["gumball", "Sakız", "Eksik sayılı sakızı seç.", "GumballMachine.png"],
  ["duckPrize", "Ördek ödülü", "Doğru cevabı taşıyan ördeği yakala.", "DuckRing.png"],
  ["fireworks", "Havai fişek", "Doğru fişeği patlayana kadar basılı tut.", "FireworksShell.png"],
  ["candyCount", "Şeker say", "Satır ile sütunu çarp.", "CandyWrap.png"],
  ["cardTrick", "Kart numarası", "Karıştırmayı izle, doğru karta dokun.", "CardBack.png"],
  ["flappy", "Kanat çırp", "Doğru cevapların arasından geç.", "FlappyBirdDown.png"],
  ["stampRush", "Paket ayır", "Doğru paketi gönder, yanlışı ayır.", "ItemParcel.png"],
  ["messages", "Mesajlar", "Yazılan tutarı hesapla.", "MessagesIcon.png"],
  ["roadTrain", "Yol treni", "Römorkları doğru sonuçlarla doldur.", "TruckCabIcon.png"]
];

const NUMBERS = [
  { n: 1, slug: "1-ler", name: "1'ler",
    lead: "1 ile çarpmak sayıyı olduğu gibi bırakır. Bu tablo, çarpma işaretini sakin bir yerden tanımak içindir.",
    pattern: "1 × n her zaman n eder. İşaret değişse de miktar değişmez.",
    repeated: "1 + 1 + 1 = 3, yani 1 × 3 = 3. Topladığın 1'lerin sayısı sonuçtur.",
    tips: ["Cevabı arama: çarptığın sayı zaten sonuçtur.", "1'den 10'a bir tur söyle, sonra hemen oyuna geç."],
    hard: "Zor işlem yok. Amaç, × işaretini güvenle okumak.",
    example: "Bir kutuda 1 kalem var. 8 kutuda 8 kalem vardır: 1 × 8 = 8." },
  { n: 2, slug: "2-ler", name: "2'ler",
    lead: "2'ler çarpım tablosu çift sayılardır. Her sonuç, sayının kendisiyle toplamıdır.",
    pattern: "2 × n = n + n. Sonuçlar 2, 4, 6, 8 diye ikişer gider.",
    repeated: "2 + 2 + 2 + 2 = 8, bu da 2 × 4 = 8 demektir.",
    tips: ["Sayıyı kendine ekle.", "Son basamak hep çifttir: 0, 2, 4, 6 veya 8."],
    hard: "2 × 7 = 14 ve 2 × 8 = 16 en çok karışanlardır; 7 + 7 ve 8 + 8 diye kontrol et.",
    example: "İki ayakkabı bir çift. 6 çift, 12 ayakkabı: 2 × 6 = 12." },
  { n: 3, slug: "3-ler", name: "3'ler",
    lead: "3'ler, üçer ritmi olan tablodur. Sayarken 3, 6, 9, 12 diye zıplarsın.",
    pattern: "3'ün katlarında rakamlar toplamı yine 3'ün katıdır. 3 × 8 = 24 ve 2 + 4 = 6.",
    repeated: "3 + 3 + 3 + 3 + 3 = 15, yani 3 × 5 = 15.",
    tips: ["Üçer say: 3, 6, 9, 12, 15, 18, 21, 24, 27, 30.", "Emin değilsen rakamları topla; 3, 6 veya 9 çıkmıyorsa sonuç 3'ün katı değildir."],
    hard: "3 × 7 = 21 ve 3 × 8 = 24 yan yana durur. 21'in üç fazlası 24'tür.",
    example: "Bir tabakta 3 kurabiye var. 4 tabak, 12 kurabiye: 3 × 4 = 12." },
  { n: 4, slug: "4-ler", name: "4'ler",
    lead: "4'ler, 2'lerin bir kez daha ikiye katlanmış halidir. Önce 2'yi biliyorsan 4 yakındır.",
    pattern: "4 × n = (2 × n) × 2. Önce iki katını al, sonra onu yine ikiye katla.",
    repeated: "4 + 4 + 4 = 12, yani 4 × 3 = 12.",
    tips: ["4 × 6 için 6 + 6 = 12, 12 + 12 = 24.", "Çift sayıların dünyasındasın: 4, 8, 12, 16, 20, 24, 28, 32, 36, 40."],
    hard: "4 × 7 = 28 ve 4 × 8 = 32 sık karışır. 7'nin iki katı 14, onun iki katı 28'dir.",
    example: "Bir arabanın 4 tekeri var. 5 arabada 20 teker vardır: 4 × 5 = 20." },
  { n: 5, slug: "5-ler", name: "5'ler",
    lead: "5'ler çarpım tablosunda sonuç ya 0 ya da 5 ile biter. Saate ve parmaklara benzer.",
    pattern: "5 × çift sayı 0 ile biter. 5 × tek sayı 5 ile biter.",
    repeated: "5 + 5 + 5 + 5 = 20, yani 5 × 4 = 20.",
    tips: ["5 × 1 = 5, 5 × 2 = 10, 5 × 3 = 15 diye bir aşağı bir yukarı oyna.", "Yarım onluk diye de düşünebilirsin: 5 × 6, 10 × 6'nın yarısıdır, 30."],
    hard: "5 × 7 = 35 ve 5 × 8 = 40. Biri 5 ile, öbürü 0 ile biter.",
    example: "Bir elde 5 parmak var. 2 elde 10 parmak: 5 × 2 = 10." },
  { n: 6, slug: "6-lar", name: "6'lar",
    lead: "6'lar, bildiğin 5'lerin üzerine bir tur daha eklenmiş tablodur.",
    pattern: "6 × n = (5 × n) + n. Önce 5'i kullan, sonra sayının kendisini ekle.",
    repeated: "6 + 6 + 6 = 18, yani 6 × 3 = 18.",
    tips: ["6 × 4 = 20 + 4 = 24, çünkü 5 × 4 = 20.", "Çift çarpanlarda sonuç çift sayıdır; 6 zaten çifttir."],
    hard: "6 × 7 = 42 ve 6 × 8 = 48 bu tablonun eşikleridir. 42'nin altı fazlası 48'dir.",
    example: "Bir kutuda 6 yumurta var. 3 kutu, 18 yumurta: 6 × 3 = 18." },
  { n: 7, slug: "7-ler", name: "7'ler",
    lead: "7'ler çarpım tablosunun kolay bir kısayolu yoktur. Komşu işlemden yürümek işe yarar.",
    pattern: "7 × n = 7 × (n − 1) + 7. Bildiğin sonucun üzerine 7 ekle.",
    repeated: "7 + 7 + 7 = 21, yani 7 × 3 = 21.",
    tips: ["7 × 5 = 35 sağlam bir duraktır. Oradan 7 × 6 = 42, 7 × 7 = 49.", "7 × 8 = 56 için 7 × 7 = 49, artı bir 7 daha."],
    hard: "7 × 8 = 56 ve 7 × 6 = 42 en çok yeniden bakılan işlemlerdir. İkisini yan yana yazıp tekrar et.",
    example: "Bir hafta 7 gündür. 4 hafta 28 gün: 7 × 4 = 28." },
  { n: 8, slug: "8-ler", name: "8'ler",
    lead: "8'ler, 10'a yakın olduğu için eksiltme yoluyla bulunabilir.",
    pattern: "8 × n = (10 × n) − (2 × n). Önce sona sıfır ekle, sonra iki katını çıkar.",
    repeated: "8 + 8 + 8 = 24, yani 8 × 3 = 24. İstersen 4'ü iki kez ikiye katlayarak da gidebilirsin.",
    tips: ["8 × 6: 60 − 12 = 48.", "8 × 7: 70 − 14 = 56."],
    hard: "8 × 8 = 64 kare sayıdır. 8 × 9 = 72 için 64'ün üzerine 8 ekle.",
    example: "Bir ahtapotun 8 kolu olsa, 3 ahtapotta 24 kol sayarsın: 8 × 3 = 24." },
  { n: 9, slug: "9-lar", name: "9'lar",
    lead: "9'lar, 10'dan bir eksikmiş gibi davranır. Parmak kontrolü de 1'den 10'a kadar tutar.",
    pattern: "9 × n = (10 × n) − n. Sona sıfır ekle, sonra sayının kendisini çıkar.",
    repeated: "9 + 9 + 9 = 27, yani 9 × 3 = 27. 9'un katlarında rakamlar toplamı 9'dur: 2 + 7 = 9.",
    tips: ["Parmak: 9 × 4 için 4. parmağı kapat. Solda 3, sağda 6 kalır: 36.", "9 × 7 = 70 − 7 = 63. 6 + 3 = 9, kontrol tamam."],
    hard: "9 × 6 = 54 ve 9 × 8 = 72. İkisi de rakam toplamı 9 olan sonuçlardır.",
    example: "9 × 2 = 18. İki tane 9, 10 + 10 eksi 2'dir." },
  { n: 10, slug: "10-lar", name: "10'lar",
    lead: "10'lar çarpım tablosunda sayının sonuna bir sıfır gelir. Onluk düzenin kendisidir.",
    pattern: "10 × n, n sayısının sağına 0 yazmaktır. 10 × 7 = 70.",
    repeated: "10 + 10 + 10 = 30, yani 10 × 3 = 30.",
    tips: ["Önce bu tabloyu sağlamlaştır, sonra 5'lerin onun yarısı olduğunu gör.", "Sıfır, 'hiç' demek değildir; burada 'bir onluk daha' demektir."],
    hard: "10 × 10 = 100. İki sıfır, iki tane 10 olduğundandır.",
    example: "Bir deste 10 kalem. 6 deste 60 kalem: 10 × 6 = 60." }
];

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function isUrl(u) { return /^https:\/\/\S+$/.test(u || ""); }
function strip(html) { return String(html).replace(/<[^>]+>/g, ""); }

function waitlistCta(source, label) {
  return '<a class="btn btn-play js-waitlist" data-source="' + esc(source) + '" href="/uygulama/">' + esc(label || "Uygulama çıkınca haber ver") + "</a>";
}
function playIcon() {
  return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 5.5v13l11-6.5z"/></svg>';
}
function phoneIcon() {
  return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="17.5" r="1" fill="currentColor"/></svg>';
}
function storeBadge(source) {
  return '<a class="store-badge js-waitlist" data-source="' + esc(source) + '" href="/uygulama/">' + phoneIcon() + "<span><small>Mobil uygulama</small><b>Ücretsiz indir</b></span></a>";
}
function sheetIcon() {
  return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M7 3.5h7l5 5V20.5H7z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M14 3.5V8.5h5M9.5 13h7M9.5 17h5"/></svg>';
}
function resourceCard(href, title, text) {
  return '<a class="resource-card" href="' + href + '"><span class="mark">' + sheetIcon() + "</span><h3>" + esc(title) + "</h3><p>" + esc(text) + '</p><span class="go">İncele</span></a>';
}

const NAV = [
  ["/", "Ana Sayfa"],
  ["/carpim-tablosu/", "Çarpım Tablosu"],
  ["/carpim-tablosu-oyunlari/", "Oyunlar"],
  ["/carpim-tablosu-pdf/", "Ücretsiz PDF"],
  ["/ogretmenler/", "Öğretmenler"],
  ["/uygulama/", "Uygulamayı İndir"]
];

function layout(spec) {
  const canonical = site + spec.path;
  const nav = NAV.map(function (item) {
    const current = spec.nav === item[0] ? ' aria-current="page"' : "";
    var wait = item[0] === "/uygulama/" ? ' class="js-waitlist" data-source="menu"' : "";
    return '<a href="' + item[0] + '"' + current + wait + ">" + item[1] + "</a>";
  }).join("");
  const crumbs = (spec.crumbs || []).map(function (c, i, arr) {
    if (i === arr.length - 1) return "<span>" + esc(c.name) + "</span>";
    return '<a href="' + c.href + '">' + esc(c.name) + "</a>";
  }).join(" / ");
  const ld = spec.jsonld || [];
  if (spec.crumbs && spec.crumbs.length) {
    ld.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: spec.crumbs.map(function (c, i) {
        return { "@type": "ListItem", position: i + 1, name: c.name, item: site + c.href };
      })
    });
  }
  const scripts = (spec.scripts || []).map(function (src) {
    return '<script src="' + src + '" defer></script>';
  }).join("");
  const gsc = config.gscVerification
    ? '<meta name="google-site-verification" content="' + esc(config.gscVerification) + '">'
    : "";
  const gtm = /^GTM-[A-Z0-9]+$/.test(config.gtmId || "")
    ? '<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=' + esc(config.gtmId) + '" height="0" width="0" style="display:none;visibility:hidden" title="Google Tag Manager"></iframe></noscript>'
    : "";
  return "<!DOCTYPE html>\n<html lang=\"tr\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>" + esc(spec.title) + "</title>\n<meta name=\"description\" content=\"" + esc(spec.description) + "\">\n<link rel=\"canonical\" href=\"" + canonical + "\">\n<meta name=\"robots\" content=\"" + (spec.robots || "index,follow") + "\">\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:locale\" content=\"tr_TR\">\n<meta property=\"og:site_name\" content=\"MatematikPark\">\n<meta property=\"og:title\" content=\"" + esc(spec.title) + "\">\n<meta property=\"og:description\" content=\"" + esc(spec.description) + "\">\n<meta property=\"og:url\" content=\"" + canonical + "\">\n<meta property=\"og:image\" content=\"" + site + "/assets/img/logo.png\">\n<meta property=\"og:image:width\" content=\"666\">\n<meta property=\"og:image:height\" content=\"375\">\n<meta name=\"twitter:card\" content=\"summary\">\n<link rel=\"icon\" href=\"/favicon.ico\" sizes=\"32x32\">\n<link rel=\"icon\" type=\"image/png\" href=\"/assets/img/favicon-32.png\" sizes=\"32x32\">\n<link rel=\"apple-touch-icon\" href=\"/assets/img/apple-touch-icon.png\">\n" + gsc + "\n<link rel=\"stylesheet\" href=\"/assets/site.css\">\n" + ld.map(function (obj) {
    return '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, "\\u003c") + "</script>";
  }).join("\n") + "\n</head>\n<body>\n" + gtm + "\n<a class=\"skip\" href=\"#icerik\">İçeriğe geç</a>\n<header class=\"site-header\"><div class=\"bar\">\n<a class=\"logo\" href=\"/\" aria-label=\"MatematikPark ana sayfa\"><img class=\"brand-logo\" src=\"/assets/img/logo.png\" alt=\"\" width=\"666\" height=\"375\"></a>\n<nav id=\"site-nav\" aria-label=\"Ana menü\">" + nav + "</nav>\n<a class=\"store-badge head-cta js-waitlist\" data-source=\"menu\" href=\"/uygulama/\">" + phoneIcon() + "<span><small>Mağazadan</small><b>Telefona indir</b></span></a>\n<button class=\"nav-toggle\" type=\"button\" aria-expanded=\"false\" aria-controls=\"site-nav\" aria-label=\"Menü\">☰</button>\n</div></header>\n<main id=\"icerik\">\n" + (crumbs ? '<nav class="crumbs wrap" aria-label="Sayfa yolu">' + crumbs + "</nav>" : "") + "\n" + spec.body + "\n</main>\n" + footer() + "\n<script src=\"/assets/site-config.js\"></script>\n<script src=\"/assets/analytics.js\"></script>\n<script src=\"/assets/site.js\" defer></script>\n" + scripts + "\n</body>\n</html>\n";
}

function footer() {
  const col = function (title, links) {
    return "<div><b>" + title + "</b><ul>" + links.map(function (l) {
      var wait = l[0] === "/uygulama/" ? ' class="js-waitlist" data-source="alt-menu"' : "";
      return '<li><a href="' + l[0] + '"' + wait + ">" + l[1] + "</a></li>";
    }).join("") + "</ul></div>";
  };
  return '<footer class="site-footer"><div class="cols">' +
    col("Öğren", [
      ["/carpim-tablosu/", "Çarpım Tablosu"],
      ["/carpim-tablosu-oyunlari/", "Çarpım Tablosu Oyunları"],
      ["/carpim-tablosu-testi/", "Çarpım Tablosu Testi"],
      ["/carpim-tablosu-ezberleme/", "Çarpım Tablosu Ezberleme"],
      ["/carpim-tablosu-pdf/", "Çarpım Tablosu PDF"]
    ]) +
    col("Sınıflar", NUMBERS.map(function (n) {
      return ["/carpim-tablosu/" + n.slug + "/", n.name + " çarpım tablosu"];
    })) +
    col("Site", [
      ["/ogretmenler/", "Öğretmenler"],
      ["/ogretmenler/calisma-kagidi-olusturucu/", "Çalışma kâğıdı oluşturucu"],
      ["/uygulama/", "Uygulama bekleme listesi"],
      ["/hakkimizda/", "Hakkımızda"],
      ["/iletisim/", "İletişim"]
    ]) +
    col("Kurallar", [
      ["/gizlilik-politikasi/", "Gizlilik Politikası"],
      ["/kullanim-kosullari/", "Kullanım Koşulları"]
    ]) +
    "</div><div class=\"fine\">MatematikPark web sitesindeki çarpım tablosu oyunları ve PDF dosyaları ücretsizdir. Mobil uygulama henüz yayında değildir. © 2026 MatematikPark.</div></footer>";
}

function faqBlock(items) {
  return '<section class="wrap-narrow"><h2>Sık sorulan sorular</h2><div class="faq">' + items.map(function (item) {
    return "<details><summary>" + esc(item.q) + "</summary><p>" + item.a + "</p></details>";
  }).join("") + "</div></section>";
}
function faqLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(function (item) {
      return { "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: strip(item.a) } };
    })
  };
}
function tiles() {
  return '<div class="grid grid-tables">' + NUMBERS.map(function (n) {
    return '<a class="table-tile" href="/carpim-tablosu/' + n.slug + '/"><span class="big">' + n.n + "×</span><small>" + esc(n.name) + " çarpım tablosu</small></a>";
  }).join("") + "</div>";
}
function factsTable(n) {
  let rows = "";
  for (let b = 1; b <= 10; b++) {
    rows += "<tr><th scope=\"row\">" + n + " × " + b + "</th><td class=\"ans\">" + (n * b) + "</td></tr>";
  }
  return '<table class="times-table"><tbody>' + rows + "</tbody></table>";
}
function gameMount(table) {
  const lock = table ? ' data-table="' + table + '"' : "";
  return '<div id="game-mount" data-src="/play/game/index.html" data-title="MatematikPark çarpım tablosu oyunu"' + lock + '>' +
    '<div class="game-shell"><div class="game-frame">' +
    '<button type="button" class="game-poster" style="background-image:url(\'/assets/img/LaunchBackground.png\')">' +
    '<img class="poster-logo" src="/assets/img/logo.png" alt="" width="666" height="375"><span class="poster-btn">Oyunu Başlat</span></button>' +
    "</div></div></div>";
}
function gridHtml() {
  let head = '<tr><th scope="col">×</th>';
  for (let i = 1; i <= 10; i++) head += '<th scope="col">' + i + "</th>";
  head += "</tr>";
  let body = "";
  for (let a = 1; a <= 10; a++) {
    body += '<tr><th scope="row">' + a + "</th>";
    for (let b = 1; b <= 10; b++) {
      body += '<td data-a="' + a + '" data-b="' + b + '" tabindex="0">' + (a * b) + "</td>";
    }
    body += "</tr>";
  }
  return '<div class="chart-scroll"><table class="mult-chart" id="mult-grid"><thead>' + head + "</thead><tbody>" + body + '</tbody></table></div><p id="grid-live" aria-live="polite">Bir hücre seç. Seçilen işlem burada yazılır.</p>';
}

const homeFaq = [
  { q: "Çarpım tablosu nasıl kolay öğrenilir?", a: "Önce 1, 2, 5 ve 10 ile başla. Sonra 3 ve 4, en sonda 6, 7, 8 ve 9. Her oturum kısa olsun: beş ile on dakika, her gün. Tabloyu sessizce okumak yetmez; soruyu görünce cevabı söylemek gerekir." },
  { q: "Çarpım tablosu oyunları ücretsiz mi?", a: "Evet. Bu sitedeki çarpım tablosu oyunları, testler ve PDF dosyaları ücretsizdir. Hesap veya ödeme istenmez. Mobil uygulama henüz yayında değildir; haber listesine e-posta bırakılabilir." },
  { q: "Çarpım tablosu kaçıncı sınıfta öğrenilir?", a: "Türkiye'de çarpma ve çarpım tablosu genellikle 2. sınıfta başlar, 3. sınıfta daha akıcı kullanılır. Okul programı değişebilir; sınıf öğretmeninin sırası esastır." },
  { q: "Çarpım tablosunu öğrenmek için hangi oyunlar oynanabilir?", a: "Sitede pens, çarpan avı, nakavt, çarpım treni, kasa, sakız, ördek ödülü ve başka lunapark oyunları var. Hepsi çarpma sorusu sorar. İstersen tek bir tabloyu seçip yalnız onu çalışabilirsin." }
];

const indexed = [];
function writePage(spec) {
  const file = path.join(root, spec.out);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, layout(spec));
  if (spec.robots !== "noindex,follow") indexed.push(spec);
}

function homeBody() {
  const games = GAMES.map(function (g) {
    return '<article class="game-card"><img src="/assets/img/' + g[3] + '" alt="" width="74" height="74" loading="lazy"><b>' + esc(g[1]) + "</b><small>" + esc(g[2]) + "</small></article>";
  }).join("");
  return `
<section class="hero"><div class="wrap">
<img class="brand-logo brand-logo-hero" src="/assets/img/logo.png" alt="MatematikPark" width="666" height="375">
<p class="kicker">Ücretsiz çarpım tablosu</p>
<h1>Çarpım Tablosunu Oyun Oynayarak Öğren!</h1>
<p class="sub">Eğlenceli matematik oyunları, interaktif çarpım tabloları ve ücretsiz çalışma kâğıtları MatematikPark'ta!</p>
<div class="btn-row">
<a class="btn btn-play" href="/carpim-tablosu-oyunlari/">Ücretsiz Oyna ${playIcon()}</a>
${storeBadge("anasayfa")}
</div></div></section>
<div class="marquee-band" id="game-marquee" aria-hidden="true"></div>
<section class="wrap"><h2>Çarpım tablosu oyunları</h2>
<p class="section-intro">Aşağıdaki kartlar sitede oynanan mini oyunlardır. Turda hangisinin geleceği oyunun içinde belirlenir.</p>
<div class="grid grid-games">${games}</div>
<p class="more-row"><a class="btn btn-secondary" href="/carpim-tablosu-oyunlari/">${playIcon()} Tüm çarpım tablosu oyunları</a></p></section>
<section class="app-band"><div class="wrap"><h2>MatematikPark telefonunda da seninle</h2>
<p>Webdeki oyunlar ücretsizdir ve hesap istemez. Mobil uygulama henüz mağazada değildir; düğme haber listesini açar.</p>
<div class="shots">
<img src="/assets/img/screen-1.webp" alt="Çarpım sorusu soran pens oyunu ekranı" width="240" height="519" loading="lazy">
<img src="/assets/img/screen-2d.webp" alt="Ördek ödülü, şeker sayma ve kasa ekranları" width="240" height="519" loading="lazy">
<img src="/assets/img/screen-3.webp" alt="Tur sonunda açılan peluş ödül" width="240" height="519" loading="lazy">
</div>
<div class="btn-row">${storeBadge("anasayfa-ekran")}</div></div></section>
<section class="wrap"><h2>Çarpım tablosu: 1'den 10'a</h2>
<p>İstediğin sayının sayfasına git. Her sayfada tablo, örnek ve kısa alıştırma var.</p>
${tiles()}</section>
<section class="wrap learn-band"><h2>Tabloyu öğren, kâğıda dök</h2>
<p>Oyundan sonra tabloyu okuyabilir veya aynı çalışmayı PDF olarak indirebilirsin.</p>
<div class="btn-row">
<a class="btn btn-secondary" href="/carpim-tablosu/">Çarpım Tablosunu Öğren</a>
<a class="btn btn-secondary" href="/carpim-tablosu-pdf/">Ücretsiz PDF İndir</a>
</div></section>
<section class="wrap"><h2>Öğretmenler İçin Ücretsiz Çarpım Tablosu Etkinlikleri</h2>
<div class="resource-grid">
${resourceCard("/carpim-tablosu-pdf/#poster", "Çarpım posteri", "Renkli ve siyah-beyaz 1'den 10'a poster.")}
${resourceCard("/carpim-tablosu-pdf/#calisma", "Çalışma kâğıtları", "Sayıya özel ve karışık alıştırmalar.")}
${resourceCard("/carpim-tablosu-pdf/#bos", "Boş çarpım tablosu", "Öğrencinin kendisinin doldurduğu ızgara.")}
${resourceCard("/carpim-tablosu-pdf/#kartlar", "Çarpım kartları", "Kesilebilir soru kartları ve cevap yüzü.")}
</div>
<p><a class="btn btn-play" href="/ogretmenler/">Ücretsiz Materyalleri İncele</a></p></section>
<section class="wrap"><h2>Neden oyunla çalışılır?</h2>
<div class="steps-row">
<div class="step-card"><b>Oyunla öğrenme</b><p>Soru, oyunun hareketine bağlıdır. Pens, balık ya da tren doğru cevapla ilerler.</p></div>
<div class="step-card"><b>İnteraktif tekrar</b><p>Tabloya dokununca işlem ve sonuç yazılır. Testte doğru ve yanlış ayrıca söylenir.</p></div>
<div class="step-card"><b>Ücretsiz içerik</b><p>Oyun, test, ezber kartı ve PDF için ödeme veya kayıt yoktur.</p></div>
<div class="step-card"><b>Yazdırılabilir materyal</b><p>Öğretmen A4 kâğıt, poster ve kendi seçtiği çalışma kâğıdını indirebilir.</p></div>
</div></section>
${faqBlock(homeFaq)}`;
}

function gamesBody() {
  const picks = '<div class="picker" role="group" aria-label="Çarpım tablosu seç">' +
    '<button type="button" data-tables="" aria-pressed="true">Karışık</button>' +
    NUMBERS.map(function (n) {
      return '<button type="button" data-tables="' + n.n + '">' + n.n + "</button>";
    }).join("") + "</div>";
  const nudge = '<aside id="app-nudge" class="nudge" hidden><h2>Ebeveynler için</h2><p>Oyun turu bitti. Webdeki oyun ücretsiz kalır. Mobil uygulama henüz yayında değil; çıkınca haber listesine yazılabilir.</p><div class="btn-row">' + waitlistCta("oyunlar") + '</div><button type="button" id="app-nudge-close">Kapat</button></aside>';
  const faq = [
    { q: "Çarpım tablosu oyunu nasıl oynanır?", a: "Oyunu Başlat'a dokun. Bir çarpma sorusu gelir. Mini oyuna göre doğru cevaba dokunur, yumruk atar, balığı seçer veya sayıyı yazarsın. Doğru cevap oyunu ilerletir. Yanlış cevapta bir can gider. Tur bitince puan görünür." },
    { q: "Tek bir tabloyu seçebilir miyim?", a: "Evet. Oyunun üstündeki 1–10 düğmeleri soruların bir çarpanını o sayıda kilitler. Karışık, motorun kendi seçtiği tablolara döner." },
    { q: "Ses nasıl kapanır?", a: "Oyun içindeki duraklat düğmesinden SES ve MÜZİK anahtarlarını kapatabilirsin. Tarayıcı, sesi ilk dokunuştan sonra açar." }
  ];
  return `
<section class="wrap"><h1>Ücretsiz Çarpım Tablosu Oyunları</h1>
<p class="section-intro">Kayıt yok. Oyun tarayıcıda açılır. İstersen önce bir çarpım tablosu seç. Mini oyun her turda kendiliğinden gelir.</p>
${gameMount()}
${picks}
<p class="game-note">Mini oyun tur boyunca kendiliğinden değişir. Puan, can ve yeniden oyna oyun ekranındadır.</p>
${nudge}
</section>
<section class="wrap prose"><h2>Çarpım Tablosu Oyunu Nasıl Oynanır?</h2>
<ol>
<li>Oyunu Başlat'a dokun. Oyun tam ekran açılır ve müzik başlar. Yükleme bitince tur kendiliğinden başlar.</li>
<li>Gelen çarpma sorusunu cevapla. Pens, ördek ve balıkta doğru nesneyi seçersin. Kasada sayıyı yazarsın. Nakavtta sola veya sağa yumruk atarsın.</li>
<li>Doğru cevap ilerletir. Yanlış cevap bir can götürür ve doğru işlem ekranda kalır.</li>
<li>Tur sonunda puanı görürsün. Oyun bitince Yeniden Oyna ile baştan başlarsın.</li>
<li>Duraklat menüsünde SES ve MÜZİK vardır. İkisini ayrı kapatabilirsin.</li>
</ol>
<h2>Çarpım Tablosu Oyunlarıyla Neler Öğrenebilirsin?</h2>
<p>Oyunlar 1'den 10'a çarpma işlemini tekrar ettirir. Amaç, soruyu görünce sonucu hatırlamaktır. Oyun tek başına bir sınıf programının yerini tutmaz; kısa bir tekrar aracıdır.</p>
<h2>Hangi Çarpım Tablosuyla Başlamak İstersin?</h2>
${tiles()}
<h2>Çarpım Tablosunu Kolay Öğrenme İpuçları</h2>
<ul>
<li>1, 2, 5 ve 10 ile başla. Bunlar örüntüsü görünür tablolardır.</li>
<li>Yanlış yaptığın işlemi bir kez daha, hemen ardından sor.</li>
<li>Günde bir kısa tur, arada bir uzun turdan daha çok işe yarar.</li>
</ul>
<h2>Ücretsiz Çarpım Tablosu Çalışma Kâğıtları</h2>
<p>Ekran dışında da çalışmak için <a href="/carpim-tablosu-pdf/">çarpım tablosu PDF</a> kütüphanesine bak. Poster, boş tablo ve test var.</p>
</section>
${faqBlock(faq)}`;
}

function hubBody() {
  const faq = [
    { q: "Çarpım tablosu nedir?", a: "Çarpım tablosu, 1'den 10'a sayıların birbirleriyle çarpımlarını gösteren listedir. Çarpma, aynı sayıyı birkaç kez toplamanın kısa yazımıdır." },
    { q: "Tabloyu ezberlemek şart mı?", a: "Anlamadan ezber çabuk unutulur. Önce tekrarlı toplamayı gör, sonra sık kullanılan işlemleri hatırlayana kadar kısa kısa tekrarla." }
  ];
  return `
<section class="wrap"><h1>Çarpım Tablosu: 1'den 10'a Öğren ve Oyna</h1>
<p>Çarpma, tekrarlı toplamadır. 4 × 3, 4 + 4 + 4 demektir ve 12 eder. Aşağıdaki ızgarada satır ile sütunun kesiştiği kutu o çarpımdır.</p>
${gridHtml()}
<h2>Çarpım tablosu oyunu</h2>
<p>Sorular 1'den 10'a karışık gelir. Mini oyun her turda kendiliğinden seçilir.</p>
${gameMount()}
<h2>Sayı sayı çarpım tablosu</h2>
${tiles()}
<h2>Çarpma ne işe yarar?</h2>
<div class="prose">
<p>3 paket ve her pakette 4 kalem varsa kalemleri tek tek sayabilirsin. 4 + 4 + 4 = 12. Aynı işi 3 × 4 = 12 diye yazarsın. Birinci sayı grup sayısı, ikinci sayı gruptaki miktar olabilir; 4 × 3 de 12 eder.</p>
<p>Örüntüler işi kısaltır. 10 ile çarpmak sona sıfır ekler. 5 ile çarpmak 0 veya 5 ile bitirir. 9 ile çarpmak, 10 katından sayının kendisini çıkarmaktır. 7'de böyle düz bir kısayol yoktur; komşu sonuçtan 7 ekleyerek gidersin.</p>
</div>
<h2>Kısa alıştırma</h2>
<p>Üç seçenekten birini seç. Doğru ve yanlış yazıyla da söylenir.</p>
<div class="quiz" data-tables="1-10"></div>
<h2>Devam etmek için</h2>
<ul>
<li><a href="/carpim-tablosu-oyunlari/">Çarpım tablosu oyunları</a></li>
<li><a href="/carpim-tablosu-testi/">Çarpım tablosu testi</a></li>
<li><a href="/carpim-tablosu-ezberleme/">Ezberleme yöntemleri</a></li>
<li><a href="/carpim-tablosu-pdf/">Yazdırılabilir PDF'ler</a></li>
</ul>
</section>
${faqBlock(faq)}`;
}

function numberBody(info) {
  const prev = NUMBERS.find(function (n) { return n.n === info.n - 1; });
  const next = NUMBERS.find(function (n) { return n.n === info.n + 1; });
  const related = [prev, next].filter(Boolean).map(function (n) {
    return '<a href="/carpim-tablosu/' + n.slug + '/">' + esc(n.name) + " çarpım tablosu</a>";
  }).join(" · ");
  return `
<section class="wrap">
<h1>${esc(info.name)} Çarpım Tablosu</h1>
<p>${esc(info.lead)}</p>
${factsTable(info.n)}
<h2>${esc(info.name)} ile oyna</h2>
<p>Sorular yalnız ${info.n} çarpım tablosundan gelir. Mini oyun her turda değişir.</p>
${gameMount(info.n)}
<h2>Görerek öğren</h2>
<p>${esc(info.pattern)}</p>
<p>${esc(info.repeated)}</p>
<p><strong>Örnek.</strong> ${esc(info.example)}</p>
<h2>${esc(info.name)} için ipuçları</h2>
<ul>${info.tips.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("")}</ul>
<p>${esc(info.hard)}</p>
<h2>Bu tablodan sorular</h2>
<div class="quiz" data-tables="${info.n}"></div>
<h2>Yazdır ve komşu tablolar</h2>
<p><a href="/carpim-tablosu-pdf/#tablo-${info.n}">${esc(info.name)} çalışma kâğıdını indir</a></p>
<p>${related}</p>
<p><a href="/carpim-tablosu/">Tüm çarpım tablosu</a> · <a href="/carpim-tablosu-testi/">Test</a> · <a href="/carpim-tablosu-ezberleme/">Ezberleme</a></p>
</section>`;
}

const pdfItems = [
  ["poster", "renkli-carpim-tablosu-posteri.pdf", "Renkli çarpım tablosu posteri", "1'den 10'a sonuçları dolu A4 poster. Tek sayfa.", "poster-color"],
  ["poster", "siyah-beyaz-carpim-tablosu.pdf", "Siyah-beyaz çarpım tablosu", "Aynı poster, renk kullanmadan. Tek sayfa.", "poster-bw"],
  ["bos", "bos-carpim-tablosu.pdf", "Boş çarpım tablosu", "Başlıklar durur, çarpımları öğrenci yazar. Tek sayfa.", "blank"],
  ["calisma", "carpim-tablolari-1-10.pdf", "1'den 10'a tablolar", "Her sayının 1'den 10'a işlemleri tek sayfada.", "facts"],
  ["calisma", "karisik-carpma-alistirmalari.pdf", "Karışık çarpma alıştırmaları", "24 karışık soru, tek sayfa.", "mixed"],
  ["kartlar", "carpim-kartlari.pdf", "Çarpım kartları", "12 kesilebilir kart. Cevap kartın altındadır.", "cards"],
  ["calisma", "carpim-tablosu-testi.pdf", "Yazdırılabilir çarpma testi", "20 soruluk test, tek sayfa.", "test"]
];

function paperPreview(body) {
  return '<span class="pdf-sheet"><span class="pdf-sheet-logo"><img src="/assets/img/logo.png" alt=""></span><span class="pdf-sheet-body">' + body + '</span><span class="pdf-sheet-foot">matematikpark.com</span></span>';
}
function gridMini(products, color) {
  var html = '<span class="mini-grid' + (color ? " is-color" : "") + '">';
  for (var r = 0; r <= 10; r++) {
    for (var c = 0; c <= 10; c++) {
      var t = "";
      var hd = r === 0 || c === 0;
      if (r === 0 && c === 0) t = "×";
      else if (r === 0) t = String(c);
      else if (c === 0) t = String(r);
      else if (products) t = String(r * c);
      html += '<i class="' + (hd ? "hd" : "") + '">' + t + "</i>";
    }
  }
  return html + "</span>";
}
function probMini(problems, answers) {
  return '<span class="mini-probs">' + problems.map(function (p, i) {
    var label = answers ? p.a + " × " + p.b + " = " + p.answer : p.mode === "factor" ? p.a + " × __ = " + p.answer : p.a + " × " + p.b + " = __";
    return '<span><b class="qno">' + (i + 1) + "</b> " + label + "</span>";
  }).join("") + "</span>";
}
function factsMini() {
  var html = '<span class="mini-facts">';
  for (var a = 1; a <= 10; a++) {
    var bits = [];
    for (var b = 1; b <= 10; b++) bits.push(a + "×" + b + "=" + (a * b));
    html += "<span><b>" + a + "</b> " + bits.join(" ") + "</span>";
  }
  return html + "</span>";
}
function cardsMini() {
  var pairs = [[2, 5], [3, 4], [4, 7], [5, 6], [5, 8], [6, 7], [6, 9], [7, 8], [8, 4], [8, 9], [9, 6], [10, 7]];
  return '<span class="mini-cards">' + pairs.map(function (pair) {
    return "<span><b>" + pair[0] + " × " + pair[1] + "</b><small>" + (pair[0] * pair[1]) + "</small></span>";
  }).join("") + "</span>";
}
function previewFor(kind, n) {
  if (kind === "poster-color") return gridMini(true, true);
  if (kind === "poster-bw") return gridMini(true, false);
  if (kind === "blank") return gridMini(false, true);
  if (kind === "facts") return factsMini();
  if (kind === "cards") return cardsMini();
  if (kind === "mixed") return probMini(MpPdf.buildProblems({ tables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], count: 24, format: "result", shuffle: true, seed: 42 }), false);
  if (kind === "test") return probMini(MpPdf.buildProblems({ tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], count: 20, format: "result", shuffle: true, seed: 77 }), false);
  return probMini(MpPdf.buildProblems({ tables: [n], count: 20, format: "mixed", shuffle: true, seed: 1000 + n }), false);
}
function pdfCard(id, file, title, blurb, inner) {
  return '<article class="pdf-card"' + (id ? ' id="' + id + '"' : "") + ">" +
    '<button type="button" class="pdf-shot" aria-label="' + esc(title) + ' önizlemesi">' + paperPreview(inner) + "</button>" +
    "<h3>" + esc(title) + "</h3><p>" + esc(blurb) + "</p>" +
    '<div class="pdf-actions"><button type="button" class="btn btn-secondary pdf-open">Önizle</button>' +
    '<a class="btn btn-play" href="/pdf/' + file + '" download data-pdf="' + esc(file) + '">PDF indir</a></div></article>';
}

function pdfBody() {
  const seen = {};
  const blocks = pdfItems.map(function (item) {
    const id = seen[item[0]] ? "" : (seen[item[0]] = item[0]);
    return pdfCard(id, item[1], item[2], item[3], previewFor(item[4]));
  }).join("");
  const per = NUMBERS.map(function (n) {
    const file = "carpim-tablosu-" + n.n + "-calisma.pdf";
    return pdfCard("tablo-" + n.n, file, n.name + " çalışma kâğıdı", "20 soru, yalnız " + n.n + " çarpım tablosu. Tek sayfa.", previewFor("sheet", n.n));
  }).join("");
  return `
<section class="wrap pdf-page"><p class="kicker">Ücretsiz A4</p>
<h1>Ücretsiz Çarpım Tablosu PDF ve Çalışma Kâğıtları</h1>
<p class="section-intro">Her kâğıt tek sayfadır. Üstte logo, altta matematikpark.com yazar. Küçük görünüme dokun, büyük önizlemeyi aç, sonra indir.</p>
<div class="pdf-grid">${blocks}</div>
<h2>Sayıya göre çalışma kâğıtları</h2>
<div class="pdf-grid">${per}</div>
<dialog class="pdf-lightbox">
<div class="pdf-lightbox-bar"><b class="pdf-lightbox-title"></b><button type="button" class="pdf-lightbox-close" aria-label="Kapat">✕</button></div>
<div class="pdf-lightbox-stage"></div>
<a class="btn btn-play pdf-lightbox-dl" href="/carpim-tablosu-pdf/" download>PDF indir</a>
</dialog>
</section>
<section class="pdf-cta"><div class="wrap">
<h2>Kendi çalışma kâğıdını oluştur</h2>
<p>Tabloyu ve soru sayısını sen seç. Kâğıt bu cihazda, tek sayfa olarak hazırlanır.</p>
<a class="btn btn-play" href="/ogretmenler/calisma-kagidi-olusturucu/">Çalışma kâğıdı oluştur</a>
</div></section>`;
}

function teacherBody() {
  return `
<section class="wrap"><h1>Öğretmenler İçin Ücretsiz Çarpım Tablosu Materyalleri</h1>
<p>Posterler, çalışma kâğıtları ve tarayıcı oyunu eğitim amacıyla ücretsizdir. Öğrenci hesabı gerekmez. Yeniden satış ve materyali kendi ürünün gibi yayımlamak <a href="/kullanim-kosullari/">kullanım koşullarına</a> bağlıdır.</p>
<div class="resource-grid">
${resourceCard("/carpim-tablosu-pdf/", "Yazdırılabilir kâğıtlar", "Poster, boş tablo, test ve sayıya göre çalışma kâğıdı.")}
${resourceCard("/carpim-tablosu-pdf/#poster", "Sınıf posterleri", "Renkli veya siyah-beyaz 1'den 10'a tablo.")}
${resourceCard("/carpim-tablosu-oyunlari/", "Akıllı tahta oyunu", "Oyun tarayıcıda tam ekran açılır. Kurulum yoktur.")}
${resourceCard("/ogretmenler/calisma-kagidi-olusturucu/", "Çalışma kâğıdı oluşturucu", "Tabloyu ve soru sayısını sen seç, tek sayfa PDF indir.")}
</div>
<h2>Tabloya göre etkinlik</h2>
${tiles()}
<h2>Tahtaya gömmek</h2>
<p>Kendi sayfana şu çerçeveyi ekleyebilirsin. Oyun ücretsiz kalır.</p>
<pre class="callout">&lt;iframe src="${site}/play/game/" title="MatematikPark çarpım tablosu oyunu" style="width:100%;max-width:420px;aspect-ratio:390/780;border:0"&gt;&lt;/iframe&gt;</pre>
</section>`;
}

function generatorBody() {
  const checks = NUMBERS.map(function (n) {
    return choice("checkbox", "tablo", n.n, String(n.n), n.n <= 5, false);
  }).join("");
  const counts = [["10", "10 soru", false], ["20", "20 soru", true]].map(function (row) {
    return choice("radio", "adet", row[0], row[1], row[2], true);
  }).join("");
  const modes = [["result", "Sonuç boş", true], ["factor", "Çarpan boş", false], ["mixed", "Karışık", false]].map(function (row) {
    return choice("radio", "bicim", row[0], row[1], row[2], true);
  }).join("");
  return `
<section class="wrap sheet-maker"><p class="kicker">Öğretmen</p>
<h1>Çalışma Kâğıdı Oluşturucu</h1>
<p class="section-intro">Seçtiklerin bu cihazda PDF'e dönüşür. Öğrenci adı, sınıf ve tarih kâğıtta boş satırdır; siteye yazılmaz.</p>
<form id="sheet-form" class="sheet-form">
<fieldset><legend>Çarpım tabloları</legend><div class="chip-row">${checks}</div></fieldset>
<div class="sheet-split">
<fieldset><legend>Soru sayısı</legend><div class="chip-row">${counts}</div></fieldset>
<fieldset><legend>Biçim</legend><div class="chip-row">${modes}</div></fieldset>
</div>
<fieldset><legend>Ek seçenekler</legend><div class="chip-row">
${choice("checkbox", "karisik", "1", "Soruları karıştır", true, true)}
${choice("checkbox", "cevap", "1", "Cevapları alta yaz", false, true)}
${choice("radio", "renk", "sb", "Sade", true, true)}
${choice("radio", "renk", "renkli", "Renkli başlık", false, true)}
</div></fieldset>
<button class="btn btn-play" type="submit">PDF oluştur ve indir</button>
<p id="sheet-status" role="status"></p>
</form>
<p class="sheet-library"><a class="btn btn-secondary" href="/carpim-tablosu-pdf/">Hazır PDF kütüphanesi</a></p>
</section>`;
}

function choice(type, name, value, label, checked, wide) {
  return '<label class="choice' + (wide ? " choice-wide" : "") + '"><input type="' + type + '" name="' + name + '" value="' + value + '"' + (checked ? " checked" : "") + "><span>" + label + "</span></label>";
}
function testBody() {
  const checks = NUMBERS.map(function (n) {
    return choice("checkbox", "tablo", n.n, String(n.n), true, false);
  }).join("");
  const counts = [["10", "10", false], ["20", "20", true], ["50", "50", false]].map(function (row) {
    return choice("radio", "adet", row[0], row[1], row[2], true);
  }).join("");
  const modes = [["choice", "Seçenekli", true], ["typed", "Yazarak", false]].map(function (row) {
    return choice("radio", "mod", row[0], row[1], row[2], true);
  }).join("");
  const restartIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M20 12a8 8 0 1 1-2.3-5.7M20 4v6h-6"/></svg>';
  return `
<section class="wrap" id="test-app"><h1>Çarpım Tablosu Testi</h1>
<p class="section-intro">Tabloyu ve soru sayısını seç. Cevabı ya seçeneklerden işaretle ya da yaz. Bitince her sorunun doğru sonucu listelenir. En iyi sonuç bu tarayıcıda saklanır; adın istenmez.</p>
<form class="test-setup">
<p class="test-error" role="alert" hidden></p>
<fieldset><legend>Tablolar</legend><div class="test-options">${checks}</div></fieldset>
<div class="test-split">
<fieldset><legend>Soru sayısı</legend><div class="test-options">${counts}</div></fieldset>
<fieldset><legend>Cevap biçimi</legend><div class="test-options">${modes}</div></fieldset>
</div>
<div class="test-actions">
<button class="btn btn-play" type="submit">Testi başlat</button>
<a class="btn btn-secondary" href="/carpim-tablosu-pdf/#calisma">Aynı çalışmayı kâğıda dök</a>
</div>
</form>
<div class="test-play" hidden>
<div class="test-play-bar">
<p class="test-progress"></p>
<button type="button" class="test-restart" aria-label="Testi yeniden başlat">${restartIcon}</button>
</div>
<div class="test-stage">
<p class="test-q"></p>
<div class="test-opts"></div>
<div class="test-typed" hidden>
<label>Cevabın <input class="test-input" inputmode="numeric" autocomplete="off"></label>
<button type="button" class="test-check">Kontrol et</button>
</div>
<p class="test-feedback" aria-live="polite"></p>
<button type="button" class="test-next" hidden>Sonraki soru</button>
</div>
<div class="test-confirm" hidden role="alertdialog" aria-labelledby="test-confirm-title">
<p id="test-confirm-title">Testi baştan başlatmak istiyor musun? Bu turdaki cevapların silinir.</p>
<div class="btn-row">
<button type="button" class="btn btn-play test-confirm-yes">Evet, baştan başlat</button>
<button type="button" class="btn btn-secondary test-confirm-no">Vazgeç</button>
</div>
</div>
</div>
<div class="test-results" hidden></div>
</section>`;
}

function memoryBody() {
  const cards = [
    [6, 7, 42], [6, 8, 48], [7, 8, 56], [7, 9, 63], [8, 8, 64], [8, 9, 72], [9, 6, 54], [4, 7, 28]
  ].map(function (c) {
    return '<button type="button" class="card-flip" aria-pressed="false"><span class="front">' + c[0] + " × " + c[1] + '</span><span class="back">' + c[2] + "</span></button>";
  }).join("");
  return `
<section class="wrap prose"><h1>Çarpım Tablosu Ezberleme Yöntemleri</h1>
<p>Ezber, işlemi görünce sonucu söyleyebilmektir. Önce örüntüyü gör, sonra kısa turlarla hatırla. Bu sayfa bir hız vaadi vermez; yöntemleri gösterir.</p>
<h2>Sayı örüntüleri</h2>
<ul>
<li>2'ler ikişer sayar. 5'ler 0 ve 5 ile biter. 10'lar sona 0 ekler.</li>
<li>9 × n = 10 × n − n. 4 × n, sayının iki katının iki katıdır.</li>
<li>6 × n = 5 × n + n. 8 × n = 10 × n − 2 × n.</li>
</ul>
<h2>Tekrarlı toplama</h2>
<p>7 × 3, üç tane 7'dir: 7 + 7 + 7 = 21. Grup değişince sonuç değişmez: 3 × 7 de 21'dir. Takıldığın işlemi bir kez toplama diye yaz, sonra yeniden çarpma diye oku.</p>
<h2>Zor işlemler</h2>
<p>6 × 7 = 42, 7 × 8 = 56, 8 × 8 = 64, 9 × 6 = 54. Bunları komşusundan üret: 7 × 8 = 7 × 7 + 7 = 49 + 7.</p>
<div class="card-grid">${cards}</div>
<p class="fine-note">Karta dokununca cevap görünür. Renk tek başına doğru veya yanlış demek değildir; sayı cevaptır.</p>
<h2>Kısa tur</h2>
<div class="quiz" data-tables="6,7,8,9"></div>
<h2>Tablolar ve oyun</h2>
${tiles()}
<p><a class="btn btn-play" href="/carpim-tablosu-oyunlari/">Oyunda pekiştir</a></p>
</section>`;
}

function appBody() {
  return `
<section class="wrap app-page"><h1>Mobil oyun yapım aşamasında</h1>
<p class="section-intro">Mobil oyunumuz yapım aşamasında. Çıkınca haberdar olmak için aşağıya e-postanı yaz.</p>
<form id="waitlist-form" class="waitlist-form">
<label for="waitlist-email">E-posta</label>
<input id="waitlist-email" name="email" type="email" autocomplete="email" required maxlength="120">
<input class="hp" name="company" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">
<input name="source" type="hidden" value="uygulama">
<button class="btn btn-play" type="submit">Uygulama çıkınca haber ver</button>
<p id="waitlist-status" role="status"></p>
</form>
<div class="shots">
<img src="/assets/img/screen-1.webp" alt="Çarpım sorusu soran pens oyunu ekranı" width="240" height="519" loading="lazy">
<img src="/assets/img/screen-2d.webp" alt="Ördek ödülü, şeker sayma ve kasa ekranları" width="240" height="519" loading="lazy">
<img src="/assets/img/screen-3.webp" alt="Tur sonunda açılan peluş ödül" width="240" height="519" loading="lazy">
</div>
<p class="fine-note">Görseller web oyunundandır. İndirme düğmesi bir mağaza açmaz.</p>
</section>`;
}

const pages = [];

pages.push({
  out: "index.html", path: "/", nav: "/",
  title: "MatematikPark | Ücretsiz Matematik ve Çarpım Tablosu Oyunları",
  description: "MatematikPark'ta çarpım tablosunu eğlenceli oyunlarla öğren! Ücretsiz çarpım tablosu oyunları, interaktif alıştırmalar ve yazdırılabilir PDF etkinlikleri.",
  scripts: ["/assets/marquee.js"],
  body: homeBody(),
  jsonld: [
    { "@context": "https://schema.org", "@type": "WebSite", name: "MatematikPark", url: site + "/", inLanguage: "tr-TR" },
    { "@context": "https://schema.org", "@type": "Organization", name: "MatematikPark", url: site + "/", logo: site + "/assets/img/logo.png" },
    faqLd(homeFaq)
  ]
});

pages.push({
  out: "carpim-tablosu-oyunlari/index.html", path: "/carpim-tablosu-oyunlari/", nav: "/carpim-tablosu-oyunlari/",
  title: "Çarpım Tablosu Oyunları – Ücretsiz Çarpma Oyunu Oyna",
  description: "Ücretsiz çarpım tablosu oyunlarıyla matematik öğren! Eğlenceli çarpma oyunlarını online oyna, çarpım tablosunu tekrar et ve bilgilerini geliştir.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Çarpım Tablosu Oyunları", href: "/carpim-tablosu-oyunlari/" }],
  body: gamesBody()
});

pages.push({
  out: "carpim-tablosu/index.html", path: "/carpim-tablosu/", nav: "/carpim-tablosu/",
  title: "Çarpım Tablosu (1'den 10'a) – Öğren, Ezberle ve Oyna",
  description: "1'den 10'a çarpım tablosunu kolayca öğren! İnteraktif tablolar, ücretsiz oyunlar, alıştırmalar ve indirilebilir çarpım tablosu PDF'leri.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Çarpım Tablosu", href: "/carpim-tablosu/" }],
  scripts: ["/assets/learn.js", "/assets/quiz.js"],
  body: hubBody()
});

NUMBERS.forEach(function (info) {
  pages.push({
    out: "carpim-tablosu/" + info.slug + "/index.html",
    path: "/carpim-tablosu/" + info.slug + "/",
    nav: "/carpim-tablosu/",
    title: info.name + " Çarpım Tablosu – Kolay Öğren, Test Et ve Oyna",
    description: info.name + " çarpım tablosu: " + info.lead.slice(0, 90) + " Çizelge, alıştırma ve ücretsiz oyun.",
    crumbs: [
      { name: "Ana Sayfa", href: "/" },
      { name: "Çarpım Tablosu", href: "/carpim-tablosu/" },
      { name: info.name + " çarpım tablosu", href: "/carpim-tablosu/" + info.slug + "/" }
    ],
    scripts: ["/assets/quiz.js"],
    body: numberBody(info)
  });
});

pages.push({
  out: "carpim-tablosu-testi/index.html", path: "/carpim-tablosu-testi/", nav: "",
  title: "Çarpım Tablosu Testi – Ücretsiz Online Çarpma Testi",
  description: "Seçtiğin çarpım tablolarından 10, 20 veya 50 soruluk ücretsiz online çarpma testi çöz. Sonunda doğru cevapları gör.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Çarpım Tablosu Testi", href: "/carpim-tablosu-testi/" }],
  scripts: ["/assets/learn.js"],
  body: testBody()
});

pages.push({
  out: "carpim-tablosu-ezberleme/index.html", path: "/carpim-tablosu-ezberleme/", nav: "",
  title: "Çarpım Tablosu Ezberleme – Kolay Öğrenme Yöntemleri",
  description: "Sayı örüntüleri, tekrarlı toplama ve hafıza kartlarıyla çarpım tablosunu ezberle. Kısa alıştırmalar ve ücretsiz oyunlarla pekiştir.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Çarpım Tablosu Ezberleme", href: "/carpim-tablosu-ezberleme/" }],
  scripts: ["/assets/learn.js", "/assets/quiz.js"],
  body: memoryBody()
});

pages.push({
  out: "carpim-tablosu-pdf/index.html", path: "/carpim-tablosu-pdf/", nav: "/carpim-tablosu-pdf/",
  title: "Çarpım Tablosu PDF – Ücretsiz İndir ve Yazdır",
  description: "Renkli poster, boş tablo, çalışma kâğıdı ve kartlar. Çarpım tablosu PDF dosyalarını ücretsiz indir, A4 yazdır. Kayıt gerekmez.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Çarpım Tablosu PDF", href: "/carpim-tablosu-pdf/" }],
  body: pdfBody()
});

pages.push({
  out: "ogretmenler/index.html", path: "/ogretmenler/", nav: "/ogretmenler/",
  title: "Öğretmenler İçin Ücretsiz Çarpım Tablosu Materyalleri | MatematikPark",
  description: "Öğretmenler için ücretsiz çarpım tablosu posterleri, çalışma kâğıtları, akıllı tahta oyunu ve çalışma kâğıdı oluşturucu.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Öğretmenler", href: "/ogretmenler/" }],
  body: teacherBody()
});

pages.push({
  out: "ogretmenler/calisma-kagidi-olusturucu/index.html",
  path: "/ogretmenler/calisma-kagidi-olusturucu/", nav: "/ogretmenler/",
  title: "Çarpım Tablosu Çalışma Kâğıdı Oluşturucu | MatematikPark",
  description: "1'den 10'a tabloları seç, 10 veya 20 soruluk tek sayfa PDF indir. Hesap gerekmez.",
  crumbs: [
    { name: "Ana Sayfa", href: "/" },
    { name: "Öğretmenler", href: "/ogretmenler/" },
    { name: "Çalışma kâğıdı oluşturucu", href: "/ogretmenler/calisma-kagidi-olusturucu/" }
  ],
  scripts: ["/assets/pdf.js", "/assets/worksheet.js"],
  body: generatorBody()
});

pages.push({
  out: "uygulama/index.html", path: "/uygulama/", nav: "/uygulama/",
  title: "Mobil Oyun Yapım Aşamasında | MatematikPark",
  description: "Mobil oyunumuz yapım aşamasında. Çıkınca haber almak için e-postanı bırak.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Uygulama", href: "/uygulama/" }],
  body: appBody()
});

pages.push({
  out: "hakkimizda/index.html", path: "/hakkimizda/", nav: "",
  title: "Hakkımızda | MatematikPark",
  description: "MatematikPark, ilkokul öğrencileri, ebeveynler ve öğretmenler için ücretsiz çarpım tablosu oyunları ve PDF'ler sunar.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Hakkımızda", href: "/hakkimizda/" }],
  body: `<section class="wrap prose"><h1>Hakkımızda</h1>
<p>MatematikPark, çarpım tablosunu oyun, tablo ve yazdırılabilir kâğıtla çalışan bir eğitim sitesidir. Hedef, ilkokul öğrencisi, yanında duran ebeveyn ve sınıf öğretmenidir.</p>
<p>Sitedeki oyunlar ve PDF'ler ücretsizdir. Mobil uygulama henüz yayında değildir. Haber listesi <a href="/uygulama/">uygulama sayfasındadır</a>.</p>
<p>İçerik 1'den 10'a çarpma üzerine kuruludur. Toplama, çıkarma ve bölme sayfaları şu an yayında değildir.</p>
<p><a href="/carpim-tablosu/">Çarpım tablosuna git</a> veya <a href="/iletisim/">iletişim sayfasına bak</a>.</p>
</section>`
});

pages.push({
  out: "iletisim/index.html", path: "/iletisim/", nav: "",
  title: "İletişim | MatematikPark",
  description: "MatematikPark ile iletişim. Yayınlanmış bir e-posta adresi varsa bu sayfada görünür.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "İletişim", href: "/iletisim/" }],
  body: `<section class="wrap prose"><h1>İletişim</h1>
${config.contactEmail
    ? "<p>E-posta: <a href=\"mailto:" + esc(config.contactEmail) + "\">" + esc(config.contactEmail) + "</a></p>"
    : "<p>Herkese açık bir e-posta adresi henüz tanımlanmadı. Adres <code>assets/site-config.js</code> içindeki contactEmail alanına yazılınca burada görünür.</p>"}
<p>Öğrenci adı, okul veya test cevapları bu site üzerinden toplanmaz. Gizlilik metni: <a href="/gizlilik-politikasi/">Gizlilik Politikası</a>.</p>
</section>`
});

pages.push({
  out: "gizlilik-politikasi/index.html", path: "/gizlilik-politikasi/", nav: "",
  title: "Gizlilik Politikası | MatematikPark",
  description: "MatematikPark hesap istemez. Ziyaret ve oyun olayları ölçülür. Bekleme listesindeki e-posta ayrı tutulur.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Gizlilik Politikası", href: "/gizlilik-politikasi/" }],
  body: `<section class="wrap prose legal"><h1>Gizlilik Politikası</h1>
<p>MatematikPark çocuklar, ebeveynler ve öğretmenler içindir. Hesap açılmaz. Öğrenci adı, okul adı ve test cevapları sunucuya gönderilmez.</p>
<h2>Bu cihazda kalanlar</h2>
<p>Çarpım testi, en iyi sonucu tarayıcının yerel deposunda tutabilir. Çalışma kâğıdındaki ad, sınıf ve tarih boş satırdır; PDF bu cihazda üretilir ve yüklenmez.</p>
<h2>Analitik</h2>
<p>Site, Google Tag Manager kapsayıcısı GTM-5P5GD6QJ ile ziyaret ve kullanım olaylarını ölçer. Olay adları sayfa, oyun başlangıcı, tur numarası, oyun bitişi, yeniden oynama, bekleme listesini açma ve listeye yazılmadır. Bu olaylara e-posta, ad veya verilen cevap yazılmaz.</p>
<h2>Bekleme listesi</h2>
<p>Mobil uygulama yayında değildir. Yetişkinler, uygulama çıkınca haber almak için e-posta bırakabilir. Adres analitik olayına konmaz. Liste, yayındaki sitede Vercel Blob içinde tutulur. İstenmeyen bir adresi silmek için iletişim sayfasındaki yol kullanılır.</p>
<h2>Çerezler</h2>
<p>Ölçüm aracı kendi çerezini yazabilir. Tarayıcı, ses tercihi gibi oyun ayarlarını yerel depoda tutabilir. Bu site kart bilgisi almaz.</p>
</section>`
});

pages.push({
  out: "kullanim-kosullari/index.html", path: "/kullanim-kosullari/", nav: "",
  title: "Kullanım Koşulları | MatematikPark",
  description: "MatematikPark oyunları ve PDF'leri eğitim için ücretsizdir. Mobil uygulama henüz yayında değildir. Yeniden satış için ayrıca izin gerekir.",
  crumbs: [{ name: "Ana Sayfa", href: "/" }, { name: "Kullanım Koşulları", href: "/kullanim-kosullari/" }],
  body: `<section class="wrap prose legal"><h1>Kullanım Koşulları</h1>
<p>Siteyi kullanarak bu koşulları kabul etmiş olursun. Koşullar Türkçe sayfalar içindir.</p>
<h2>Ücretsiz olanlar</h2>
<p>Çarpım tablosu oyunları, test, ezber etkinlikleri ve PDF dosyaları sitede ücretsizdir. Öğretmen kendi sınıfı için kâğıtları yazdırıp çoğaltabilir.</p>
<h2>Mobil uygulama</h2>
<p>Mobil uygulama henüz yayında değildir. İndirme bağlantısı bekleme listesini açar. Web oyunu bu listenin arkasında değildir.</p>
<h2>İzin verilmeyenler</h2>
<p>Oyun kodunu, görselleri veya PDF'leri kendi ürünün gibi satmak, başka sitede kaynak göstermeden yayımlamak yasaktır. MatematikPark markası siteye aittir.</p>
<h2>Eğitim notu</h2>
<p>İçerik sınıf öğretmeninin yerini tutmaz. İşlemler kontrol edilmiştir; yine de bir sayfada hata görürsen iletişim sayfasındaki yol ile bildirebilirsin.</p>
</section>`
});

pages.push({
  out: "404.html", path: "/404.html", nav: "",
  title: "Sayfa bulunamadı | MatematikPark",
  description: "Aradığın sayfa yok. Çarpım tablosu, oyunlar ve PDF kütüphanesine dönebilirsin.",
  robots: "noindex,follow",
  body: `<section class="wrap"><h1>Sayfa bulunamadı</h1>
<p>Bu adres yayında değil. Şunlardan biri işine yarayabilir:</p>
<ul>
<li><a href="/">Ana sayfa</a></li>
<li><a href="/carpim-tablosu/">Çarpım tablosu</a></li>
<li><a href="/carpim-tablosu-oyunlari/">Oyunlar</a></li>
<li><a href="/carpim-tablosu-pdf/">PDF</a></li>
</ul></section>`
});

pages.forEach(writePage);

const redirects = {
  "/play": "/carpim-tablosu-oyunlari/",
  "/play/times-tables": "/carpim-tablosu/",
  "/play/multiplication": "/carpim-tablosu-oyunlari/",
  "/play/1-times-table": "/carpim-tablosu/1-ler/",
  "/play/2-times-table": "/carpim-tablosu/2-ler/",
  "/play/3-times-table": "/carpim-tablosu/3-ler/",
  "/play/4-times-table": "/carpim-tablosu/4-ler/",
  "/play/5-times-table": "/carpim-tablosu/5-ler/",
  "/play/6-times-table": "/carpim-tablosu/6-lar/",
  "/play/7-times-table": "/carpim-tablosu/7-ler/",
  "/play/8-times-table": "/carpim-tablosu/8-ler/",
  "/play/9-times-table": "/carpim-tablosu/9-lar/",
  "/play/10-times-table": "/carpim-tablosu/10-lar/",
  "/play/11-times-table": "/carpim-tablosu/",
  "/play/12-times-table": "/carpim-tablosu/",
  "/worksheets": "/carpim-tablosu-pdf/",
  "/worksheets/multiplication": "/carpim-tablosu-pdf/",
  "/app": "/uygulama/",
  "/best-times-tables-apps": "/uygulama/",
  "/guides": "/carpim-tablosu/",
  "/guides/how-to-learn-times-tables": "/carpim-tablosu-ezberleme/",
  "/guides/multiplication-drills": "/carpim-tablosu-testi/",
  "/guides/multiplication-times-table": "/carpim-tablosu/",
  "/guides/multiplication-games": "/carpim-tablosu-oyunlari/",
  "/guides/times-tables-game-free": "/carpim-tablosu-oyunlari/",
  "/guides/times-table-math-games": "/carpim-tablosu-oyunlari/",
  "/guides/play-math-games": "/carpim-tablosu-oyunlari/",
  "/guides/free-interactive-math-games": "/carpim-tablosu-oyunlari/",
  "/guides/math-games-online-free": "/carpim-tablosu-oyunlari/",
  "/guides/math-online-games-for-kids": "/carpim-tablosu-oyunlari/",
  "/guides/math-games-for-fun": "/carpim-tablosu-oyunlari/"
};

Object.keys(redirects).forEach(function (from) {
  const target = site + redirects[from];
  const file = path.join(root, from.replace(/^\//, ""), "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "<!DOCTYPE html>\n<html lang=\"tr\"><head><meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex\">\n<link rel=\"canonical\" href=\"" + target + "\">\n<meta http-equiv=\"refresh\" content=\"0;url=" + target + "\">\n<title>Yönlendiriliyor…</title>\n<script>location.replace(" + JSON.stringify(target) + ");</script>\n</head><body>\n<p><a href=\"" + target + "\">Devam et</a></p>\n</body></html>\n");
});

const noindexFiles = [
  "worksheets/kindergarten-math/index.html",
  "worksheets/fact-families/index.html",
  "worksheets/by-age/index.html",
  "guides/math-worksheets-for-kindergarten/index.html",
  "guides/math-worksheets-for-fourth-graders/index.html",
  "embed/index.html"
];
noindexFiles.forEach(function (rel) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return;
  let html = fs.readFileSync(file, "utf8");
  if (!/name="robots"/.test(html)) {
    html = html.replace("<head>", '<head><meta name="robots" content="noindex,follow">');
    fs.writeFileSync(file, html);
  }
});

const urls = indexed.map(function (spec) { return site + spec.path; });
const sitemap = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n" +
  urls.map(function (u) { return "  <url><loc>" + u + "</loc></url>"; }).join("\n") + "\n</urlset>\n";
fs.writeFileSync(path.join(root, "sitemap.xml"), sitemap);
fs.writeFileSync(path.join(root, "robots.txt"), "User-agent: *\nAllow: /\nDisallow: /play/game/\n\nSitemap: " + site + "/sitemap.xml\n");

const ht = ["DirectoryIndex index.html", "RewriteEngine On",
  "RewriteCond %{THE_REQUEST} \\s/+(.*/)?index\\.html[\\s?]",
  "RewriteRule ^(.*/)?index\\.html$ /$1 [R=301,L]"];
Object.keys(redirects).forEach(function (from) {
  const srcPath = from.replace(/^\//, "");
  ht.push("RewriteRule ^" + srcPath + "/?$ " + redirects[from] + " [R=301,L]");
});
fs.writeFileSync(path.join(root, ".htaccess"), ht.join("\n") + "\n");

const netlify = Object.keys(redirects).map(function (from) {
  return from + " " + redirects[from] + " 301\n" + from + "/ " + redirects[from] + " 301";
}).join("\n");
fs.writeFileSync(path.join(root, "_redirects"), netlify + "\n");

fs.writeFileSync(path.join(root, "vercel.json"), JSON.stringify({
  redirects: Object.keys(redirects).reduce(function (list, from) {
    list.push({ source: from, destination: redirects[from], permanent: true });
    list.push({ source: from + "/", destination: redirects[from], permanent: true });
    return list;
  }, [])
}, null, 2));

console.log("sayfa", indexed.length);
