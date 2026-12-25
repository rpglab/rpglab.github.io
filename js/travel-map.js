/* Travel map of the Map page (/map/).
   The page lists every trip as a row (see map/index.html). This script reads those rows, fills the three
   lists (year, place, lab member), shows the rows that fit the choices, and draws one dot for each place
   on a base map that the site serves itself: /images/map/north-america.svg or /images/map/world.svg.
   The two pictures were drawn once with the formulas below (Albers for North America, Equal Earth for
   the world), so a dot needs only the latitude and longitude of its place, from _data/places.yml.
   Without this script the page shows the full list of trips and no map. */
(function () {
  'use strict';
  var list = document.getElementById('tv-list'), box = document.getElementById('tv-map'), form = document.getElementById('tv-filters');
  if (!list || !box || !form || !window.URLSearchParams || !document.createElementNS) return;
  var svg = document.getElementById('tv-svg'), base = document.getElementById('tv-base'), layer = document.getElementById('tv-dots');
  var count = document.getElementById('tv-count'), none = document.getElementById('tv-none'), note = document.getElementById('tv-note');
  var NS = 'http://www.w3.org/2000/svg', R = Math.PI / 180;

  function albers(lon, lat) {       // equal-area conic: parallels 29.5 and 45.5, centre 96 W, 38 N
    var p1 = 29.5 * R, p2 = 45.5 * R, p0 = 38 * R, l0 = -96 * R, n = (Math.sin(p1) + Math.sin(p2)) / 2, c = Math.cos(p1) * Math.cos(p1) + 2 * n * Math.sin(p1);
    var rho0 = Math.sqrt(c - 2 * n * Math.sin(p0)) / n, rho = Math.sqrt(Math.max(0, c - 2 * n * Math.sin(lat * R))) / n, th = n * (lon * R - l0);
    return [rho * Math.sin(th), rho0 - rho * Math.cos(th)];
  }
  function equalEarth(lon, lat) {
    var a1 = 1.340264, a2 = -0.081106, a3 = 0.000893, a4 = 0.003796, m = Math.sqrt(3) / 2;
    var t = Math.asin(m * Math.sin(lat * R)), t2 = t * t, t6 = t2 * t2 * t2;
    return [lon * R * Math.cos(t) / (m * (a1 + 3 * a2 * t2 + t6 * (7 * a3 + 9 * a4 * t2))), t * (a1 + a2 * t2 + t6 * (a3 + a4 * t2))];
  }
  // The numbers of a view come from the tool that drew its picture; they change only if the picture is drawn anew.
  var VIEWS = {
    na: { img: '/images/map/north-america.svg', w: 960, h: 556, s: 984.1449, tx: 472.417, ty: 293.018, f: albers },
    world: { img: '/images/map/world.svg', w: 960, h: 426, s: 174.3912, tx: 480, ty: 235.879, f: equalEarth }
  };
  function pos(v, lon, lat) {
    var p = v.f(lon, lat), x = v.tx + v.s * p[0], y = v.ty - v.s * p[1];
    return (x < 5 || x > v.w - 5 || y < 5 || y > v.h - 5) ? null : [x, y];
  }
  function trim(s) { return s.replace(/^\s+|\s+$/g, ''); }
  function uniq(a) { return a.filter(function (v, i) { return v && a.indexOf(v) === i; }); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function el(name, attrs) { var e = document.createElementNS(NS, name); for (var a in attrs) e.setAttribute(a, attrs[a]); return e; }

  var rows = Array.prototype.map.call(list.querySelectorAll('.tv-row'), function (li) {
    var lat = parseFloat(li.getAttribute('data-lat')), lon = parseFloat(li.getAttribute('data-lon'));
    return { el: li, year: li.getAttribute('data-year') || '', place: li.getAttribute('data-place') || '',
             who: (li.getAttribute('data-who') || '').split(';').map(trim).filter(Boolean),
             lat: lat, lon: lon, ok: !isNaN(lat) && !isNaN(lon), home: li.hasAttribute('data-home') };
  });
  var home = { place: box.getAttribute('data-home') || '', lat: parseFloat(box.getAttribute('data-home-lat')), lon: parseFloat(box.getAttribute('data-home-lon')) };
  var sel = { year: document.getElementById('tv-year'), place: document.getElementById('tv-place'), who: document.getElementById('tv-who') };
  function fill(select, values) { values.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; select.appendChild(o); }); }
  fill(sel.year, uniq(rows.map(function (r) { return r.year; })).sort().reverse());
  fill(sel.place, uniq(rows.map(function (r) { return r.place; })).sort());
  fill(sel.who, uniq([].concat.apply([], rows.map(function (r) { return r.who; }))).sort());

  // The choices are kept in the page address, so a view can be linked to: /map/?year=2025&member=Fan+Jiang&view=world
  var start = new URLSearchParams(location.search), view = start.get('view') === 'world' ? 'world' : 'na', nodes = {};
  [['year', 'year'], ['place', 'place'], ['who', 'member']].forEach(function (k) {
    var v = start.get(k[1]);
    if (v && Array.prototype.some.call(sel[k[0]].options, function (o) { return o.value === v; })) sel[k[0]].value = v;
  });

  function dot(g, xy, k, on, latest, pts) {
    var small = k > 2;                                          // a narrow screen: smaller dots, so that neighbours stay apart
    var r = ((small ? 4 : 5) + 1.7 * Math.sqrt(g.n - 1)) * k, left = xy[0] > VIEWS[view].w * 0.72;
    if (pts && !left) {                                         // another dot where the label would stand: the label goes to the other side, if that side is free
      var wide = r + 6 * k + (g.place.split(',')[0].length + (latest ? 9 : 0)) * 7.4 * k;
      var hit = function (dir) { return pts.some(function (p) { var dx = (p[0] - xy[0]) * dir; return dx > r && dx < wide && Math.abs(p[1] - xy[1]) < r + 7 * k; }); };
      if (hit(1) && !hit(-1) && xy[0] - wide > 0) left = true;
    }
    var node = el('g', { 'class': 'tv-dot' + (on ? ' is-on' : '') + (latest ? ' is-latest' : ''), tabindex: '0', role: 'button', 'aria-pressed': on ? 'true' : 'false',
                         'aria-label': g.place + ': ' + plural(g.n, 'trip') + (latest ? ', the latest trip' : '') });
    if (latest) node.appendChild(el('circle', { 'class': 'tv-pulse', cx: xy[0], cy: xy[1], r: r, 'stroke-width': 1.6 * k }));
    node.appendChild(el('circle', { 'class': 'tv-hit', cx: xy[0], cy: xy[1], r: Math.max(r, (small ? 8 : 10) * k) }));
    node.appendChild(el('circle', { 'class': 'tv-ring', cx: xy[0], cy: xy[1], r: r + 3.5 * k, 'stroke-width': 1.5 * k }));
    node.appendChild(el('circle', { 'class': 'tv-core', cx: xy[0], cy: xy[1], r: r, 'stroke-width': 1.2 * k }));
    var t = el('text', { 'class': 'tv-label', x: xy[0] + (left ? -1 : 1) * (r + 6 * k), y: xy[1], 'font-size': 13.5 * k, 'stroke-width': 3.5 * k, 'text-anchor': left ? 'end' : 'start', 'dominant-baseline': 'middle' });
    t.textContent = g.place.split(',')[0] + (latest ? ' (latest)' : '');
    node.appendChild(t);
    function choose(viaKey) { sel.place.value = sel.place.value === g.place ? '' : g.place; apply(); if (viaKey && nodes[g.place]) nodes[g.place].focus(); }
    node.addEventListener('click', function () { choose(false); });
    node.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(true); } });
    return node;
  }

  function draw(trips, on) {
    var v = VIEWS[view], k = v.w / (svg.getBoundingClientRect().width || v.w), groups = {}, order = [], out = 0;
    svg.setAttribute('viewBox', '0 0 ' + v.w + ' ' + v.h);
    if (base.getAttribute('href') !== v.img) base.setAttribute('href', v.img);
    base.setAttribute('width', v.w); base.setAttribute('height', v.h);
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    nodes = {};
    trips.forEach(function (r) {
      if (!r.ok) return;
      if (!groups[r.place]) { groups[r.place] = { place: r.place, lat: r.lat, lon: r.lon, n: 0 }; order.push(groups[r.place]); }
      groups[r.place].n++;
    });
    var latest = order.length ? order[0].place : '';            // the rows stand with the newest first
    if (!isNaN(home.lat) && !isNaN(home.lon)) {                 // the mark of the lab's own place, under the dots
      var hp = pos(v, home.lon, home.lat);
      if (hp) {
        var hm = el('g', { 'class': 'tv-home' });
        hm.appendChild(el('circle', { 'class': 'tv-core', cx: hp[0], cy: hp[1], r: 5.5 * k, 'stroke-width': 2 * k }));
        var ht = el('text', { 'class': 'tv-label', x: hp[0] + 10 * k, y: hp[1] + 13 * k, 'font-size': 13.5 * k, 'stroke-width': 3.5 * k, 'text-anchor': 'start', 'dominant-baseline': 'middle' });
        ht.textContent = home.place.split(',')[0] + ' (home)';
        hm.appendChild(ht); layer.appendChild(hm);
      }
    }
    var pts = order.map(function (g) { return pos(v, g.lon, g.lat); }).filter(Boolean);
    order.slice().sort(function (a, b) { return b.n - a.n; }).forEach(function (g) {   // large dots first, so that small ones lie on top
      var xy = pos(v, g.lon, g.lat);
      if (!xy) { out++; return; }
      nodes[g.place] = dot(g, xy, k, g.place === on, g.place === latest && !on, pts);
      layer.appendChild(nodes[g.place]);
    });
    layer.setAttribute('class', 'tv-dots' + (on ? ' has-on' : ''));
    note.textContent = !out ? '' : (out === 1 ? '1 place lies' : out + ' places lie') + ' outside this view: choose "World" to see ' + (out === 1 ? 'it.' : 'them.');
    note.hidden = !out;
  }

  function apply() {
    var y = sel.year.value, p = sel.place.value, w = sel.who.value, shown = [];
    rows.forEach(function (r) {
      var ok = (!y || r.year === y) && (!p || r.place === p) && (!w || r.who.indexOf(w) >= 0);
      r.el.hidden = !ok;
      if (ok) shown.push(r);
    });
    var trips = shown.filter(function (r) { return !r.home; }), local = shown.length - trips.length;
    var places = uniq(trips.map(function (r) { return r.place; })), countries = uniq(places.map(function (x) { return trim(x.split(',').pop()); }));
    count.textContent = plural(trips.length, 'trip') + ' · ' + plural(places.length, 'place') + ' · ' + plural(countries.length, 'country', 'countries') + (local ? ' · ' + plural(local, 'local event') : '');
    if (y || p || w) {
      var all = document.createElement('button');
      all.type = 'button'; all.className = 'tv-all'; all.textContent = 'Show all';
      all.addEventListener('click', function () { sel.year.value = ''; sel.place.value = ''; sel.who.value = ''; apply(); });
      count.appendChild(all);
    }
    none.hidden = shown.length > 0;
    if (p) {                                                    // a chosen place that the view does not hold: go to the world
      var one = trips.filter(function (r) { return r.ok; })[0];
      if (one && view === 'na' && !pos(VIEWS.na, one.lon, one.lat)) view = 'world';
    }
    Array.prototype.forEach.call(box.querySelectorAll('.tv-view'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === view ? 'true' : 'false'); });
    draw(trips, p);
    var u = new URLSearchParams(location.search);
    [['year', y], ['place', p], ['member', w], ['view', view === 'world' ? 'world' : '']].forEach(function (kv) { if (kv[1]) u.set(kv[0], kv[1]); else u.delete(kv[0]); });
    var s = u.toString();
    if (window.history && history.replaceState) history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
  }

  ['year', 'place', 'who'].forEach(function (k) { sel[k].addEventListener('change', apply); });
  Array.prototype.forEach.call(box.querySelectorAll('.tv-view'), function (b) {
    b.addEventListener('click', function () { view = b.getAttribute('data-view') === 'world' ? 'world' : 'na'; apply(); });
  });
  var reset = document.getElementById('tv-reset');
  if (reset) reset.addEventListener('click', function () { sel.year.value = ''; sel.place.value = ''; sel.who.value = ''; apply(); });
  var timer = 0;
  window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(apply, 150); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.hidden = false; box.hidden = false;
  apply();
})();
