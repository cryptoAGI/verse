/*!
 * DeltaVerse nGn — periphery menus (DVPeripheryMenus: the nine aspects, one per letter).
 *
 * The frame's furniture. Eight menus docked around the border in RING ORDER — top-left, clockwise, to
 * left — plus the CENTRE, index 8, carried as the reference rather than as a dock. Nine aspects,
 * counted 0…8, one per letter of D E L T A V E R S; the tenth letter, the closing E, is the FOOTER, and
 * the classic head / body / footer division of a document is the frame's own zoning:
 *
 *      head    stations 0 1 2   D E L      the three along the top
 *      body    stations 3 7 8   T R S      the two sides and the origin
 *      footer  stations 4 5 6   A V E      the three along the bottom   (+ letter 9, E, the footer band)
 *
 * THE MENU IS THE LETTER. Opening a dock is not a UI event that happens to be near a letter — its
 * openness IS that letter's charge (`dv:letter`), and a menu opened all the way advances its letter one
 * subdivision tier in the DELTAVERSE mark (DVDeltaverse.expand). Expansion of the menu is expansion of
 * the letter. The same openness is the dock's charge in the frame (`dv:dock`), so the motion pixels pool
 * where the participant is reaching. Nothing here reaches into a substrate: every item dispatches a
 * declared `dv:*` event and whatever is listening answers.
 *
 * THE PROGRAM SITS IN BOTH THE HEAD AND THE BODY. `install()` writes the head program — the stylesheet
 * link and a `<meta name="dv-periphery">` stating the manifest, the word and the zoning — and the body
 * program — the docks, the centre reference and the footer. A page can therefore declare the frame in
 * its head and mount it in its body, or let this module do both.
 *
 * The manifest is JSON (engine/ngn/periphery-menus.json): stations, letters, zones, items, events.
 * Expansion is editing that file — a new item is a row, a new event is a row.
 *
 * Light  : a dock glows with its own openness; the centre states what is arriving; the footer keeps the count.
 * Action : pointer distance → openness → dock charge + letter expansion → the frame answers.
 *
 * Prototype lane (.js, zero-dep, UMD). Requires DVEmergentMenu; pairs with DVPeriphery.
 *
 *   DVPeripheryMenus.mount({ field: peripheryField }).then(function (m) { m.announce('Curl Flow', '◈'); });
 */
