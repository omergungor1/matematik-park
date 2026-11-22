//
// worksheets.js — client-side printable worksheet generator.
//
// A page declares one or more <div class="sheet" data-kind="..."></div>
// blocks plus optional controls. Kinds:
//   mult        — vertical-format multiplication drill (data-tables governs)
//   missing     — missing-factor problems (7 × __ = 42)
//   counting    — kindergarten count-the-pictures rows
//   addition    — kindergarten addition within 10/20
//   factfamily  — fact family triangles with four blank equations
//
// Every sheet gets a Name/Date header, a Regenerate button (new random
// numbers) and a Print button. Print CSS in site.css strips the site chrome
// so exactly one clean worksheet page prints.
//

(function () {
  const rand = n => Math.floor(Math.random() * n);
  const pick = arr => arr[rand(arr.length)];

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

  const EMOJI = ['⭐', '🍎', '🐤', '🎈', '🚗', '🐞', '🍓', '⚽'];

  const KINDS = {
    mult(el) {
      const tables = parseTables(el.dataset.tables);
      const n = Number(el.dataset.count || 30);
      const probs = [];
      const seen = new Set();
      while (probs.length < n) {
        const a = pick(tables), b = 1 + rand(12);
        const key = a + 'x' + b;
        if (seen.has(key) && seen.size < tables.length * 12) continue;
        seen.add(key);
        probs.push('<span class="prob">' + a + ' × ' + b +
          ' = <span class="blank">&nbsp;</span></span>');
      }
      return probs.join('');
    },

    missing(el) {
      const tables = parseTables(el.dataset.tables);
      const n = Number(el.dataset.count || 24);
      const probs = [];
      for (let i = 0; i < n; i++) {
        const a = pick(tables), b = 1 + rand(12);
        probs.push(Math.random() < 0.5
          ? '<span class="prob">' + a + ' × <span class="blank">&nbsp;</span> = ' + a * b + '</span>'
          : '<span class="prob"><span class="blank">&nbsp;</span> × ' + b + ' = ' + a * b + '</span>');
      }
      return probs.join('');
    },

    counting(el) {
      const n = Number(el.dataset.count || 8);
      let rows = '';
      for (let i = 0; i < n; i++) {
        const count = 2 + rand(9);
        const icon = EMOJI[i % EMOJI.length];
        rows += '<div class="prob" style="grid-column:1/-1;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">' +
          '<span style="font-size:1.6rem;letter-spacing:6px;">' + icon.repeat(count) + '</span>' +
          '<span>count: <span class="blank">&nbsp;</span></span></div>';
      }
      return rows;
    },

    addition(el) {
      const max = Number(el.dataset.max || 10);
      const n = Number(el.dataset.count || 24);
      const probs = [];
      for (let i = 0; i < n; i++) {
        const a = 1 + rand(max - 1);
        const b = 1 + rand(max - a);
        probs.push('<span class="prob">' + a + ' + ' + b +
          ' = <span class="blank">&nbsp;</span></span>');
      }
      return probs.join('');
    },

    factfamily(el) {
      const n = Number(el.dataset.count || 6);
      const out = [];
      for (let i = 0; i < n; i++) {
        const a = 2 + rand(8), b = 2 + rand(8);
        out.push(
          '<div class="fact-triangle" style="grid-column:span 1;">' +
          '<span style="color:#d94d26;">' + a * b + '</span>' +
          '<span>▲</span>' +
          '<span>' + a + ' &nbsp;&nbsp; ' + b + '</span>' +
          '<span style="font-size:0.95rem;font-weight:800;text-align:left;line-height:2;">' +
          '__ × __ = __<br>__ × __ = __<br>' +
          '__ ÷ __ = __<br>__ ÷ __ = __</span>' +
          '</div>');
      }
      return out.join('');
    },
  };

  function render(sheet) {
    const kind = sheet.dataset.kind;
    const title = sheet.dataset.title || 'Çalışma kâğıdı';
    const gen = KINDS[kind];
    if (!gen) return;
    sheet.classList.add('sheet-preview');
    sheet.innerHTML =
      '<div class="sheet-head">' +
      '<span class="sheet-title">' + title + '</span>' +
      '<span>Ad: <span class="line">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>' +
      ' &nbsp; Tarih: <span class="line" style="min-width:90px;">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span></span>' +
      '</div>' +
      '<div class="print-only" style="font-size:0.8rem;color:#734720;">' +
      'matematik park ücretsiz kâğıdı — çarpım tablosu oyununu çevrimiçi oyna</div>' +
      '<div class="sheet-grid">' + gen(sheet) + '</div>';
  }

  document.querySelectorAll('.sheet[data-kind]').forEach(sheet => {
    render(sheet);
    const controls = document.createElement('div');
    controls.className = 'sheet-controls no-print';
    controls.innerHTML =
      '<button type="button" class="btn btn-play" style="font-size:1rem;padding:10px 26px;">🖨 Kâğıdı yazdır</button>' +
      '<button type="button" class="btn btn-secondary" style="font-size:0.95rem;padding:9px 22px;">🎲 Yeni sayılar</button>';
    const [printBtn, regenBtn] = controls.querySelectorAll('button');
    printBtn.onclick = () => {
      document.querySelectorAll('.sheet-preview').forEach(s => {
        s.style.display = s === sheet ? '' : 'none';
      });
      window.print();
      document.querySelectorAll('.sheet-preview').forEach(s => { s.style.display = ''; });
    };
    regenBtn.onclick = () => render(sheet);
    sheet.parentNode.insertBefore(controls, sheet);
  });

  // table-select control (multiplication page): rebuilds the drill sheet
  const tableSel = document.getElementById('sheet-table-select');
  if (tableSel) {
    tableSel.addEventListener('change', () => {
      const sheet = document.querySelector('.sheet[data-kind="mult"]');
      if (!sheet) return;
      sheet.dataset.tables = tableSel.value;
      sheet.dataset.title = tableSel.value.includes('-')
        ? 'Karışık çarpım tablosu alıştırması'
        : tableSel.value + ' çarpım tablosu alıştırması';
      render(sheet);
    });
  }
})();
