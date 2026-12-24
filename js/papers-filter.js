/* Publications page (/papers/): filters and search.
   The page already holds every paper as a row; this script only shows and hides rows.
   Each row says what it is in its data- attributes (see papers/index.html).
   The chosen filters are kept in the page address, so a filtered list can be shared as a link,
   for example /papers/?research=foundations&system=bulk&type=journal */
(function () {
  'use strict';
  var form = document.getElementById('pb-filters');
  if (!form) return;

  var rows = Array.prototype.slice.call(document.querySelectorAll('.pb-row'));
  var groups = Array.prototype.slice.call(document.querySelectorAll('.pb-year'));
  var lists = Array.prototype.slice.call(document.querySelectorAll('.pb-list'));
  var pills = Array.prototype.slice.call(form.querySelectorAll('.pb-pill'));
  var q = document.getElementById('pb-q');
  var member = document.getElementById('pb-member');
  var year = document.getElementById('pb-year');
  var open = document.getElementById('pb-open');
  var count = document.getElementById('pb-count');
  var clear = document.getElementById('pb-clear');
  var none = document.getElementById('pb-none');
  var more = document.getElementById('pb-more');
  var total = rows.length;

  var state = { q: '', member: '', year: '', open: '', research: '', system: '', type: '' };
  var keys = ['q', 'member', 'year', 'open', 'research', 'system', 'type'];

  function lower(s) { return (s || '').toLowerCase(); }

  /* What each row holds, read once */
  var data = rows.map(function (row) {
    var authors = (row.getAttribute('data-authors') || '').replace(/\.\s*$/, '')
      .split(/\s*,\s*|\s+and\s+/).map(function (a) { return lower(a.trim()); }).filter(Boolean);
    return {
      row: row,
      year: row.getAttribute('data-year') || '',
      type: row.getAttribute('data-type') || '',
      tags: ' ' + (row.getAttribute('data-research') || '') + ' ',
      open: row.getAttribute('data-open') === '1',
      authors: authors,
      text: lower(row.getAttribute('data-s'))
    };
  });

  /* Lab member list: count each member's papers, drop members without a paper and
     anyone who is on every paper, and put the rest in alphabetical order */
  (function () {
    var options = Array.prototype.slice.call(member.options).slice(1);
    var kept = [];
    options.forEach(function (o) {
      var name = lower(o.value.trim());
      var n = data.filter(function (d) { return d.authors.indexOf(name) !== -1; }).length;
      member.removeChild(o);
      if (n > 0 && n < total) { o.textContent = o.value + ' (' + n + ')'; kept.push(o); }
    });
    kept.sort(function (a, b) { return a.value.localeCompare(b.value); });
    kept.forEach(function (o) { member.appendChild(o); });
  })();

  function hasValue(select, value) {
    return Array.prototype.some.call(select.options, function (o) { return o.value === value; });
  }

  /* Read the filters from the page address */
  function readAddress() {
    var params = new URLSearchParams(location.search);
    keys.forEach(function (k) { state[k] = params.get(k) || ''; });
    if (!hasValue(member, state.member)) state.member = '';
    if (!hasValue(year, state.year)) state.year = '';
    ['research', 'system', 'type'].forEach(function (k) {
      var known = pills.some(function (p) { return p.getAttribute('data-key') === k && p.getAttribute('data-value') === state[k]; });
      if (!known) state[k] = '';
    });
    state.open = state.open === '1' ? '1' : '';
  }

  /* Write them back, without adding a step to the browser's history */
  function writeAddress() {
    var params = new URLSearchParams();
    keys.forEach(function (k) { if (state[k]) params.set(k, state[k]); });
    var s = params.toString();
    try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) { /* a local file: no address to change */ }
  }

  function showControls() {
    q.value = state.q;
    member.value = state.member;
    year.value = state.year;
    open.checked = state.open === '1';
    pills.forEach(function (p) {
      p.setAttribute('aria-pressed', state[p.getAttribute('data-key')] === p.getAttribute('data-value') ? 'true' : 'false');
    });
  }

  function apply() {
    var words = lower(state.q).split(/\s+/).filter(Boolean);
    var who = lower(state.member);
    var shown = 0;
    data.forEach(function (d) {
      var ok = (!state.year || d.year === state.year) &&
        (!state.type || d.type === state.type) &&
        (!state.research || d.tags.indexOf(' ' + state.research + ' ') !== -1) &&
        (!state.system || d.tags.indexOf(' ' + state.system + ' ') !== -1) &&
        (!state.open || d.open) &&
        (!who || d.authors.indexOf(who) !== -1) &&
        words.every(function (w) { return d.text.indexOf(w) !== -1; });
      d.row.hidden = !ok;
      if (ok) shown += 1;
    });
    /* A year heading shows only while one of its papers shows */
    lists.forEach(function (list, i) {
      var any = list.querySelector('.pb-row:not([hidden])') !== null;
      list.hidden = !any;
      if (groups[i]) groups[i].hidden = !any;
    });
    var filtered = keys.some(function (k) { return state[k]; });
    count.textContent = filtered ? shown + ' of ' + total + ' papers' : total + ' papers';
    clear.hidden = !filtered;
    none.hidden = shown !== 0;
  }

  function update() { showControls(); apply(); writeAddress(); }

  q.addEventListener('input', function () { state.q = q.value.trim(); apply(); writeAddress(); });
  member.addEventListener('change', function () { state.member = member.value; update(); });
  year.addEventListener('change', function () { state.year = year.value; update(); });
  open.addEventListener('change', function () { state.open = open.checked ? '1' : ''; update(); });
  pills.forEach(function (p) {
    p.addEventListener('click', function () { state[p.getAttribute('data-key')] = p.getAttribute('data-value'); update(); });
  });
  clear.addEventListener('click', function () { keys.forEach(function (k) { state[k] = ''; }); update(); q.focus(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  window.addEventListener('popstate', function () { readAddress(); openMore(); showControls(); apply(); });

  /* The three rows of buttons sit in a fold. It is open on a wide screen, and on a small one
     whenever one of its filters is in use. */
  function openMore() {
    if (more && (window.matchMedia('(min-width: 768px)').matches || state.research || state.system || state.type)) more.open = true;
  }

  form.hidden = false;
  readAddress();
  openMore();
  showControls();
  apply();
})();