(function (global) {
  'use strict';

  var doc = global.document;
  var CSS_HREF_DEFAULT = '/pages/periphery.css';
  var MANIFEST_DEFAULT = '/engine/ngn/periphery-menus.json';

  function el(tag, cls, txt) { var e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function rootVar(name) {
    try { return getComputedStyle(doc.documentElement).getPropertyValue(name).trim(); } catch (e) { return ''; }
  }

  // ── the head program: the stylesheet and the statement of the frame ────
  function install(opts) {
    opts = opts || {};
    var href = opts.css || CSS_HREF_DEFAULT;
    if (!doc.querySelector('link[data-dv-periphery]')) {
      var l = doc.createElement('link');
      l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-dv-periphery', '1');
      doc.head.appendChild(l);
    }
    if (!doc.querySelector('meta[name="dv-periphery"]')) {
      var m = doc.createElement('meta');
      m.name = 'dv-periphery';
      m.content = (opts.manifest || MANIFEST_DEFAULT) + ' · DELTAVERSE 0…8 + footer E · head|body|footer';
      doc.head.appendChild(m);
    }
    return href;
  }

  function loadManifest(src) {
    if (src && typeof src === 'object') return Promise.resolve(src);
    return fetch(src || MANIFEST_DEFAULT, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }

  // ── the body program ───────────────────────────────────────────────────
  function build(man, opts) {
    opts = opts || {};
    var field = opts.field || null;
    var host = opts.host || doc.body;
    var menus = {}, order = [];
    var docks = (man.stations || []).filter(function (s) { return !s.reference; });
    var centerSpec = (man.stations || []).filter(function (s) { return s.reference; })[0] || null;

    // place a dock from the frame's published x·y·z, so DOM furniture stands where the pixels do
    function place(el2, anchor) {
      var x = rootVar('--dv-x-' + anchor), y = rootVar('--dv-y-' + anchor);
      if (!x || !y) return false;                        // no frame published yet → default docking
      el2.style.setProperty('--sx', x);
      el2.style.setProperty('--sy', y);
      el2.style.setProperty('--sz', rootVar('--dv-z-' + anchor) || '0');
      el2.style.setProperty('--sd', rootVar('--dv-d-' + anchor) || '1');
      el2.dataset.anchor = anchor;
      return true;
    }

    function mountDock(spec) {
      var items = (spec.items || []).slice();
      // DVEmergentMenu calls select() during mount so the dock opens showing what is already true.
      // That initial call must NOT dispatch: firing eight menus' selected items at load would set the
      // pace, repaint the palette, reset the scope and REBUILD THE FRAME before the page has drawn a
      // frame. `live` opens only once the mount has returned. (It cost a torn-down frame, once.)
      var live = false;
      var m = global.DVEmergentMenu.mount({
        id: 'dv-periphery-' + spec.id,
        anchor: spec.station,
        label: spec.label,
        className: 'dv-em-periphery',
        host: host,
        items: items.map(function (it) { return { id: it.id, label: it.label }; }),
        selected: spec.selected || (items[0] && items[0].id),   // never let a mount change the page silently
        place: function (h, a) {
          h.dataset.zone = spec.zone; h.dataset.letter = spec.letter; h.dataset.aspect = spec.i;
          var hh = h.querySelector('.dv-em-h'); if (hh) hh.dataset.letter = spec.letter;
          return place(h, a);
        },
        onOpen: function (v, a) {
          try { doc.dispatchEvent(new CustomEvent('dv:dock', { detail: { id: spec.id, anchor: a, open: v, i: spec.i } })); } catch (e) {}
          try { doc.dispatchEvent(new CustomEvent('dv:letter', { detail: { index: spec.i, letter: spec.letter, open: v } })); } catch (e) {}
          if (field) field.charge(a, v);
        },
        onSelect: function (it) {
          if (!live) return;                              // the mount's own select() is not a choice
          var decl = items.filter(function (x) { return x.id === it.id; })[0];
          if (!decl || !decl.event) return;
          try { doc.dispatchEvent(new CustomEvent(decl.event, { detail: decl.detail || {} })); } catch (e) {}
          try { doc.dispatchEvent(new CustomEvent('dv:aspect', { detail: { i: spec.i, letter: spec.letter, zone: spec.zone, menu: spec.id, item: it.id } })); } catch (e) {}
        }
      });
      menus[spec.id] = m;
      live = true;
      return m;
    }
    docks.forEach(function (spec) { mountDock(spec); order.push(spec.id); });

    // ── the centre: the reference, index 8, letter S ──────────────────────
    var centre = el('div', 'dv-periphery-centre');
    centre.setAttribute('aria-live', 'polite');
    var cGlyph = el('div', 'dv-pc-glyph', '◈');
    var cName = el('div', 'dv-pc-name', centerSpec ? centerSpec.label : 'S · substrate');
    var cMeta = el('div', 'dv-pc-meta', '');
    var cXyz = el('div', 'dv-pc-xyz', 'x 0.000  y 0.000  z 0.000');
    centre.appendChild(cGlyph); centre.appendChild(cName); centre.appendChild(cMeta); centre.appendChild(cXyz);
    host.appendChild(centre);

    // ── the footer: the tenth letter, the classic close ───────────────────
    var foot = el('footer', 'dv-periphery-footer');
    var fLetter = el('span', 'dv-pf-letter', (man.footer && man.footer.letter) || 'E');
    var fText = el('span', 'dv-pf-text', 'DELTAVERSE · the substrate');
    var fCount = el('span', 'dv-pf-count', '');
    foot.appendChild(fLetter); foot.appendChild(fText); foot.appendChild(fCount);
    host.appendChild(foot);

    // the frame keeps the footer honest: phase, conservation, position
    var bound = {
      'dv:periphery': function (e) {
        var p = (e.detail && e.detail.phase) || '';
        foot.dataset.phase = p;
        centre.classList.toggle('open', p === 'converging' || p === 'held');
      },
      'dv:center': function () { centre.classList.add('full'); setTimeout(function () { centre.classList.remove('full'); }, 700); }
    };
    Object.keys(bound).forEach(function (k) { doc.addEventListener(k, bound[k]); });

    // The readouts and the placement are NOT per-frame work. Reading four custom properties off :root
    // for eight docks every frame is 32 forced style recalculations a frame, for numbers that change
    // when the viewport or the camera changes and at no other time. So: re-place only when the frame's
    // projection actually moved, and let the text settle at ~8Hz, which is as fast as anyone reads.
    var tickRaf = 0, lastSig = '', lastText = 0;
    function tick(now) {
      tickRaf = requestAnimationFrame(tick);
      if (!field) return;
      var sig = field.cssW + 'x' + field.cssH + '@' + field.cam.toFixed(2);
      if (sig !== lastSig) {
        lastSig = sig;
        Object.keys(menus).forEach(function (k) { var m = menus[k]; if (m && m.el) place(m.el, m.anchor()); });
      }
      if (now - lastText < 125) return;
      lastText = now;
      var st = field.stations()[8];
      cXyz.textContent = 'x ' + st.x.toFixed(3) + '  y ' + st.y.toFixed(3) + '  z ' + st.z.toFixed(3) +
        '  ·  C ' + field.cam.toFixed(2) + '  ·  centre ' + (field.centerLight).toFixed(2);
      fCount.textContent = field.phase() + ' · periphery ' + (1 - field.centerLight).toFixed(2);
    }
    if (!opts.static) tickRaf = requestAnimationFrame(tick);

    return {
      menus: menus,
      order: order,
      manifest: man,
      centre: centre,
      footer: foot,
      announce: function (label, glyph, meta) {
        cName.textContent = label || (centerSpec ? centerSpec.label : '');
        cGlyph.textContent = glyph || '◈';
        cMeta.textContent = meta || '';
        if (field) field.announce(label, glyph);
        return this;
      },
      say: function (text) { fText.textContent = text; return this; },
      set: function (id, items) {                       // dynamic item lists (the bundle's own eight)
        var spec = docks.filter(function (s) { return s.id === id; })[0];
        if (!spec) return this;
        var m = menus[id];
        if (m) { try { m.destroy(); } catch (e) {} delete menus[id]; }
        spec.items = items;
        spec.selected = items.filter(function (x) { return x.id === spec.selected; }).length
          ? spec.selected : (items[0] && items[0].id);
        mountDock(spec);                                 // dock, order and scale are persisted by menu id
        return this;
      },
      destroy: function () {
        cancelAnimationFrame(tickRaf);
        Object.keys(bound).forEach(function (k) { doc.removeEventListener(k, bound[k]); });
        Object.keys(menus).forEach(function (k) { try { menus[k].destroy(); } catch (e) {} });
        if (centre.parentNode) centre.parentNode.removeChild(centre);
        if (foot.parentNode) foot.parentNode.removeChild(foot);
      }
    };
  }

  function mount(opts) {
    opts = opts || {};
    if (!global.DVEmergentMenu) return Promise.reject(new Error('DVEmergentMenu required'));
    install(opts);
    return loadManifest(opts.manifest).then(function (man) { return build(man, opts); });
  }

  var DV = { mount: mount, install: install, build: build, version: '1.0.0' };
  if (typeof module !== 'undefined' && module.exports) module.exports = DV;
  global.DVPeripheryMenus = DV;
})(typeof window !== 'undefined' ? window : this);
