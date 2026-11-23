var fs = require("fs");
var path = require("path");

var LOCAL_FILE = path.join(__dirname, "..", "data", "bekleme-listesi.json");

function readBody(req) {
  return new Promise(function (resolve, reject) {
    var chunks = [];
    req.on("data", function (chunk) { chunks.push(chunk); });
    req.on("end", function () { resolve(Buffer.concat(chunks).toString("utf8")); });
    req.on("error", reject);
  });
}

function validEmail(email) {
  return typeof email === "string" && email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function remember(list, entry) {
  var key = entry.email;
  var found = list.some(function (row) { return row && row.email === key; });
  if (!found) list.push(entry);
  return { duplicate: found, list: list };
}

function saveLocal(entry) {
  fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
  var list = [];
  if (fs.existsSync(LOCAL_FILE)) {
    try { list = JSON.parse(fs.readFileSync(LOCAL_FILE, "utf8")); } catch (err) { list = []; }
  }
  if (!Array.isArray(list)) list = [];
  var result = remember(list, entry);
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(result.list, null, 2));
  return { duplicate: result.duplicate };
}

async function saveBlob(entry) {
  var id = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  var pathname = "bekleme/" + id + ".json";
  var put = await fetch("https://vercel.com/api/blob/?pathname=" + encodeURIComponent(pathname), {
    method: "PUT",
    headers: {
      authorization: "Bearer " + process.env.BLOB_READ_WRITE_TOKEN,
      "x-api-version": "12",
      "x-content-type": "application/json",
      "x-vercel-blob-access": "private"
    },
    body: JSON.stringify(entry)
  });
  if (!put.ok) throw new Error("blob");
  return { duplicate: false };
}

module.exports = async function handler(req, res) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Yalnızca kayıt isteği kabul edilir." });
    return;
  }
  var raw = {};
  if (req.body && typeof req.body === "object") raw = req.body;
  else if (typeof req.body === "string" && req.body) {
    try { raw = JSON.parse(req.body); } catch (err) { raw = {}; }
  } else {
    try { raw = JSON.parse(await readBody(req) || "{}"); } catch (err) { raw = {}; }
  }
  if (raw.company) {
    res.status(200).json({ ok: true });
    return;
  }
  var email = String(raw.email || "").trim().toLowerCase();
  if (!validEmail(email)) {
    res.status(400).json({ ok: false, error: "Geçerli bir e-posta yaz." });
    return;
  }
  if (raw.adult !== true && raw.adult !== "1" && raw.adult !== "on") {
    res.status(400).json({ ok: false, error: "Liste yetişkinler içindir." });
    return;
  }
  var entry = {
    email: email,
    source: String(raw.source || "").slice(0, 80),
    at: new Date().toISOString()
  };
  try {
    var saved;
    if (process.env.BLOB_READ_WRITE_TOKEN) saved = await saveBlob(entry);
    else if (!process.env.VERCEL) saved = saveLocal(entry);
    else {
      res.status(503).json({ ok: false, error: "Liste kaydı henüz bağlı değil." });
      return;
    }
    res.status(200).json({ ok: true, duplicate: !!saved.duplicate });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Kayıt şu an alınamadı. Biraz sonra yeniden dene." });
  }
};
