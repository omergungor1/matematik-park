const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const errors = [];
function bad(msg) { errors.push(msg); }

const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(function (m) { return m[1]; });
if (locs.length < 20) bad("sitemap kısa: " + locs.length);
const titles = new Map();
const descriptions = new Map();

function fileFor(urlPath) {
  if (urlPath === "/") return path.join(root, "index.html");
  const clean = urlPath.replace(/\/$/, "");
  const asFile = path.join(root, clean);
  if (fs.existsSync(asFile) && fs.statSync(asFile).isFile()) return asFile;
  return path.join(root, clean.replace(/^\//, ""), "index.html");
}

locs.forEach(function (loc) {
  const url = new URL(loc);
  if (url.pathname.includes("/play/")) bad("sitemap oyun kabuğunu içeriyor: " + url.pathname);
  const file = fileFor(url.pathname);
  if (!fs.existsSync(file)) {
    bad("sitemap dosyası yok: " + url.pathname);
    return;
  }
  const html = fs.readFileSync(file, "utf8");
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  const desc = (html.match(/name="description" content="([^"]*)"/) || [])[1];
  const canonical = (html.match(/rel="canonical" href="([^"]*)"/) || [])[1];
  const h1 = html.match(/<h1>/g) || [];
  if (!title) bad("başlık yok: " + url.pathname);
  if (titles.has(title)) bad("yinelenen başlık: " + title);
  titles.set(title, url.pathname);
  if (!desc || desc.length < 40) bad("açıklama zayıf: " + url.pathname);
  if (descriptions.has(desc)) bad("yinelenen açıklama: " + url.pathname);
  descriptions.set(desc, url.pathname);
  if (h1.length !== 1) bad("H1 sayısı " + h1.length + ": " + url.pathname);
  if (canonical !== loc) bad("canonical " + canonical + " != " + loc);
  var oldHost = ["math", "alley", "game.com"].join("");
  if (html.toLowerCase().includes(oldHost)) bad("eski alan adı: " + url.pathname);
  if (html.includes('href="#"')) bad("boş bağlantı: " + url.pathname);
  const row = /<th scope="row">(\d+) × (\d+)<\/th><td class="ans">(\d+)<\/td>/g;
  let m;
  while ((m = row.exec(html))) {
    if (Number(m[1]) * Number(m[2]) !== Number(m[3])) bad("yanlış işlem " + m[0]);
  }
  const cell = /<td data-a="(\d+)" data-b="(\d+)">(\d+)<\/td>/g;
  while ((m = cell.exec(html))) {
    if (Number(m[1]) * Number(m[2]) !== Number(m[3])) bad("ızgara " + m[0]);
  }
  const hrefs = html.match(/href="(\/[^"]*)"/g) || [];
  hrefs.forEach(function (raw) {
    const href = raw.slice(6, -1).split("#")[0].split("?")[0];
    if (!href || href === "/") return;
    const target = fileFor(href);
    if (!fs.existsSync(target)) bad("kırık bağlantı " + href + " ← " + url.pathname);
  });
});

const pdfDir = path.join(root, "pdf");
const pdfs = fs.readdirSync(pdfDir).filter(function (name) { return name.endsWith(".pdf"); });
if (pdfs.length < 18) bad("PDF sayısı az: " + pdfs.length);
pdfs.forEach(function (name) {
  const buf = fs.readFileSync(path.join(pdfDir, name));
  if (buf.slice(0, 5).toString() !== "%PDF-") bad("geçersiz pdf: " + name);
});

const robots = fs.readFileSync(path.join(root, "robots.txt"), "utf8");
if (!robots.includes("Sitemap:")) bad("robots sitemap yok");
if (!robots.includes("Disallow: /play/game/")) bad("oyun kabuğu robots'ta yok");

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("tamam", locs.length, "sayfa,", pdfs.length, "pdf");
