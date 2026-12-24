/* A list with filters and a search box. Used by the Resources page (/resources/).
   The page already holds every item as a row; this script only shows and hides rows.
   The chosen filters are kept in the page address, so a filtered list can be shared as a link,
   for example /resources/?type=python&research=ai-for-power-systems

   What the page provides (see resources/index.html):
     form#pb-filters                  the filter box. It is hidden until this script shows it.
                                      Its data-noun is the word in "12 of 54 resources".
     input#pb-q                       the search box. Every word typed must occur in the row's data-s.
     select[data-key]                 a list to choose from. The key "member" looks for the name among
                                      the row's data-authors; any other key K looks in the row's data-K.
     input[type=checkbox][data-key]   ticked: only the rows whose data-K is "1".
     button.pb-pill[data-key][data-value]   a row of buttons. The value must be one of the words of the
                                      row's data-K, or of the attribute that the button names in data-in.
                                      A button that fits no row is not shown.
     .pb-row                          a row.  .pb-group (or .pb-year) and .pb-list: a heading and its list.
     #pb-count, #pb-clear, #pb-none   the count, "Clear all filters" and the line for an empty result.
     details#pb-more                  the fold that holds the rows of buttons on a small screen. */
(function () {
  'use strict';
  var form = document.getElementById('pb-filters');
  if (!form || !window.URLSearchParams) return;

  function all(root, selector) { return Array.prototype.slice.call(root.querySelectorAll(selector)); }
  function lower(s) { return (s || '').toLowerCase(); }
  function key(el) { return el.getAttribute('data-key'); }

  var rows = all(document, '.pb-row');
  var groups = all(document, '.pb-group, .pb-year');
  var lists = all(document, '.pb-list');
  var q = document.getElementById('pb-q');
  var selects = all(form, 'select[data-key]');
  var checks = all(form, 'input[type="checkbox"][data-key]');
  var pills = all(form, '.pb-pill[data-key]');
  var count = document.getElementById('pb-count');
  var clear = document.getElementById('pb-clear');
  var none = document.getElementById('pb-none');
  var more = document.getElementById('pb-more');
  var noun = form.getAttribute('data-noun') || 'items';
  var total = rows.length;

  /* The filters of this page, in the order they take in the page address */
  var keys = ['q'];
  selects.concat(checks, pills).forEach(function (el) { if (keys.indexOf(key(el)) === -1) keys.push(key(el)); });
  var state = {};
  keys.forEach(function (k) { state[k] = ''; });

  /* For each row of buttons: the attribute of a row that it looks in */
  var where = {};
  pills.forEach(function (p) { if (!(key(p) in where)) where[key(p)] = p.getAttribute('data-in') || key(p); });

  /* What each row holds, read once */
  var data = rows.map(function (row) {
    var authors = (row.getAttribute('data-authors') || '').replace(/\.\s*$/, '')
      .split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map(function (a) { return lower(a.trim()); }).filter(Boolean);
    return { row: row, authors: authors, text: lower(row.getAttribute('data-s')), words: {} };
  });

  /* The words of one data- attribute of a row, with a space around each */
  function words(d, name) {
    if (!(name in d.words)) d.words[name] = ' ' + (d.row.getAttribute('data-' + name) || '').trim() + ' ';
    return d.words[name];
  }
  function has(d, name, value) { return words(d, name).indexOf(' ' + value + ' ') !== -1; }

  /* A button that fits no row is not shown */
  pills.forEach(function (p) {
    var value = p.getAttribute('data-value');
    if (value && !data.some(function (d) { return has(d, where[key(p)], value); })) p.hidden = true;
  });

  /* Lab member list: count each member's rows, drop the members without a row and
     anyone who is on every row, and put the rest in alphabetical order */
  selects.forEach(function (select) {
    if (key(select) !== 'member') return;
    var kept = [];
    Array.prototype.slice.call(select.options).slice(1).forEach(function (o) {
      var name = lower(o.value.trim());
      var n = data.filter(function (d) { return d.authors.indexOf(name) !== -1; }).length;
      select.removeChild(o);
      if (n > 0 && n < total) { o.textContent = o.value + ' (' + n + ')'; kept.push(o); }
    });
    kept.sort(function (a, b) { return a.value.localeCompare(b.value); });
    kept.forEach(function (o) { select.appendChild(o); });
  });

  function hasValue(select, value) {
    return Array.prototype.some.call(select.options, function (o) { return o.value === value; });
  }

  /* Read the filters from the page address; a value the page does not offer is dropped */
  function readAddress() {
    var params = new URLSearchParams(location.search);
    keys.forEach(function (k) { state[k] = params.get(k) || ''; });
    selects.forEach(function (s) { if (!hasValue(s, state[key(s)])) state[key(s)] = ''; });
    checks.forEach(function (c) { state[key(c)] = state[key(c)] === '1' ? '1' : ''; });
    Object.keys(where).forEach(function (k) {
      var known = pills.some(function (p) { return key(p) === k && !p.hidden && p.getAttribute('data-value') === state[k]; });
      if (!known) state[k] = '';
    });
  }

  /* Write them back, without adding a step to the browser's history. Anything else in the
     address (a tracking tag of another site, for example) stays as it is. */
  function writeAddress() {
    var params = new URLSearchParams(location.search);
    keys.forEach(function (k) { params.delete(k); });
    keys.forEach(function (k) { if (state[k]) params.set(k, state[k]); });
    var s = params.toString();
    try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) { /* a local file: no address to change */ }
  }

  function showControls() {
    q.value = state.q;
    selects.forEach(function (s) { s.value = state[key(s)]; });
    checks.forEach(function (c) { c.checked = state[key(c)] === '1'; });
    pills.forEach(function (p) {
      p.setAttribute('aria-pressed', state[key(p)] === p.getAttribute('data-value') ? 'true' : 'false');
    });
  }

  function apply() {
    var terms = lower(state.q).split(/\s+/).filter(Boolean);
    var shown = 0;
    data.forEach(function (d) {
      var ok = terms.every(function (w) { return d.text.indexOf(w) !== -1; }) &&
        selects.every(function (s) {
          var k = key(s);
          if (!state[k]) return true;
          return k === 'member' ? d.authors.indexOf(lower(state[k])) !== -1 : has(d, k, state[k]);
        }) &&
        checks.every(function (c) { return !state[key(c)] || has(d, key(c), '1'); }) &&
        Object.keys(where).every(function (k) { return !state[k] || has(d, where[k], state[k]); });
      d.row.hidden = !ok;
      if (ok) shown += 1;
    });
    /* A heading shows only while one of its rows shows */
    lists.forEach(function (list, i) {
      var any = list.querySelector('.pb-row:not([hidden])') !== null;
      list.hidden = !any;
      if (groups[i]) groups[i].hidden = !any;
    });
    var filtered = keys.some(function (k) { return state[k]; });
    count.textContent = filtered ? shown + ' of ' + total + ' ' + noun : total + ' ' + noun;
    clear.hidden = !filtered;
    none.hidden = shown !== 0;
  }

  function update() { showControls(); apply(); writeAddress(); }

  q.addEventListener('input', function () { state.q = q.value.trim(); apply(); writeAddress(); });
  selects.forEach(function (s) { s.addEventListener('change', function () { state[key(s)] = s.value; update(); }); });
  checks.forEach(function (c) { c.addEventListener('change', function () { state[key(c)] = c.checked ? '1' : ''; update(); }); });
  pills.forEach(function (p) {
    p.addEventListener('click', function () { state[key(p)] = p.getAttribute('data-value'); update(); });
  });
  clear.addEventListener('click', function () { keys.forEach(function (k) { state[k] = ''; }); update(); q.focus(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  window.addEventListener('popstate', function () { readAddress(); openMore(); showControls(); apply(); });

  /* The rows of buttons sit in a fold. It is open on a wide screen, and on a small one
     whenever one of its filters is in use. */
  function openMore() {
    if (!more) return;
    var used = all(more, '[data-key]').some(function (el) { return state[key(el)]; });
    if (used || window.matchMedia('(min-width: 768px)').matches) more.open = true;
  }

  form.hidden = false;
  readAddress();
  openMore();
  showControls();
  apply();
  writeAddress();   /* drops from the address a value that the page does not offer */
})();
