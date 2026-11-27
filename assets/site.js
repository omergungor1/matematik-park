(function () {
  var cfg = window.MP_CONFIG || {};

  setupPdfLightbox();

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.textContent = open ? "✕" : "☰";
    });
  }

  var params = new URLSearchParams(location.search);
  if (params.get("kaynak") === "qr" && window.mpEvent) {
    window.mpEvent("qr_visit", { source_page: location.pathname });
  }

  document.addEventListener("click", function (e) {
    var store = e.target.closest && e.target.closest("a.js-store");
    if (store) {
      e.preventDefault();
      var platform = store.getAttribute("data-store") || "app_store";
      var ok = window.confirm("Bu bağlantı uygulama mağazasını açar. Satın alma ebeveyn hesabıyla yapılır. Devam edilsin mi?");
      if (!ok) return;
      if (window.mpEvent) {
        window.mpEvent(platform === "google_play" ? "google_play_click" : "app_store_click", {
          source_page: store.getAttribute("data-source") || location.pathname,
          store_platform: platform
        });
      }
      window.open(store.href, "_blank", "noopener");
      return;
    }
    var playLink = e.target.closest && e.target.closest("a[href]");
    if (playLink && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      var gameSrc = gameSrcFromLink(playLink.getAttribute("href"));
      if (gameSrc) {
        e.preventDefault();
        startParkMusic();
        openParkOverlay(gameSrc);
        return;
      }
    }
    var waitLink = e.target.closest && e.target.closest("a.js-waitlist");
    if (waitLink && window.mpEvent) {
      window.mpEvent("waitlist_open", {
        source_page: waitLink.getAttribute("data-source") || location.pathname
      });
    }
    var pdf = e.target.closest && e.target.closest("a[data-pdf]");
    if (pdf && window.mpEvent) {
      window.mpEvent("pdf_download", {
        worksheet_type: pdf.getAttribute("data-pdf"),
        source_page: location.pathname
      });
    }
  });

  var PARK_TRACKS = [
    "Carrousel de Minuit",
    "Carrousel de Minuit-2",
    "Flea Market Waltz",
    "Flea Market Waltz-2"
  ];
  var parkMusic = null;
  var parkList = [];
  var parkIndex = 0;
  var parkFrame = null;

  function setupPdfLightbox() {
    var dialog = document.querySelector(".pdf-lightbox");
    if (!dialog || !dialog.showModal) return;
    var stage = dialog.querySelector(".pdf-lightbox-stage");
    var title = dialog.querySelector(".pdf-lightbox-title");
    var dl = dialog.querySelector(".pdf-lightbox-dl");
    var close = dialog.querySelector(".pdf-lightbox-close");
    document.addEventListener("click", function (e) {
      var opener = e.target.closest && e.target.closest(".pdf-shot, .pdf-open");
      if (!opener) return;
      var card = opener.closest(".pdf-card");
      if (!card) return;
      var sheet = card.querySelector(".pdf-sheet");
      var heading = card.querySelector("h3");
      var link = card.querySelector("a[data-pdf]");
      stage.innerHTML = "";
      var frame = document.createElement("div");
      frame.className = "pdf-frame";
      if (sheet) frame.appendChild(sheet.cloneNode(true));
      stage.appendChild(frame);
      title.textContent = heading ? heading.textContent : "";
      if (link) {
        dl.href = link.getAttribute("href");
        dl.setAttribute("data-pdf", link.getAttribute("data-pdf") || "");
      }
      dialog.showModal();
    });
    close.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });
  }

  function parkTrackUrl(name) {
    return "/play/game/assets/music/" + encodeURIComponent(name) + ".mp3";
  }
  function playParkIndex() {
    if (!parkMusic || !parkList.length) return;
    parkMusic.src = parkTrackUrl(parkList[parkIndex]);
    var pending = parkMusic.play();
    if (pending && pending.catch) pending.catch(function () {});
  }
  function startParkMusic() {
    try { if (localStorage.getItem("musicMuted") === "1") return; } catch (err) {}
    if (parkMusic && !parkMusic.paused && parkMusic.currentTime > 0) return;
    parkList = PARK_TRACKS.slice();
    for (var i = parkList.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var swap = parkList[i];
      parkList[i] = parkList[j];
      parkList[j] = swap;
    }
    var opener = parkList.indexOf("Carrousel de Minuit");
    if (opener > 0) {
      parkList[opener] = parkList[0];
      parkList[0] = "Carrousel de Minuit";
    }
    parkIndex = 0;
    if (!parkMusic) {
      parkMusic = new Audio();
      parkMusic.volume = 0.45;
      parkMusic.addEventListener("ended", function () {
        parkIndex += 1;
        if (parkIndex >= parkList.length) parkIndex = 0;
        playParkIndex();
      });
    }
    playParkIndex();
  }
  function stopParkMusic() {
    if (!parkMusic) return;
    parkMusic.pause();
  }
  function resumeParkMusic() {
    if (!parkMusic || !parkMusic.src) startParkMusic();
    else if (parkMusic.paused) {
      var pending = parkMusic.play();
      if (pending && pending.catch) pending.catch(function () {});
    }
  }

  var GAME_KINDS = {
    claw: 1, fishing: 1, knockout: 1, train: 1, safe: 1, gumball: 1,
    duckPrize: 1, fireworks: 1, candyCount: 1, cardTrick: 1, flappy: 1,
    stampRush: 1, messages: 1, roadTrain: 1
  };
  var overlay = null;
  var overlaySrc = "";

  function gameSrcFromLink(href) {
    var url;
    try { url = new URL(href, location.href); } catch (err) { return ""; }
    if (url.origin !== location.origin) return "";
    var path = url.pathname.replace(/\/+$/, "") || "/";
    if (path !== "/carpim-tablosu-oyunlari") return "";
    var oyun = url.searchParams.get("oyun") || "";
    var tablo = url.searchParams.get("tablo") || "";
    if (!GAME_KINDS[oyun]) oyun = "";
    if (!/^(10|[1-9])$/.test(tablo)) tablo = "";
    if (!oyun && !tablo) return "";
    var q = [];
    if (tablo) q.push("tables=" + encodeURIComponent(tablo));
    if (oyun) q.push("game=" + encodeURIComponent(oyun));
    return "/play/game/index.html?" + q.join("&");
  }
  function onOverlayKey(e) {
    if (e.key === "Escape") closeParkOverlay();
  }
  function closeParkOverlay() {
    if (!overlay) return;
    stopParkMusic();
    parkFrame = null;
    overlaySrc = "";
    overlay.classList.add("closing");
    var node = overlay;
    overlay = null;
    setTimeout(function () { node.remove(); }, 300);
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onOverlayKey);
  }
  function openParkOverlay(next, title) {
    title = title || "MatematikPark çarpım tablosu oyunu";
    if (overlay) {
      if (overlaySrc === next) return;
      overlaySrc = next;
      if (parkFrame) parkFrame.src = next;
      return;
    }
    overlaySrc = next;
    overlay = document.createElement("div");
    overlay.className = "game-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", title);
    var f = document.createElement("iframe");
    f.allow = "autoplay";
    f.title = title;
    var x = document.createElement("button");
    x.type = "button";
    x.className = "game-overlay-close";
    x.setAttribute("aria-label", "Oyunu kapat");
    x.textContent = "✕";
    x.addEventListener("click", closeParkOverlay);
    overlay.appendChild(f);
    overlay.appendChild(x);
      var dl = document.createElement("a");
      dl.className = "store-badge game-overlay-waitlist js-waitlist";
      dl.href = "/uygulama/";
      dl.setAttribute("data-source", "oyun-ekrani");
      dl.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2"></rect><circle cx="12" cy="17.5" r="1" fill="currentColor"></circle></svg><span><small>Mobil uygulama</small><b>Ücretsiz indir</b></span>';
      overlay.appendChild(dl);
    document.body.appendChild(overlay);
    parkFrame = f;
    f.src = next;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onOverlayKey);
    x.focus();
  }

  window.addEventListener("message", function (e) {
    var data = e.data;
    if (!data || !data.type) return;
    if (!parkFrame || e.source !== parkFrame.contentWindow) return;
    if (data.type === "mp-music") {
      if (data.action === "stop") stopParkMusic();
      else if (data.action === "play") resumeParkMusic();
      return;
    }
    if (data.type !== "mp-analytics") return;
    if (window.mpEvent) window.mpEvent(data.event, data.params || {});
    if (data.event === "game_complete") showNudge();
  });

  function showNudge() {
    var nudge = document.getElementById("app-nudge");
    if (!nudge || sessionStorage.getItem("mp-nudge-hide") === "1") return;
    nudge.hidden = false;
  }

  var nudgeClose = document.getElementById("app-nudge-close");
  if (nudgeClose) {
    nudgeClose.addEventListener("click", function () {
      var nudge = document.getElementById("app-nudge");
      if (nudge) nudge.hidden = true;
      try { sessionStorage.setItem("mp-nudge-hide", "1"); } catch (err) {}
    });
  }

  function setupGame(root) {
    var base = root.getAttribute("data-src");
    var title = root.getAttribute("data-title") || "MatematikPark çarpım tablosu oyunu";
    var startBtn = root.querySelector(".game-poster");
    var queryTable = params.get("tablo") || "";
    var queryGame = params.get("oyun") || "";
    var table = queryTable || root.getAttribute("data-table") || "";
    var game = queryGame || "";
    if (table && !/^(10|[1-9])$/.test(table)) table = "";
    if (!GAME_KINDS[game]) game = "";
    var openNow = (!!queryTable && table === queryTable) || (!!queryGame && !!GAME_KINDS[queryGame]);

    document.querySelectorAll(".picker [data-tables]").forEach(function (btn) {
      var on = (btn.getAttribute("data-tables") || "") === table;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll(".picker [data-oyun]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-oyun") === (game || "") ? "true" : "false");
    });

    function src() {
      var q = [];
      if (table) q.push("tables=" + encodeURIComponent(table));
      if (game) q.push("game=" + encodeURIComponent(game));
      return base + (q.length ? "?" + q.join("&") : "");
    }

    function openGame() {
      openParkOverlay(src(), title);
    }

    if (startBtn) {
      startBtn.addEventListener("click", function () {
        startParkMusic();
        openGame();
      });
    }
    document.querySelectorAll(".picker [data-tables]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        table = btn.getAttribute("data-tables") || "";
        document.querySelectorAll(".picker [data-tables]").forEach(function (other) {
          other.setAttribute("aria-pressed", other === btn ? "true" : "false");
        });
        if (overlay) openGame();
      });
    });
    document.querySelectorAll(".picker [data-oyun]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        game = btn.getAttribute("data-oyun") || "";
        document.querySelectorAll(".picker [data-oyun]").forEach(function (other) {
          other.setAttribute("aria-pressed", other === btn ? "true" : "false");
        });
        startParkMusic();
        openGame();
      });
    });

    if (openNow) {
      startParkMusic();
      openGame();
    }
  }

  var mount = document.getElementById("game-mount");
  if (mount) setupGame(mount);

  var waitForm = document.getElementById("waitlist-form");
  if (waitForm) {
    var sourceInput = waitForm.querySelector("input[name=source]");
    var fromQuery = params.get("kaynak");
    if (sourceInput && fromQuery) sourceInput.value = fromQuery.slice(0, 80);
    waitForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("waitlist-status");
      var email = (waitForm.querySelector("input[name=email]") || {}).value || "";
      var company = (waitForm.querySelector("input[name=company]") || {}).value || "";
      var button = waitForm.querySelector("button[type=submit]");
      if (button) button.disabled = true;
      if (status) status.textContent = "Kaydediliyor…";
      fetch("/api/bekleme-listesi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          company: company,
          source: sourceInput ? sourceInput.value : "uygulama"
        })
      }).then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok, data: data }; });
      }).then(function (result) {
        if (!result.ok || !result.data || !result.data.ok) {
          if (status) status.textContent = (result.data && result.data.error) || "Kayıt alınamadı.";
          return;
        }
        if (window.mpEvent) {
          window.mpEvent("waitlist_signup", {
            source_page: sourceInput ? sourceInput.value : "uygulama"
          });
        }
        if (status) status.textContent = result.data.duplicate
          ? "Bu adres zaten listede."
          : "Listeye eklendi. Uygulama çıkınca bu adrese yazarız.";
        waitForm.reset();
        if (sourceInput && fromQuery) sourceInput.value = fromQuery.slice(0, 80);
      }).catch(function () {
        if (status) status.textContent = "Kayıt şu an ulaşmadı. Yayındaki sitede yeniden dene.";
      }).then(function () {
        if (button) button.disabled = false;
      });
    });
  }
})();
