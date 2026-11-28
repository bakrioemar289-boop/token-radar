// Token Radar dashboard: renders window.RADAR (written by main.ts) with no
// network. Views: the ranked board, a protocol detail, the live-token set,
// and the patterns the board itself shows. State from the URL hash, so a
// screenshot can open one view directly: #detail=<slug> or
// #filter=category:<name> / #filter=chain:<name>.
(function () {
  'use strict';
  var R = window.RADAR;
  var app = document.getElementById('app');
  app.setAttribute('aria-busy', 'false');
  if (!R || !Array.isArray(R.rows)) {
    app.innerHTML = '<p class="empty">No radar data loaded.</p>';
    return;
  }

  var state = { view: 'board', q: '', cat: '', chain: '', minTvl: 0, sort: 'rank', dir: 1, sel: null, queue: [] };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null || !isFinite(n)) return 'n/a';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pct(n) {
    if (n == null) return 'n/a';
    var s = (n >= 0 ? '+' : '') + n.toFixed(1) + '%';
    return '<span class="' + (n >= 0 ? 'pos' : 'neg') + '">' + s + '</span>';
  }
  function ageText(r) {
    if (r.age_days == null) return 'unknown';
    if (r.age_days < 365) return r.age_days + ' days';
    return (r.age_days / 365).toFixed(1) + ' yrs';
  }
  function bySlug(slug) {
    for (var i = 0; i < R.rows.length; i++) if (R.rows[i].slug === slug) return R.rows[i];
    return null;
  }
  function capitalFor(r) {
    if (r.tvl_usd >= 1e9) return 200;
    if (r.tvl_usd >= 1e8) return 120;
    if (r.tvl_usd >= 1e7) return 60;
    return 30;
  }
  function watchOuts(r) {
    var out = [];
    if (r.change_7d != null && r.change_7d < -10) out.push('TVL fell ' + Math.abs(r.change_7d).toFixed(1) + '% in 7 days: the crowd is leaving, so size the position small.');
    if (r.change_7d == null) out.push('No 7-day change is reported: the trend is unknown, so check the protocol before depositing.');
    if (r.chains.length <= 1) out.push('It runs on a single chain: one outage or exploit hits the whole position.');
    if (r.age_days != null && r.age_days < 90) out.push('Listed ' + r.age_days + ' days ago: it is young, so contracts and audits deserve a read first.');
    if (r.age_days == null) out.push('No listing date is reported: its age is unknown, so treat the maturity read with care.');
    return out;
  }
  function summaryFor(r) {
    var chains = r.chains.length ? r.chains.join(', ') : 'chains the snapshot does not name';
    var trend = r.change_7d == null ? 'with no 7-day change reported'
      : 'after TVL moved ' + (r.change_7d >= 0 ? '+' : '') + r.change_7d.toFixed(1) + '% in 7 days';
    var age = r.age_days == null ? 'of unknown age' : 'listed ' + ageText(r) + ' ago';
    return esc(r.name) + ' is a ' + esc(r.category || 'protocol') + ' on ' + esc(chains) + ' holding ' +
      money(r.tvl_usd) + ' of TVL as of ' + esc(R.as_of) + ', ' + trend + ', ' + age +
      '. It records no token, so the model values a future one at ' + moneyFull(r.implied_value_usd) +
      ' from its TVL, growth, age and chain breadth. Rank ' + r.rank + ' of ' + R.rows.length + ' on this board.';
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    var rows = R.rows.filter(function (r) {
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (r.tvl_usd < state.minTvl) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var k = state.sort;
    rows.sort(function (a, b) {
      var av = a[k], bv = b[k];
      if (av == null) return 1;
      if (bv == null) return -1;
      var d = (typeof av === 'string' ? av.localeCompare(bv) : av - bv);
      return d * state.dir;
    });
    return rows;
  }

  function sortBtn(label, key) {
    var arrow = state.sort === key ? (state.dir === 1 ? ' ▲' : ' ▼') : '';
    return '<button data-sort="' + key + '">' + label + arrow + '</button>';
  }

  function chainPills(chains) {
    var shown = chains.slice(0, 4).map(function (c) { return '<span class="pill">' + esc(c) + '</span>'; });
    if (chains.length > 4) shown.push('<span class="pill more">+' + (chains.length - 4) + ' more</span>');
    return shown.join('');
  }

  function rowHtml(r) {
    var inQ = state.queue.indexOf(r.slug) >= 0;
    return '<tr data-slug="' + esc(r.slug) + '"' + (state.sel === r.slug ? ' class="sel"' : '') + '>' +
      '<td class="num">' + r.rank + '</td>' +
      '<td><b>' + esc(r.name) + '</b><br><span class="pill">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td>' + chainPills(r.chains) + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num">' + pct(r.change_7d) + '</td>' +
      '<td class="num">' + ageText(r) + '</td>' +
      '<td class="num"><b>' + moneyFull(r.implied_value_usd) + '</b></td>' +
      '<td><button class="qbtn' + (inQ ? ' in' : '') + '" data-queue="' + esc(r.slug) + '">' + (inQ ? 'Queued ✓' : '+ Queue') + '</button></td>' +
      '</tr>';
  }

  function detailHtml(r) {
    var m = r.model;
    var maxBase = 0;
    R.rows.forEach(function (x) { if (x.model.base_usd > maxBase) maxBase = x.model.base_usd; });
    var bars = [
      ['TVL base (TVL × 0.20)', r.model.base_usd / maxBase, moneyFull(r.model.base_usd)],
      ['Growth ×' + m.growth_multiplier.toFixed(2), (m.growth_multiplier - 0.76) / 0.72, '×' + m.growth_multiplier.toFixed(2)],
      ['Maturity ×' + m.maturity_multiplier.toFixed(2), (m.maturity_multiplier - 0.7) / 0.3, '×' + m.maturity_multiplier.toFixed(2)],
      ['Breadth ×' + m.breadth_multiplier.toFixed(2), (m.breadth_multiplier - 1) / 0.2, '×' + m.breadth_multiplier.toFixed(2)]
    ];
    var barsHtml = bars.map(function (b) {
      var w = Math.max(2, Math.min(100, Math.round(b[1] * 100)));
      return '<div class="bar-row"><span>' + esc(b[0]) + '</span><span class="bar"><i style="width:' + w + '%"></i></span><span class="n">' + esc(b[2]) + '</span></div>';
    }).join('');
    var steps = r.farm_steps.map(function (s, i) { return '<li><b>Step ' + (i + 1) + '.</b> ' + esc(s) + '</li>'; }).join('');
    var warns = watchOuts(r);
    var warnHtml = warns.length ? '<div class="warn"><b>Watch out.</b><ul>' + warns.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>' : '';
    var inQ = state.queue.indexOf(r.slug) >= 0;
    return '<section class="detail" id="detail"><div class="head"><div><h2>#' + r.rank + ' ' + esc(r.name) + ' <span class="pill">records no token</span></h2>' +
      '<p class="sub">' + esc(r.category || 'Uncategorized') + ' · ' + r.chains.map(esc).join(', ') + ' · listed ' + esc(r.listed_at || 'unknown') + '</p></div>' +
      '<div><button class="qbtn' + (inQ ? ' in' : '') + '" data-queue="' + esc(r.slug) + '">' + (inQ ? 'Queued ✓' : '+ Add to farm queue') + '</button> ' +
      '<button class="x" data-close="1">Close ✕</button></div></div>' +
      '<div class="facts">' +
      '<div class="fact"><div class="v">' + moneyFull(r.implied_value_usd) + '</div><div class="k">Implied value of a future token</div></div>' +
      '<div class="fact"><div class="v">' + money(r.tvl_usd) + '</div><div class="k">TVL as of ' + esc(R.as_of) + '</div></div>' +
      '<div class="fact"><div class="v">' + pct(r.change_7d) + '</div><div class="k">TVL change, 7 days</div></div>' +
      '<div class="fact"><div class="v">' + ageText(r) + '</div><div class="k">Running since listing</div></div>' +
      '</div>' +
      '<h3>How the value is built</h3><div class="bars">' + barsHtml + '</div>' +
      '<p class="summary">' + summaryFor(r) + '</p>' + warnHtml +
      '<h3>Farm plan: ' + esc(r.name) + '</h3><ol class="steps">' + steps + '</ol></section>';
  }

  function queueHtml() {
    if (!state.queue.length) return '';
    var total = 0, items = [];
    state.queue.forEach(function (slug) {
      var r = bySlug(slug);
      if (!r) return;
      total += capitalFor(r);
      items.push('<li>#' + r.rank + ' ' + esc(r.name) + ' — $' + capitalFor(r) + ' capital, about 20 minutes to set up</li>');
    });
    return '<section class="queue"><h2>Farm queue: ' + state.queue.length + ' protocol' + (state.queue.length === 1 ? '' : 's') + '</h2>' +
      '<ul>' + items.join('') + '</ul>' +
      '<p><b>Total capital to start: $' + total + '.</b> About ' + (state.queue.length * 20) + ' minutes to set every position up, then 10 minutes a week each. ' +
      '<button class="qbtn" data-clearqueue="1">Clear queue</button></p></section>';
  }

  function patternsHtml() {
    var p = R.patterns;
    function aggRows(list, valKey, fmt) {
      return list.map(function (x) {
        return '<div class="row"><span>' + esc(x.category || x.chain) + ' <span class="pill">' + x.rows + ' rows</span></span><b>' + fmt(x[valKey]) + '</b></div>';
      }).join('');
    }
    var buckets = p.growth_buckets.map(function (b) {
      return '<div class="row"><span>' + esc(b.label) + '</span><b>' + b.count + '</b></div>';
    }).join('');
    var watch = p.watchouts.map(function (w) {
      return '<div class="row"><span>#' + w.rank + ' ' + esc(w.name) + '</span><span>' + esc(w.reason) + '</span></div>';
    }).join('');
    return '<div class="grid3">' +
      '<section class="pat"><h3>Top categories by implied value</h3>' + aggRows(p.top_categories, 'implied_value_usd', moneyFull) + '</section>' +
      '<section class="pat"><h3>Top chains by pre-token TVL</h3>' + aggRows(p.top_chains, 'tvl_usd', money) + '</section>' +
      '<section class="pat"><h3>7-day growth across the board</h3>' + buckets + '</section></div>' +
      '<section class="pat" style="margin-top:12px"><h3>Watch-outs on the board</h3>' + watch + '</section>';
  }

  function liveHtml() {
    var rows = R.live.map(function (p) {
      return '<tr><td><b>' + esc(p.name) + '</b><br><span class="pill">' + esc(p.slug) + '</span></td>' +
        '<td>' + esc(p.category || '—') + '</td>' +
        '<td>' + chainPills(p.chains) + '</td>' +
        '<td class="num">' + money(p.tvl_usd) + '</td>' +
        '<td class="num">' + (p.mcap_usd == null ? 'n/a' : money(p.mcap_usd)) + '</td>' +
        '<td class="num">' + (p.mcap_tvl_multiple == null ? 'n/a' : '×' + p.mcap_tvl_multiple.toFixed(2)) + '</td>' +
        '<td class="num">' + pct(p.change_7d) + '</td></tr>';
    }).join('');
    return '<p class="sub">These protocols already trade. The market sets their value, so they are <b>not</b> ranked on this board; the board is only for protocols that record no token. Market cap ÷ TVL shows how the market prices each one against the value locked in it.</p>' +
      '<table><thead><tr><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">Mcap ÷ TVL</th><th class="num">7d</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function render() {
    var cats = [], chains = [];
    R.rows.forEach(function (r) {
      if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
      r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
    });
    cats.sort();
    chains.sort();
    var rows = filteredRows();
    var top5 = R.rows.slice(0, 5).map(function (r) {
      return '<div class="card top" data-slug="' + esc(r.slug) + '"><div class="rk">#' + r.rank + ' · ' + esc(r.category || '—') + '</div><div class="nm">' + esc(r.name) + '</div><div class="vl">' + moneyFull(r.implied_value_usd) + '</div><div class="mt">TVL ' + money(r.tvl_usd) + ' · ' + (r.change_7d == null ? '7d n/a' : (r.change_7d >= 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</div></div>';
    }).join('');

    var h = '<header><h1>Token Radar<span class="dot">.</span></h1>' +
      '<p class="sub">Pre-token protocols ranked by the implied value of a token they may one day issue, from the sealed DefiLlama snapshot of <b>' + esc(R.as_of) + '</b>. ' +
      'The board covers all <b>' + R.watchlist_size + '</b> watchlist protocols and <b>' + R.early_size + '</b> more below the floor it found early. ' +
      'Implied values are this entry\u2019s own claim, never the snapshot\u2019s.</p></header>' +
      '<div class="stats">' +
      '<div class="stat"><div class="v">' + R.board_size + '</div><div class="k">protocols ranked</div></div>' +
      '<div class="stat"><div class="v">' + R.watchlist_size + '</div><div class="k">watchlist covered</div></div>' +
      '<div class="stat"><div class="v">' + money(R.rows.reduce(function (s, r) { return s + r.tvl_usd; }, 0)) + '</div><div class="k">TVL on the board</div></div>' +
      '<div class="stat"><div class="v">' + moneyFull(R.rows[0].implied_value_usd) + '</div><div class="k">top implied value</div></div>' +
      '<div class="stat"><div class="v">' + esc(R.as_of) + '</div><div class="k">snapshot date</div></div></div>' +
      '<section><h2>Top launches</h2><div class="top5">' + top5 + '</div></section>' +
      '<nav class="tabs" aria-label="Views">' +
      '<button class="tab' + (state.view === 'board' ? ' on' : '') + '" data-view="board">Board</button>' +
      '<button class="tab' + (state.view === 'live' ? ' on' : '') + '" data-view="live">Live tokens (' + R.live_size + ')</button>' +
      '<button class="tab' + (state.view === 'patterns' ? ' on' : '') + '" data-view="patterns">Patterns</button></nav>' +
      queueHtml();

    if (state.view === 'live') {
      h += liveHtml();
    } else if (state.view === 'patterns') {
      h += patternsHtml();
    } else {
      h += '<div class="controls">' +
        '<input id="q" type="search" placeholder="Search name or slug…" value="' + esc(state.q) + '" aria-label="Search">' +
        '<select id="cat" aria-label="Category"><option value="">All categories</option>' + cats.map(function (c) { return '<option' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
        '<select id="chain" aria-label="Chain"><option value="">All chains</option>' + chains.map(function (c) { return '<option' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
        '<select id="minTvl" aria-label="Minimum TVL"><option value="0">Any TVL</option>' +
        '<option value="50000000"' + (state.minTvl === 50000000 ? ' selected' : '') + '>TVL $50M+</option>' +
        '<option value="100000000"' + (state.minTvl === 100000000 ? ' selected' : '') + '>TVL $100M+</option>' +
        '<option value="1000000000"' + (state.minTvl === 1000000000 ? ' selected' : '') + '>TVL $1B+</option></select>' +
        '<span class="count">' + rows.length + ' of ' + R.rows.length + ' rows</span></div>';
      if (state.sel) {
        var sel = bySlug(state.sel);
        if (sel) h += detailHtml(sel);
      }
      if (!rows.length) {
        h += '<p class="empty">No protocols match this filter.</p>';
      } else {
        h += '<table id="board"><thead><tr>' +
          '<th>' + sortBtn('Rank', 'rank') + '</th><th>' + sortBtn('Protocol', 'name') + '</th><th>' + sortBtn('Category', 'category') + '</th><th>Chains</th>' +
          '<th class="num">' + sortBtn('TVL', 'tvl_usd') + '</th><th class="num">' + sortBtn('7d', 'change_7d') + '</th><th class="num">' + sortBtn('Age', 'age_days') + '</th>' +
          '<th class="num">' + sortBtn('Implied value', 'implied_value_usd') + '</th><th>Farm</th></tr></thead><tbody>' +
          rows.slice(0, 100).map(rowHtml).join('') + '</tbody></table>' +
          (rows.length > 100 ? '<p class="count">Showing the first 100 of ' + rows.length + ' matching rows; narrow the filter to see the rest.</p>' : '');
      }
    }

    h += '<section class="modelbox"><h3>How the value is built (model radar-2)</h3>' +
      '<p>Implied value = TVL × 0.20 × growth × maturity × breadth. Growth is the 7-day TVL change clamped to −40%…+80%, weighted 0.6. ' +
      'Maturity is 0.70 + up to 0.30 for up to 730 days listed (unknown age counts as 180 days). Breadth adds 0.04 per extra chain, up to 5. ' +
      'The same formula scores every protocol; no name is special-cased. A protocol is on this board only when DefiLlama records no token for it — ' +
      'that is the record, not proof it has none.</p></section>' +
      '<p class="foot">Source: ' + esc(R.source) + ' · Floor $50,000,000 · ' + R.board_size + ' rows · Dashboard works offline; no network calls.</p>';
    app.innerHTML = h;

    var q = document.getElementById('q');
    if (q) q.addEventListener('input', function () { state.q = q.value; render(); var nq = document.getElementById('q'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); });
    var cat = document.getElementById('cat');
    if (cat) cat.addEventListener('change', function () { state.cat = cat.value; render(); });
    var ch = document.getElementById('chain');
    if (ch) ch.addEventListener('change', function () { state.chain = ch.value; render(); });
    var mt = document.getElementById('minTvl');
    if (mt) mt.addEventListener('change', function () { state.minTvl = Number(mt.value); render(); });
  }

  app.addEventListener('click', function (e) {
    var t = e.target;
    var sortBtnEl = t.closest ? t.closest('[data-sort]') : null;
    if (sortBtnEl) {
      var key = sortBtnEl.getAttribute('data-sort');
      if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = key === 'name' || key === 'category' ? 1 : -1; }
      render();
      return;
    }
    var viewBtn = t.closest ? t.closest('[data-view]') : null;
    if (viewBtn) { state.view = viewBtn.getAttribute('data-view'); state.sel = null; render(); return; }
    var qb = t.closest ? t.closest('[data-queue]') : null;
    if (qb) {
      e.stopPropagation();
      var slug = qb.getAttribute('data-queue');
      var at = state.queue.indexOf(slug);
      if (at >= 0) state.queue.splice(at, 1); else state.queue.push(slug);
      render();
      return;
    }
    if (t.closest && t.closest('[data-clearqueue]')) { state.queue = []; render(); return; }
    if (t.closest && t.closest('[data-close]')) { state.sel = null; render(); return; }
    var card = t.closest ? t.closest('[data-slug]') : null;
    if (card) {
      var s = card.getAttribute('data-slug');
      state.sel = state.sel === s ? null : s;
      state.view = 'board';
      render();
      var d = document.getElementById('detail');
      if (d && state.sel) d.scrollIntoView();
    }
  });

  // Deep links for screenshots and sharing: #detail=<slug>, #filter=category:<name>, #filter=chain:<name>.
  var hash = window.location.hash || '';
  var m = hash.match(/#detail=([A-Za-z0-9._-]+)/);
  if (m) state.sel = m[1];
  var f = hash.match(/#filter=(category|chain):(.+)$/);
  if (f) {
    var val = decodeURIComponent(f[2]);
    if (f[1] === 'category') state.cat = val; else state.chain = val;
  }
  render();
})();
