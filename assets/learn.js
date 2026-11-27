(function () {
  var grid = document.getElementById("mult-grid");
  if (grid) setupGrid(grid);
  var test = document.getElementById("test-app");
  if (test) setupTest(test);
  document.querySelectorAll(".card-flip").forEach(function (card) {
    card.addEventListener("click", function () {
      var on = card.classList.toggle("is-flipped");
      card.setAttribute("aria-pressed", on ? "true" : "false");
    });
  });

  function setupGrid(table) {
    var live = document.getElementById("grid-live");
    var cells = [].slice.call(table.querySelectorAll("td[data-a]"));
    function show(cell) {
      cells.forEach(function (td) {
        td.classList.remove("is-on");
        var head = td.getAttribute("aria-selected");
        if (head != null) td.setAttribute("aria-selected", "false");
      });
      cell.classList.add("is-on");
      cell.setAttribute("aria-selected", "true");
      var a = Number(cell.getAttribute("data-a"));
      var b = Number(cell.getAttribute("data-b"));
      if (live) live.textContent = a + " × " + b + " = " + (a * b) + ". " + a + " tane " + b + ", tekrarlı toplamadır.";
    }
    cells.forEach(function (cell, index) {
      cell.setAttribute("aria-selected", "false");
      cell.addEventListener("click", function () { show(cell); });
      cell.addEventListener("keydown", function (e) {
        var col = index % 10;
        var row = Math.floor(index / 10);
        var next = null;
        if (e.key === "ArrowRight") next = cells[index + 1];
        else if (e.key === "ArrowLeft") next = cells[index - 1];
        else if (e.key === "ArrowDown") next = cells[index + 10];
        else if (e.key === "ArrowUp") next = cells[index - 10];
        else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          show(cell);
          return;
        } else return;
        if (!next) return;
        if ((e.key === "ArrowRight" && col === 9) || (e.key === "ArrowLeft" && col === 0)) return;
        e.preventDefault();
        next.focus();
        show(next);
      });
    });
  }

  function setupTest(root) {
    var form = root.querySelector("form");
    var play = root.querySelector(".test-play");
    var qEl = root.querySelector(".test-q");
    var opts = root.querySelector(".test-opts");
    var typed = root.querySelector(".test-typed");
    var input = root.querySelector(".test-input");
    var feedback = root.querySelector(".test-feedback");
    var nextBtn = root.querySelector(".test-next");
    var results = root.querySelector(".test-results");
    var progress = root.querySelector(".test-progress");
    var questions = [];
    var index = 0;
    var mode = "choice";
    var answered = false;
    var log = [];
    var tables = [];
    var count = 20;
    var stage = root.querySelector(".test-stage");
    var confirmBox = root.querySelector(".test-confirm");

    function begin() {
      questions = makeQuestions(tables, count);
      index = 0;
      log = [];
      form.hidden = true;
      results.hidden = true;
      play.hidden = false;
      if (confirmBox) confirmBox.hidden = true;
      if (stage) stage.hidden = false;
      render();
    }

    function closeConfirm() {
      if (confirmBox) confirmBox.hidden = true;
      if (stage) stage.hidden = false;
      if (restart) restart.focus();
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      tables = [].slice.call(form.querySelectorAll('input[name="tablo"]:checked')).map(function (el) {
        return Number(el.value);
      });
      var note = root.querySelector(".test-error");
      if (!tables.length) {
        note.hidden = false;
        note.textContent = "En az bir çarpım tablosu seç.";
        return;
      }
      note.hidden = true;
      count = Number(form.querySelector('input[name="adet"]:checked').value);
      mode = form.querySelector('input[name="mod"]:checked').value;
      begin();
      if (window.mpEvent) {
        window.mpEvent("game_start", {
          game_type: "test",
          multiplication_table: tables.join(","),
          worksheet_type: String(count)
        });
      }
    });

    nextBtn.addEventListener("click", function () {
      if (!answered) return;
      index += 1;
      if (index >= questions.length) finish();
      else render();
    });

    function render() {
      answered = false;
      var q = questions[index];
      progress.textContent = "Soru " + (index + 1) + " / " + questions.length;
      qEl.textContent = q.a + " × " + q.b + " = ?";
      feedback.textContent = "";
      nextBtn.hidden = true;
      opts.innerHTML = "";
      if (mode === "typed") {
        opts.hidden = true;
        typed.hidden = false;
        input.value = "";
        input.focus();
      } else {
        typed.hidden = true;
        opts.hidden = false;
        q.choices.forEach(function (value) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.textContent = String(value);
          btn.addEventListener("click", function () { grade(value, btn); });
          opts.appendChild(btn);
        });
      }
    }

    if (input) {
      input.form && input.form.addEventListener("submit", function (e) { e.preventDefault(); });
      root.querySelector(".test-check").addEventListener("click", function () {
        if (answered) return;
        var value = Number(String(input.value).trim());
        if (!Number.isFinite(value)) {
          feedback.textContent = "Bir sayı yaz.";
          return;
        }
        grade(value, null);
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          root.querySelector(".test-check").click();
        }
      });
    }

    function grade(value, btn) {
      if (answered) return;
      answered = true;
      var q = questions[index];
      var ok = value === q.answer;
      log.push({ a: q.a, b: q.b, answer: q.answer, given: value, ok: ok });
      if (btn) {
        btn.classList.add(ok ? "right" : "wrong");
        btn.setAttribute("aria-label", (ok ? "Doğru, " : "Yanlış, ") + value);
        if (!ok) {
          [].forEach.call(opts.children, function (child) {
            if (Number(child.textContent) === q.answer) {
              child.classList.add("right");
              child.setAttribute("aria-label", "Doğru cevap " + q.answer);
            }
          });
        }
      }
      feedback.textContent = ok
        ? "Doğru. " + q.a + " × " + q.b + " = " + q.answer + "."
        : "Yanlış. Doğru cevap: " + q.a + " × " + q.b + " = " + q.answer + ".";
      nextBtn.hidden = false;
      nextBtn.textContent = index + 1 === questions.length ? "Sonucu gör" : "Sonraki soru";
      nextBtn.focus();
    }

    function finish() {
      play.hidden = true;
      var correct = log.filter(function (row) { return row.ok; }).length;
      var key = questions.map(function (q) { return q.a; }).filter(function (v, i, arr) { return arr.indexOf(v) === i; }).sort(function (a, b) { return a - b; }).join(",")
        + "|" + questions.length;
      var best = {};
      try { best = JSON.parse(localStorage.getItem("mp-test-best") || "{}"); } catch (err) { best = {}; }
      var prev = best[key];
      if (!prev || correct > prev.correct) {
        best[key] = { correct: correct, total: log.length, at: Date.now() };
        try { localStorage.setItem("mp-test-best", JSON.stringify(best)); } catch (err2) {}
      }
      var saved = best[key];
      var html = "<h2>Sonuç: " + correct + " / " + log.length + "</h2>";
      html += "<p>Bu seçimde kayıtlı en iyi sonucun: " + saved.correct + " / " + saved.total + ". Sonuç yalnız bu cihazda durur.</p><ol>";
      log.forEach(function (row) {
        html += "<li>" + (row.ok ? "Doğru" : "Yanlış") + ": " + row.a + " × " + row.b + " = " + row.answer;
        if (!row.ok) html += " (senin cevabın: " + row.given + ")";
        html += "</li>";
      });
      html += "</ol>";
      results.innerHTML = html;
      results.hidden = false;
      form.hidden = false;
      if (window.mpEvent) {
        window.mpEvent("game_complete", {
          game_type: "test",
          multiplication_table: key.split("|")[0],
          worksheet_type: String(log.length)
        });
      }
    }

    var restart = root.querySelector(".test-restart");
    if (restart) {
      restart.addEventListener("click", function () {
        if (!confirmBox) return;
        if (stage) stage.hidden = true;
        confirmBox.hidden = false;
        var stay = confirmBox.querySelector(".test-confirm-no");
        if (stay) stay.focus();
      });
    }
    if (confirmBox) {
      confirmBox.querySelector(".test-confirm-yes").addEventListener("click", function () {
        if (window.mpEvent) window.mpEvent("game_restart", { game_type: "test" });
        begin();
      });
      confirmBox.querySelector(".test-confirm-no").addEventListener("click", closeConfirm);
      root.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !confirmBox.hidden) {
          e.preventDefault();
          closeConfirm();
        }
      });
    }
  }

  function makeQuestions(tables, count) {
    var deck = [];
    tables.forEach(function (a) {
      for (var b = 1; b <= 10; b++) deck.push({ a: a, b: b, answer: a * b });
    });
    var out = [];
    var last = "";
    var guard = 0;
    while (out.length < count && guard < count * 30) {
      guard++;
      var bag = deck.slice();
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
      }
      for (var k = 0; k < bag.length && out.length < count; k++) {
        var item = bag[k];
        var key = item.a + "x" + item.b;
        if (key === last && deck.length > 1) continue;
        var q = { a: item.a, b: item.b, answer: item.answer };
        var choices = new Set([q.answer]);
        var noise = [q.answer + 1, q.answer - 1, q.answer + item.a, q.answer - item.a, q.answer + 10, q.answer - 10, item.a * (item.b + 1)];
        var n = 0;
        while (choices.size < 4 && n < 20) {
          var pick = noise[n % noise.length];
          n++;
          if (pick > 0 && pick !== q.answer) choices.add(pick);
          else choices.add(q.answer + choices.size);
        }
        q.choices = Array.from(choices).sort(function () { return Math.random() - 0.5; });
        out.push(q);
        last = key;
      }
    }
    return out;
  }
})();
