//
// quiz.js — the lightweight on-page practice quiz.
//
// Any element like <div class="quiz" data-tables="7"></div> (or "1-12",
// or "3,4,5") becomes a three-choice times-table quiz with a streak
// counter. Same near-miss distractor logic as the game itself.
//

(function () {
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function parseTables(spec) {
    if (!spec) return [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    if (spec.includes('-')) {
      const [lo, hi] = spec.split('-').map(Number);
      const out = [];
      for (let i = lo; i <= hi; i++) out.push(i);
      return out;
    }
    return spec.split(',').map(Number);
  }

  function distractor(a, b) {
    const c = a * b;
    const pool = [a * (b + 1), c + 1, c - 1, c + 2, c - 2];
    if (b > 2) pool.push(a * (b - 1));
    if (a > 2) pool.push((a - 1) * b);
    if (a + 1 <= 12) pool.push((a + 1) * b);
    const valid = pool.filter(v => v > 0 && v !== c);
    return pick(valid) || c + 1;
  }

  function mount(root) {
    const tables = parseTables(root.dataset.tables);
    let streak = 0, best = 0, locked = false;

    root.innerHTML =
      '<div class="q"></div>' +
      '<div class="opts"></div>' +
      '<div class="streak"></div>';
    const qEl = root.querySelector('.q');
    const optsEl = root.querySelector('.opts');
    const streakEl = root.querySelector('.streak');

    function next() {
      locked = false;
      const a = pick(tables);
      const b = 2 + Math.floor(Math.random() * 11);
      const correct = a * b;
      qEl.textContent = a + ' × ' + b + ' = ?';
      const opts = new Set([correct]);
      while (opts.size < 3) opts.add(distractor(a, b));
      const list = [...opts].sort(() => Math.random() - 0.5);
      optsEl.innerHTML = '';
      list.forEach(v => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = v;
        btn.onclick = () => {
          if (locked) return;
          locked = true;
          if (v === correct) {
            btn.classList.add('right');
            streak++; best = Math.max(best, streak);
            streakEl.textContent =
              streak >= 3 ? '🔥 Seri: ' + streak + '!' : 'Seri: ' + streak;
            setTimeout(next, 550);
          } else {
            btn.classList.add('wrong');
            [...optsEl.children].find(c => Number(c.textContent) === correct)
              ?.classList.add('right');
            streak = 0;
            streakEl.textContent = a + ' × ' + b + ' = ' + correct + ' — sıradakini dene!';
            setTimeout(next, 1400);
          }
        };
        optsEl.appendChild(btn);
      });
    }
    next();
  }

  document.querySelectorAll('.quiz[data-tables]').forEach(mount);
})();
