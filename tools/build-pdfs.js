const fs = require("fs");
const path = require("path");
const pdf = require("../assets/pdf.js");

const root = path.join(__dirname, "..");
const font = fs.readFileSync(path.join(root, "assets/fonts/NotoSans-Regular.ttf"));
const logo = fs.readFileSync(path.join(root, "assets/img/logo.png"));
const outDir = path.join(root, "pdf");
fs.mkdirSync(outDir, { recursive: true });

const jobs = [
  ["poster-color", "renkli-carpim-tablosu-posteri.pdf"],
  ["poster-bw", "siyah-beyaz-carpim-tablosu.pdf"],
  ["blank", "bos-carpim-tablosu.pdf"],
  ["facts", "carpim-tablolari-1-10.pdf"],
  ["mixed", "karisik-carpma-alistirmalari.pdf"],
  ["cards", "carpim-kartlari.pdf"],
  ["test", "carpim-tablosu-testi.pdf"]
];
for (let n = 1; n <= 10; n++) jobs.push(["sheet-" + n, "carpim-tablosu-" + n + "-calisma.pdf"]);

(async function () {
  for (const job of jobs) {
    const bytes = await pdf.libraryPdf(font, job[0], logo);
    if (!bytes || bytes[0] !== 0x25) throw new Error("PDF bozuk: " + job[1]);
    const pages = Buffer.from(bytes).toString("latin1").match(/\/Count (\d+)/);
    if (!pages || pages[1] !== "1") throw new Error(job[1] + " tek sayfa değil");
    fs.writeFileSync(path.join(outDir, job[1]), bytes);
    console.log(job[1], bytes.length);
  }
  const stray = path.join(outDir, "_test.pdf");
  if (fs.existsSync(stray)) fs.unlinkSync(stray);
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
