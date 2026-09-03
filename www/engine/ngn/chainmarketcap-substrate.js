/*!
 * DeltaVerse nGn — chainmarketcap substrate v2 (the RANKED ORBIT + the CHAIN WEAVE).
 *
 * The substrate made for chainmarketcap / ALLCHAIN (pages/allchain.html): the chain board's own
 * ordering rendered as light, in 3D, answering to the participant. Every chain on the board is a
 * node on an ORBIT circling the void in BOARD ORDER (first → last around the ring), each wearing its
 * coin logo from the DeltaVerse coinlogos collection (openly licensed, /coinlogos/…) as a GLOSSY disc
 * (specular + rim + glass arc), sized by market cap (log), GLOWING in the colour of its actual GAS
 * COIN (ETH blue-violet, BNB gold, BTC orange, POL purple…), rimmed in the active timeframe's price
 * change (5m · 1h · 4h · 24h · 7d — green up, red down, chain-blue unpriced), breathing at the
 * timeframe's period, halo swelling with |Δ%|. Labels ride on backing pills so they read.
 *
 * THE FLIP: when the board's direction reverses (123 ↔ 321, A-Z ↔ Z-A, MCap ▼ ↔ ▲) every node travels
 * around the orbit to its mirrored slot, the flow chevrons reverse, the ordering glyph turns over.
 *
 * THE WEAVE: as data streams in (every feed/pulse, and steadily with time) chain-links form between
 * actual chains — an L2 to the chain whose gas it burns, neighbours in rank, kin by gas coin — link to
 * link to link until the layer is a MESH; then the next layer starts a step up the y axis and weaves
 * into the xyz grid (a stack of woven rings). Old layers dim and recycle so it never stops evolving.
 *
 * PARTICIPANT — all opt-in, degrades to a calm auto-orbit:
 *   pointer   move → parallax + hover pick (card) · drag → orbit · flick → `flip` · click node → `select`
 *             wheel → dolly · keys ← → orbit, ↑ ↓ dolly · zoom(±1) for the on-page + / − control
 *   touch     one finger drag/flick/tap · two fingers = pinch (dolly, the same as + / −) + twist (yaw)
 *   senses    attachSenses(DVDirector.Senses): voaice level → breath/shimmer, bass → bloom, peak → ripple;
 *             faicey proximity = DISTANCE FROM THE VISUAL → the camera dollies in as the face nears,
 *             head x/y → parallax, engagement → brightness; gestures browsUp → `flip`, jawOpen → `timeframe`,
 *             smile → gainers bloom
 *   ambient   attachFrequency(FrequencySource) — the synthetic electric tide when the ears are off
 *   logos     logos({ resolve(chain) → url }) — lazy cache, circular clip; dominant colour sampled when readable
 *
 * Zero-dep UMD, 2D canvas with its own perspective projection. ~30fps cap, pauses when hidden, honours
 * prefers-reduced-motion (no auto-orbit, instant moves — still interactive). Self-demonstrating when unfed.
 *
 *   var f = new DVMarketSubstrate.Field('#chains', { bg:false, y:0.45, scale:0.75, glyph:'above' }).start();
 *   f.feed(sortedChains, { key:'marketcap', dir:'desc', timeframe:'24h' }); f.pulse(3);   // data streamed in
 *   f.on('select', c => …).on('flip', () => …).on('timeframe', () => …).on('hover', c => …);
 *   f.logos({ resolve: c => url }); f.attachSenses(senses); f.attachFrequency(fs); f.zoom(+1);
 */
(function (global) {
  'use strict';

  var UP = { base: '#00CC66', hi: '#7DFFC0' }, DOWN = { base: '#FF4D5A', hi: '#FFA3AA' }, FLAT = { base: '#2F80ED', hi: '#A8D4FF' }, GOLD = '#F7931A';
  var TIMEFRAMES = ['5m', '1h', '4h', '24h', '7d'];
  var PERIOD = { '5m': 0.7, '1h': 1.1, '4h': 1.8, '24h': 2.6, '7d': 5.2 };   // breath period (s) per timeframe
  var HALO = { '5m': 1, '1h': 3, '4h': 6, '24h': 10, '7d': 30 };             // |Δ%| that saturates the halo
  var MAX_NODES = 48, MAX_LAYERS = 6;
  var INTERACTIVE = 'button,a,input,select,textarea,label,.chain-card,.detail-overlay,.detail-overlay-backdrop,.config-bar,.stat-card,.filter-row,.screen-row,.search-box,.popup-overlay,.chain-confirm,.orbit-zoom,.organs,[data-action]';
  // the gas coins' own colours (brand marks) — the glow of a chain is the glow of the coin it burns
  var GAS = { ETH: '#627EEA', BTC: '#F7931A', BNB: '#F3BA2F', POL: '#8247E5', MATIC: '#8247E5', AVAX: '#E84142', SOL: '#9945FF', TRX: '#EF0027', HBAR: '#8259EF',
    XDAI: '#04795B', DAI: '#F5AC37', FTM: '#1969FF', S: '#1969FF', CRO: '#103F68', MNT: '#65B3AE', ARB: '#28A0F0', OP: '#FF0420', ZK: '#8C8DFC', GLMR: '#E1147B', CELO: '#FCFF52', ZIL: '#29CCC4',
    ADA: '#0033AD', XRP: '#23292F', KAVA: '#FF433E', ONE: '#00AEE9', ROSE: '#0092F6', CFX: '#1F2033', TLOS: '#571AFF', WAN: '#2E5AB6', FUSE: '#B4F9BA', KLAY: '#FF3A00', KAIA: '#BFF009', CORE: '#FF9211',
    EGLD: '#23F7DD', BLAST: '#FCFC03', SEI: '#9E1F19', PLS: '#5F2DA8', ASTR: '#1B6DC1', MOVR: '#F2B705', METIS: '#00DACC', ETC: '#3AB83A', AURORA: '#78D64B', OKB: '#3075EE', TAIKO: '#E81899', WLD: '#111111', '0G': '#7B61FF' };

  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function short(n) { return n >= 1e12 ? (n / 1e12).toFixed(2) + 'T' : n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(0) + 'M' : n > 0 ? (n / 1e3).toFixed(0) + 'K' : '—'; }
  function price(n) { return n == null ? '' : n >= 100 ? '$' + Math.round(n).toLocaleString() : n >= 1 ? '$' + n.toFixed(2) : '$' + n.toPrecision(3); }
  function now() { return (global.performance && performance.now) ? performance.now() : Date.now(); }
  function changeOf(c, tf) { var v = c['priceChange' + tf]; return (typeof v === 'number' && isFinite(v)) ? v : null; }
  function hexToRgb(h) { h = (h || '#2F80ED').replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(rgb, a) { return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')'; }
  function lift(rgb, k) { return [Math.round(lerp(rgb[0], 255, k)), Math.round(lerp(rgb[1], 255, k)), Math.round(lerp(rgb[2], 255, k))]; }

  // canned snapshot (approximate, point-in-time) — the self-demo when nothing feeds the substrate
  var DEMO = [
    ['Bitcoin', 'BTC', 0, 1.4e12], ['Ethereum', 'ETH', 1, 2.5e11], ['BNB Smart Chain', 'BNB', 56, 9e10], ['Solana', 'SOL', 501, 7e10],
    ['Tron', 'TRX', 728126428, 2.6e10], ['Avalanche C-Chain', 'AVAX', 43114, 1.4e10], ['Polygon', 'POL', 137, 4e9], ['Mantle', 'MNT', 5000, 4e9],
    ['Cronos', 'CRO', 25, 3.5e9], ['Arbitrum One', 'ARB', 42161, 3e9], ['OP Mainnet', 'OP', 10, 2.5e9], ['Fantom', 'FTM', 250, 2e9],
    ['zkSync Era', 'ZK', 324, 1.5e9], ['Gnosis', 'xDAI', 100, 8e8], ['Blast', 'BLAST', 81457, 4e8], ['Moonbeam', 'GLMR', 1284, 3e8],
    ['Celo', 'CELO', 42220, 3e8], ['Zilliqa', 'ZIL', 32769, 2.5e8], ['Base', 'ETH', 8453, 0], ['Linea', 'ETH', 59144, 0],
    ['Scroll', 'ETH', 534352, 0], ['0G', '0G', 16602, 0], ['Manta Pacific', 'ETH', 169, 0], ['Taiko', 'TAIKO', 167000, 1.2e8]
  ];

  // ── Emitter ──
  function Emitter() { this._h = {}; }
  Emitter.prototype.on = function (ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; };
  Emitter.prototype.off = function (ev, fn) { var a = this._h[ev]; if (a) this._h[ev] = a.filter(function (f) { return f !== fn; }); return this; };
  Emitter.prototype.emit = function (ev, d) { var a = this._h[ev]; if (a) for (var i = 0; i < a.length; i++) { try { a[i](d); } catch (e) {} } };

  // ── the logo cache: lazy, bounded concurrency; samples the dominant colour when the pixels are readable ──
  function LogoCache(max) { this.max = max || 6; this.m = {}; this.q = []; this.busy = 0; }
  LogoCache.prototype.get = function (url) {
    if (!url) return null; var e = this.m[url];
    if (e) return e.ok ? e : null;
    this.m[url] = { ok: false, img: null, pending: true }; this.q.push(url); this._pump(); return null;
  };
  LogoCache.prototype._sample = function (img) {
    try { var c = global.document.createElement('canvas'); c.width = c.height = 12; var x = c.getContext('2d'); x.drawImage(img, 0, 0, 12, 12);
      var d = x.getImageData(0, 0, 12, 12).data, r = 0, g = 0, b = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) { if (d[i + 3] < 120) continue; var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mx - mn < 24 || mx < 40) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      return n > 6 ? [Math.round(r / n), Math.round(g / n), Math.round(b / n)] : null; } catch (e) { return null; }   // cross-origin without CORS → tainted → null
  };
  LogoCache.prototype._pump = function () {
    var self = this;
    while (this.busy < this.max && this.q.length) {
      (function (url) {
        self.busy++; var img = new Image(); img.decoding = 'async';   // no crossOrigin flag: hosts without CORS still draw (the colour sample just returns null there)
        img.onload = function () { self.m[url] = { ok: true, img: img, rgb: self._sample(img) }; self.busy--; self._pump(); };
        img.onerror = function () { self.m[url] = { ok: false, img: null, failed: true }; self.busy--; self._pump(); };
        img.src = url;
      })(this.q.shift());
    }
  };

  function Field(canvas, opts) {
    Emitter.call(this); opts = opts || {};
    this.canvas = typeof canvas === 'string' ? (global.document && document.querySelector(canvas)) : canvas;
    this.reduceMotion = global.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;
    this.bg = !!opts.bg; this.demo = !!opts.demo; this.showTail = opts.tail !== false; this.weaveOn = opts.weave !== false;
    this.y = (typeof opts.y === 'number') ? opts.y : 0.5; this.amp = (typeof opts.amp === 'number') ? opts.amp : 0.02;
    this.scale = (typeof opts.scale === 'number') ? opts.scale : 1; this.glyphPos = opts.glyph === 'above' ? 'above' : 'below'; this.depthRatio = (typeof opts.depth === 'number') ? opts.depth : 0.5;
    this.isInteractive = opts.isInteractive || function (el) { return !!(el && el.closest && el.closest(INTERACTIVE)); };
    this.state = { key: 'marketcap', dir: 'desc', timeframe: '24h' };
    this.nodes = []; this.byId = {}; this.tail = 0; this.total = 0;
    this.cam = { yaw: 0, pitch: 0.34, dolly: 1, tyaw: 0, tpitch: 0.34, tdolly: 1, spin: this.reduceMotion ? 0 : 0.05 };
    this.offset = { x: (opts.offset && opts.offset.x) || 0, y: (opts.offset && opts.offset.y) || 0 };   // CSS px — the orbit is MOVABLE (mode 'move')
    this.dragMode = 'orbit';
    this.par = { x: 0, y: 0 };
    this.energy = { level: 0, bass: 0, ripple: -1, rippleT: 0, bloom: 0, bloomCol: null, bright: 1 };
    this.hover = null; this.ptr = { x: -1, y: -1, down: false, moved: 0, x0: 0, y0: 0, t0: 0, vx: 0, lastX: 0, lastT: 0 };
    this.logoCache = new LogoCache(6); this.resolveLogo = opts.resolveLogo || null; this.senses = null; this.freq = null;
    this._sprites = {}; this._spriteN = 0;   // glossy disc + halo sprites, cached per (logo, colour, size bucket) — gradients drawn once, not per frame
    // the weave: layers of chain-links between actual chains
    this.links = []; this.layer = 0; this.weaveNext = 0; this.weaveBoost = 0; this.weaveRate = opts.weaveRate || 0.45;
    this._flipAt = 0; this._flipFrom = 'desc'; this._raf = 0; this._lastDraw = 0; this._hidden = false; this._demoNext = 0; this._bound = false;
    try { this.ctx = this.canvas && this.canvas.getContext('2d'); } catch (e) { this.ctx = null; }
  }
  Field.prototype = Object.create(Emitter.prototype); Field.prototype.constructor = Field;

  Field.prototype._resize = function () {
    if (!this.canvas) return;
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var w = this.canvas.clientWidth || global.innerWidth, h = this.canvas.clientHeight || global.innerHeight;
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) { this.canvas.width = Math.floor(w * dpr); this.canvas.height = Math.floor(h * dpr); }
    this.dpr = dpr;
  };

  // ── feed / flip / timeframe / pulse (the board contract) ──
  Field.prototype.feed = function (chains, state) {
    var self = this, prev = this.byId;
    state = state || {}; var dirChanged = state.dir && state.dir !== this.state.dir;
    this.state = { key: state.key || this.state.key, dir: state.dir || this.state.dir, timeframe: state.timeframe || this.state.timeframe };
    chains = chains || []; this.total = chains.length;
    var head = chains.slice(0, MAX_NODES); this.tail = Math.max(0, chains.length - head.length);
    var caps = head.map(function (c) { return c.marketCap || 0; }).filter(function (v) { return v > 0; });
    var lo = caps.length ? Math.log10(Math.max(1e5, Math.min.apply(null, caps))) : 5, hi = caps.length ? Math.log10(Math.max.apply(null, caps)) : 12;
    var t = now(); this.byId = {};
    this.nodes = head.map(function (c, i) {
      var id = String(c.chainId != null ? c.chainId : c.name), old = prev[id];
      var cap = c.marketCap || 0, mag = cap > 0 ? clamp((Math.log10(cap) - lo) / Math.max(0.5, hi - lo), 0, 1) : 0;
      var gas = ((c.nativeCurrency && c.nativeCurrency.symbol) || c.symbol || '').toUpperCase();
      var nd = { id: id, chain: c, name: c.name || id, sym: (c.protocolSymbol || gas).toUpperCase(), gas: gas, gasRgb: hexToRgb(GAS[gas] || GAS[(c.protocolSymbol || '').toUpperCase()] || '#2F80ED'), branded: !!(GAS[gas] || GAS[(c.protocolSymbol || '').toUpperCase()]),
        cap: cap, mag: mag, chg: changeOf(c, self.state.timeframe), px: (typeof c.protocolPrice === 'number') ? c.protocolPrice : c.nativePrice,
        rank: i + 1, slot: i, a: old ? old.a : null, from: old ? old.a : null, moveAt: t, ph: old ? old.ph : Math.random() * 6.28, sx: 0, sy: 0, sr: 0, depth: 0, links: old ? old.links : 0 };
      self.byId[id] = nd; return nd;
    });
    this.links = this.links.filter(function (l) { return self.byId[l.a] && self.byId[l.b]; });
    if (dirChanged) this._flipAt = t;
    if (this.hover && !this.byId[this.hover.id]) this.hover = null;
    this.pulse(2);   // data streamed in → the weave grows
    return this;
  };
  Field.prototype.flip = function (dir) {
    if (!dir || dir === this.state.dir) return this;
    this._flipFrom = this.state.dir; this.state.dir = dir; this.nodes.reverse();
    var t = now(); this.nodes.forEach(function (n, i) { n.slot = i; n.rank = i + 1; n.from = n.a; n.moveAt = t; });
    this._flipAt = t; return this;
  };
  Field.prototype.timeframe = function (tf) { if (PERIOD[tf]) { this.state.timeframe = tf; this.nodes.forEach(function (n) { n.chg = changeOf(n.chain, tf); }); } return this; };
  Field.prototype.pulse = function (n) { this.weaveBoost += (n || 1); return this; };
  Field.prototype.zoom = function (dir) { this.cam.tdolly = clamp(this.cam.tdolly * (dir > 0 ? 0.82 : 1.22), 0.5, 2.4); this.emit('view', this.view()); return this; };
  Field.prototype.mode = function (m) { if (m === 'move' || m === 'orbit') this.dragMode = m; return this.dragMode; };
  Field.prototype.setOffset = function (x, y) { this.offset.x = x || 0; this.offset.y = y || 0; this.emit('view', this.view()); return this; };
  Field.prototype.view = function () { return { x: Math.round(this.offset.x), y: Math.round(this.offset.y), dolly: +this.cam.tdolly.toFixed(3) }; };
  Field.prototype.setView = function (v) { if (!v) return this; if (typeof v.x === 'number') this.offset.x = v.x; if (typeof v.y === 'number') this.offset.y = v.y; if (typeof v.dolly === 'number') this.cam.tdolly = clamp(v.dolly, 0.5, 2.4); return this; };
  Field.prototype.logos = function (o) { this.resolveLogo = (o && o.resolve) || null; return this; };
  Field.prototype.attachSenses = function (s) {
    var self = this; this.senses = s || null; if (!s || !s.on) return this;
    s.on('peak', function () { self.energy.ripple = 0; self.energy.rippleT = now(); self.pulse(1); });
    s.on('gesture', function (g) {
      if (!g) return;
      if (g.name === 'browsUp') self.emit('flip', { via: 'gesture:browsUp' });
      else if (g.name === 'jawOpen') self.emit('timeframe', { via: 'gesture:jawOpen' });
      else if (g.name === 'smile') { self.energy.bloom = 1; self.energy.bloomCol = UP; }
    });
    return this;
  };
  Field.prototype.attachFrequency = function (fs) { this.freq = fs || null; return this; };

  // ── the weave: which chains link to which (actual relations) ──
  Field.prototype._kin = function (nd) {
    var self = this, ns = this.nodes, cands = [];
    // 1. the chain whose gas this chain burns (an L2 → its L1): same gas symbol, biggest cap
    if (nd.gas) ns.forEach(function (o) { if (o !== nd && o.gas === nd.gas && o.cap >= nd.cap) cands.push({ n: o, w: 4 }); });
    // 2. rank neighbours (the board's own adjacency)
    ns.forEach(function (o) { if (o !== nd && Math.abs(o.slot - nd.slot) === 1) cands.push({ n: o, w: 2 }); });
    // 3. kin by gas coin family / any chain, weighted by cap
    ns.forEach(function (o) { if (o !== nd) cands.push({ n: o, w: 0.3 + o.mag * 0.7 }); });
    var have = {}; this.links.forEach(function (l) { if (l.layer === self.layer) { if (l.a === nd.id) have[l.b] = 1; if (l.b === nd.id) have[l.a] = 1; } });
    cands = cands.filter(function (c) { return !have[c.n.id]; }); if (!cands.length) return null;
    var tot = cands.reduce(function (s, c) { return s + c.w; }, 0), r = Math.random() * tot;
    for (var i = 0; i < cands.length; i++) { r -= cands[i].w; if (r <= 0) return cands[i].n; } return cands[cands.length - 1].n;
  };
  Field.prototype._weave = function (t) {
    if (!this.weaveOn || this.nodes.length < 2) return;
    var self = this, interval = this.weaveRate / (1 + this.energy.level * 2);
    var budget = 0; if (this.weaveBoost > 0) { budget = Math.min(3, this.weaveBoost); this.weaveBoost -= budget; }
    if (t > this.weaveNext) { budget += 1; this.weaveNext = t + interval; }
    while (budget-- > 0) {
      var inLayer = this.links.filter(function (l) { return l.layer === self.layer; }), deg = {};
      inLayer.forEach(function (l) { deg[l.a] = (deg[l.a] || 0) + 1; deg[l.b] = (deg[l.b] || 0) + 1; });
      var n = this.nodes.length, meshed = this.nodes.every(function (nd) { return (deg[nd.id] || 0) >= 2; }) && inLayer.length >= n;
      if (meshed || inLayer.length >= n * 1.6) {   // the layer is a mesh → the next layer weaves in a step up the grid
        this.layer++; if (this.layer >= MAX_LAYERS) { var oldest = this.layer - MAX_LAYERS; this.links = this.links.filter(function (l) { return l.layer > oldest; }); }
        continue;
      }
      // the least-linked chain reaches out first (a mesh grows from its loose ends)
      var pool = this.nodes.slice().sort(function (a, b) { return (deg[a.id] || 0) - (deg[b.id] || 0) || Math.random() - 0.5; });
      var src = pool[0], dst = this._kin(src); if (!src || !dst) continue;
      this.links.push({ a: src.id, b: dst.id, layer: this.layer, born: t });
    }
  };

  // ── participant input (window-level; only where the page itself isn't interactive) ──
  Field.prototype._bind = function () {
    if (this._bound || !global.addEventListener) return; this._bound = true;
    var self = this, doc = global.document;
    function free(e) { return !self.isInteractive(e.target); }
    global.addEventListener('pointermove', function (e) {
      var W = global.innerWidth || 1, H = global.innerHeight || 1;
      self.ptr.x = e.clientX; self.ptr.y = e.clientY;
      if (!self.senses || !self.senses.state.face.present) { self.par.x = (e.clientX / W) * 2 - 1; self.par.y = (e.clientY / H) * 2 - 1; }
      if (self.ptr.down) {
        var dx = e.clientX - self.ptr.lastX, dt = Math.max(1, now() - self.ptr.lastT);
        if (self.dragMode === 'move' || e.shiftKey) { self.offset.x += dx; self.offset.y += (e.clientY - (self.ptr.lastY == null ? e.clientY : self.ptr.lastY)); self.ptr.lastY = e.clientY; self.ptr.moved += Math.abs(dx) + 1; self.ptr.lastX = e.clientX; self.ptr.lastT = now(); self.ptr.vx = 0; return; }
        self.cam.tyaw += dx * 0.006; self.cam.tpitch = clamp(self.cam.tpitch - (e.clientY - self.ptr.y0) * 0.00025, 0.12, 0.9);
        self.ptr.vx = dx / dt; self.ptr.moved += Math.abs(dx); self.ptr.lastX = e.clientX; self.ptr.lastT = now();
      }
    }, { passive: true });
    global.addEventListener('pointerdown', function (e) {
      if (!free(e) || e.button > 0) return;
      self.ptr.down = true; self.ptr.moved = 0; self.ptr.x0 = e.clientX; self.ptr.y0 = e.clientY; self.ptr.t0 = now(); self.ptr.lastX = e.clientX; self.ptr.lastY = e.clientY; self.ptr.lastT = now(); self.ptr.vx = 0; self.pressed = self.hover;
    }, { passive: true });
    global.addEventListener('pointerup', function (e) {
      if (!self.ptr.down) return; self.ptr.down = false;
      if (self.dragMode === 'move' && self.ptr.moved > 0) { self.emit('view', self.view()); return; }
      var dx = e.clientX - self.ptr.x0, dt = now() - self.ptr.t0;
      if (Math.abs(dx) > 60 && dt < 600 && Math.abs(self.ptr.vx) > 0.35) { self.emit('flip', { via: dx > 0 ? 'flick-right' : 'flick-left' }); return; }
      var pick = self.pressed || self.hover; self.pressed = null;
      if (self.ptr.moved < 6 && pick && free(e)) self.emit('select', pick.chain);
    }, { passive: true });
    global.addEventListener('wheel', function (e) {
      if (!free(e) || (!self.hover && !self._overOrbit(e.clientX, e.clientY))) return;
      self.cam.tdolly = clamp(self.cam.tdolly * (e.deltaY > 0 ? 1.08 : 0.925), 0.5, 2.4);
    }, { passive: true });
    global.addEventListener('keydown', function (e) {
      if (self.isInteractive(e.target) || (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) return;
      if (e.shiftKey && /^Arrow/.test(e.key)) { var st = 20; self.offset.x += e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0; self.offset.y += e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0; self.emit('view', self.view()); return; }
      if (e.key === 'ArrowLeft') self.cam.tyaw -= 0.25; else if (e.key === 'ArrowRight') self.cam.tyaw += 0.25;
      else if (e.key === 'ArrowUp') self.zoom(1); else if (e.key === 'ArrowDown') self.zoom(-1);
      else if (e.key === '+' || e.key === '=') self.zoom(1); else if (e.key === '-') self.zoom(-1);
    });
    var pinch = null;   // two-finger pinch (dolly — the same as + / −) + twist (yaw)
    function tinfo(t) { var dx = t[1].clientX - t[0].clientX, dy = t[1].clientY - t[0].clientY; return { d: Math.hypot(dx, dy), a: Math.atan2(dy, dx) }; }
    global.addEventListener('touchstart', function (e) { if (e.touches.length === 2 && free(e)) pinch = tinfo(e.touches); }, { passive: true });
    global.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && pinch) { var i = tinfo(e.touches); self.cam.tdolly = clamp(self.cam.tdolly * (pinch.d / Math.max(1, i.d)), 0.5, 2.4); self.cam.tyaw += (i.a - pinch.a) * 1.2; pinch = i; self.emit('view', self.view()); }
    }, { passive: true });
    global.addEventListener('touchend', function () { pinch = null; }, { passive: true });
    if (doc) doc.addEventListener('visibilitychange', function () { self._hidden = !!doc.hidden; });
  };
  Field.prototype._overOrbit = function (x, y) { var H = global.innerHeight || 1; return Math.abs(y - (H * this.y + this.offset.y)) < H * 0.16; };

  Field.prototype._demoTick = function (t) {
    if (!this.nodes.length) { var list = DEMO.map(function (d) { return { name: d[0], nativeCurrency: { symbol: d[1] }, chainId: d[2], marketCap: d[3], priceChange24h: (Math.random() - 0.5) * 12, priceChange1h: (Math.random() - 0.5) * 3, priceChange4h: (Math.random() - 0.5) * 6, priceChange5m: (Math.random() - 0.5) * 1, priceChange7d: (Math.random() - 0.5) * 30, nativePrice: d[3] ? d[3] / 1e8 : null }; });
      list.sort(function (a, b) { return b.marketCap - a.marketCap; }); this.feed(list, { key: 'marketcap', dir: 'desc', timeframe: '24h' }); this._demoNext = t + 7; }
    if (t > this._demoNext) { this._demoNext = t + 7; this.timeframe(TIMEFRAMES[(TIMEFRAMES.indexOf(this.state.timeframe) + 1) % TIMEFRAMES.length]); this.flip(this.state.dir === 'desc' ? 'asc' : 'desc'); this.pulse(4); }
  };

  // ── senses → camera / energy (each frame) ──
  Field.prototype._sense = function (dt) {
    var E = this.energy, s = this.senses && this.senses.state, k = 1 - Math.exp(-dt * 6);
    var level = 0, bass = 0, bright = 1;
    if (s && s.audio.active) { level = s.audio.level; bass = s.audio.bands[0] || 0; }
    else if (this.freq) { try { this.freq.update(dt); level = this.freq.energy() * 0.5; bass = (this.freq.bands()[0] || 0) * 0.5; } catch (e) {} }
    E.level = lerp(E.level, clamp(level, 0, 1), k); E.bass = lerp(E.bass, clamp(bass, 0, 1), k);
    if (s && s.face.active && s.face.present) {
      this.cam.tdolly = clamp(1.05 - s.face.proximity * 0.5, 0.5, 2.4);   // distance from the visual → dolly
      this.par.x = lerp(this.par.x, clamp((s.face.head.x - 0.5) * -2.4, -1, 1), k); this.par.y = lerp(this.par.y, clamp((s.face.head.y - 0.5) * 2.4, -1, 1), k);
      bright = 0.8 + 0.5 * (s.face.engagement || 0);
    }
    E.bright = lerp(E.bright, bright, k);
    if (E.ripple >= 0) { E.ripple = (now() - E.rippleT) / 1400; if (E.ripple > 1) E.ripple = -1; }
    if (E.bloom > 0) E.bloom = Math.max(0, E.bloom - dt * 0.7);
  };

  // ── sprites: the glossy disc and the halo are rendered ONCE per (logo · colour · size bucket) and blitted ──
  Field.prototype._sprite = function (key, size, paint) {
    var sp = this._sprites[key]; if (sp) return sp;
    if (this._spriteN > 600) { this._sprites = {}; this._spriteN = 0; }
    var c = global.document.createElement('canvas'); c.width = c.height = Math.max(4, Math.ceil(size)); paint(c.getContext('2d'), c.width);
    this._sprites[key] = c; this._spriteN++; return c;
  };
  Field.prototype._discSprite = function (img, url, glow, r) {
    var bucket = Math.max(8, Math.ceil(r / 4) * 4), key = 'd|' + (url || '') + '|' + glow.join(',') + '|' + bucket;
    return this._sprite(key, bucket * 2, function (x, S) { var R = S / 2, X = R, Y = R;
      x.beginPath(); x.arc(X, Y, R - 0.5, 0, 6.2832); x.closePath(); x.clip();
      var base = x.createRadialGradient(X - R * 0.35, Y - R * 0.4, R * 0.1, X, Y, R); base.addColorStop(0, rgba(lift(glow, 0.55), 1)); base.addColorStop(0.55, rgba(glow, 1)); base.addColorStop(1, rgba([Math.round(glow[0] * 0.25), Math.round(glow[1] * 0.25), Math.round(glow[2] * 0.25)], 1));
      x.fillStyle = base; x.fillRect(0, 0, S, S);
      if (img) { try { x.drawImage(img, X - R * 0.86, Y - R * 0.86, R * 1.72, R * 1.72); } catch (e) {} }
      var gl = x.createLinearGradient(X, Y - R, X, Y + R * 0.1); gl.addColorStop(0, 'rgba(255,255,255,0.55)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gl; x.beginPath(); x.ellipse(X, Y - R * 0.45, R * 0.8, R * 0.5, 0, 0, 6.2832); x.fill();
      var sh = x.createRadialGradient(X, Y + R * 0.3, R * 0.4, X, Y, R); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.45)'); x.fillStyle = sh; x.fillRect(0, 0, S, S);
      x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = Math.max(1, R * 0.06); x.beginPath(); x.arc(X, Y, R * 0.78, -2.4, -1.35); x.stroke(); });
  };
  Field.prototype._haloSprite = function (glow) {
    var key = 'h|' + glow.join(','); return this._sprite(key, 96, function (x, S) { var R = S / 2; var hg = x.createRadialGradient(R, R, R * 0.14, R, R, R); hg.addColorStop(0, rgba(lift(glow, 0.35), 0.55)); hg.addColorStop(0.45, rgba(glow, 0.28)); hg.addColorStop(1, rgba(glow, 0)); x.fillStyle = hg; x.fillRect(0, 0, S, S); });
  };

  // a chain-link (stadium) in screen space
  function stadium(ctx, x, y, ang, w, h, tube, style) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = tube; ctx.strokeStyle = style;
    ctx.beginPath(); ctx.moveTo(-w + h, -h); ctx.lineTo(w - h, -h); ctx.arc(w - h, 0, h, -Math.PI / 2, Math.PI / 2); ctx.lineTo(-w + h, h); ctx.arc(-w + h, 0, h, Math.PI / 2, -Math.PI / 2); ctx.closePath(); ctx.stroke(); ctx.restore();
  }
  function pill(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill(); }

  // ── the draw ──
  Field.prototype._draw = function (tnow) {
    var s = this; this._raf = global.requestAnimationFrame(function (n) { s._draw(n); });
    if (this._hidden) return;
    if (this._lastDraw && (tnow - this._lastDraw) < (1000 / 30)) return;
    var dt = this._lastDraw ? Math.min(0.1, (tnow - this._lastDraw) / 1000) : 0.033; this._lastDraw = tnow; this._resize();
    var ctx = this.ctx, W = this.canvas.width, H = this.canvas.height, t = tnow / 1000, dpr = this.dpr || 1;
    if (this.demo) this._demoTick(t);
    this._sense(dt); this._weave(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    if (this.bg) { var bg = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.8); bg.addColorStop(0, '#0d1117'); bg.addColorStop(0.7, '#05060b'); bg.addColorStop(1, '#000'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
    var n = this.nodes.length; if (!n) return;
    var unit = Math.min(W, H), desc = this.state.dir === 'desc', E = this.energy, tf = this.state.timeframe;
    var period = PERIOD[tf] || 2.6, MOVE = this.reduceMotion ? 0 : 1100;
    var flipK = this._flipAt ? clamp((tnow - this._flipAt) / 800, 0, 1) : 1, flipping = flipK < 1 && !this.reduceMotion;

    var cam = this.cam, kc = this.reduceMotion ? 1 : 1 - Math.exp(-dt * 5);
    if (!this.ptr.down && !this.hover) cam.tyaw += cam.spin * dt * (desc ? 1 : -1) * (1 + E.level * 1.5);
    cam.yaw = lerp(cam.yaw, cam.tyaw + this.par.x * 0.35, kc); cam.pitch = lerp(cam.pitch, clamp(cam.tpitch + this.par.y * 0.12, 0.1, 1.1), kc); cam.dolly = lerp(cam.dolly, cam.tdolly, kc);

    // the orbit: an ellipse in 3D (Rx across, Rz deep), a slight helix by rank, perspective-projected; layers stack up the y axis
    var cx = W / 2 + this.offset.x * dpr, cy = H * this.y + this.offset.y * dpr, Rx = W * 0.44 / cam.dolly, Rz = Rx * this.depthRatio, f = unit * 1.6, step = unit * 0.045 / cam.dolly;
    var arc = Math.PI * 2 * (n >= MAX_NODES ? 0.97 : Math.min(0.97, 0.35 + n / MAX_NODES * 0.62));
    function project(a, y) {
      var x = Math.cos(a) * Rx, z = Math.sin(a) * Rz;
      var yy = y * Math.cos(cam.pitch) - z * Math.sin(cam.pitch), zz = y * Math.sin(cam.pitch) + z * Math.cos(cam.pitch);
      var p = f / (f + zz + Rz); return { x: cx + x * p, y: cy + yy * p, p: p, z: zz };
    }
    var flow = desc ? 1 : -1, a0 = Math.PI * 0.5 + cam.yaw;
    var maxR = unit * 0.028 * this.scale, minR = unit * 0.007 * this.scale;
    for (var i = 0; i < n; i++) { var nd = this.nodes[i];
      var target = a0 + flow * ((nd.slot + 0.5) / n - 0.5) * arc, m = MOVE ? clamp((tnow - nd.moveAt) / MOVE, 0, 1) : 1;
      if (nd.a == null || nd.from == null) { nd.a = target; nd.from = target; }
      var delta = target - nd.from; while (delta > Math.PI) delta -= Math.PI * 2; while (delta < -Math.PI) delta += Math.PI * 2;
      nd.a = nd.from + delta * ease(m);
      // higher cap CLIMBS OVER lower cap: lift by market-cap magnitude (+ a faint helix by slot, + the bass shiver)
      var y0 = -nd.mag * unit * 0.075 / cam.dolly + (nd.slot / n - 0.5) * H * this.amp - (E.bass * unit * 0.02) * Math.sin(nd.a * 3 + t * 4);
      var pr = project(nd.a, y0); nd.sx = pr.x; nd.sy = pr.y; nd.depth = pr.p; nd.y0 = y0;
      var breath = 0.5 + 0.5 * Math.sin((t / period) * Math.PI * 2 + nd.ph);
      nd.sr = (minR + (maxR - minR) * nd.mag) * (0.85 + 0.15 * breath + E.level * 0.25) * pr.p * (this.hover === nd ? 1.35 : 1); nd.breath = breath;
    }
    if (!this.ptr.down && this.ptr.x >= 0) { var best = null, bd = 1e9, px = this.ptr.x * dpr, py = this.ptr.y * dpr;
      for (var h = 0; h < n; h++) { var hn = this.nodes[h], d = Math.hypot(hn.sx - px, hn.sy - py) - hn.sr; if (d < 14 * dpr && (best == null || d - hn.depth * 20 < bd)) { best = hn; bd = d - hn.depth * 20; } }
      if (best !== this.hover) { this.hover = best; this.emit('hover', best ? best.chain : null); } }

    // ── the xyz grid: one faint ring per woven layer, stacked up the y axis ──
    var STEPS = 90, lay;
    for (lay = 0; lay <= this.layer && lay < this.layer + 1; lay++) { var ly = -(lay) * step, age = this.layer - lay, la = clamp(0.14 - age * 0.02, 0.03, 0.14) + (lay === this.layer ? E.level * 0.2 : 0);
      ctx.lineWidth = Math.max(1, unit * 0.0022); ctx.beginPath();
      for (var q = 0; q <= STEPS; q++) { var qp = project(a0 + flow * (q / STEPS - 0.5) * arc, ly); if (q) ctx.lineTo(qp.x, qp.y); else ctx.moveTo(qp.x, qp.y); }
      ctx.strokeStyle = 'rgba(86,204,242,' + la + ')'; ctx.stroke(); }
    // flow chevrons on the base ring
    var chev = 16; ctx.strokeStyle = 'rgba(86,204,242,0.55)';
    for (var c = 0; c < chev; c++) { var cu = ((c / chev) + t * 0.06) % 1; var ca = a0 + flow * (cu - 0.5) * arc, cp = project(ca, 0), cp2 = project(ca + flow * 0.02, 0);
      var cs = unit * 0.007 * cp.p * (flipping ? (1 - flipK) * 0.5 + 0.5 : 1), ang = Math.atan2(cp2.y - cp.y, cp2.x - cp.x);
      ctx.save(); ctx.translate(cp.x, cp.y); ctx.rotate(ang); ctx.globalAlpha = (0.2 + 0.25 * Math.sin(t * 2 + c)) * cp.p; ctx.lineWidth = Math.max(1, unit * 0.002); ctx.beginPath(); ctx.moveTo(-cs, -cs); ctx.lineTo(cs, 0); ctx.lineTo(-cs, cs); ctx.stroke(); ctx.restore(); }
    if (E.ripple >= 0) { var ra = a0 + flow * (E.ripple - 0.5) * arc, rp = project(ra, 0); var rg = ctx.createRadialGradient(rp.x, rp.y, 0, rp.x, rp.y, unit * 0.06 * rp.p);
      rg.addColorStop(0, 'rgba(255,255,255,0.7)'); rg.addColorStop(0.4, 'rgba(86,204,242,0.35)'); rg.addColorStop(1, 'transparent'); ctx.globalAlpha = 1 - E.ripple; ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(rp.x, rp.y, unit * 0.06 * rp.p, 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = 1;

    // ── the weave: chain-links between actual chains, layer by layer up the grid (older layers dimmer) ──
    if (this.links.length) { var LW = unit * 0.011 / cam.dolly, LH = LW * 0.46, TUBE = Math.max(1, unit * 0.0035 / cam.dolly);
      var segs = this.links.map(function (l) { var A = s.byId[l.a], B = s.byId[l.b]; if (!A || !B) return null; var ly = -l.layer * step, top = Math.max(A.mag, B.mag);
        // the link bends: its crown climbs by the HIGHER cap of its two chains, so big chains arch over small ones
        var ma = (A.a + B.a) / 2; if (Math.abs(A.a - B.a) > Math.PI) ma += Math.PI;
        var pa = project(A.a, A.y0 + ly), pb = project(B.a, B.y0 + ly), pm = project(ma, Math.min(A.y0, B.y0) + ly - top * unit * 0.06 / cam.dolly - step * 0.35);
        return { l: l, A: A, B: B, pa: pa, pb: pb, pm: pm, top: top, depth: (pa.p + pb.p) / 2 }; }).filter(Boolean).sort(function (a, b) { return (a.top - b.top) || (a.depth - b.depth); });
      function bez(sg, u) { var w = 1 - u; return { x: w * w * sg.pa.x + 2 * w * u * sg.pm.x + u * u * sg.pb.x, y: w * w * sg.pa.y + 2 * w * u * sg.pm.y + u * u * sg.pb.y, p: lerp(sg.pa.p, sg.pb.p, u) }; }
      for (var si = 0; si < segs.length; si++) { var sg = segs[si], grow = clamp((t - sg.l.born) / 0.9, 0, 1), age = this.layer - sg.l.layer;
        var len = (Math.hypot(sg.pm.x - sg.pa.x, sg.pm.y - sg.pa.y) + Math.hypot(sg.pb.x - sg.pm.x, sg.pb.y - sg.pm.y)) * grow, count = Math.max(1, Math.min(11, Math.floor(len / (LW * 1.5 * sg.depth))));
        var alpha = clamp((0.8 - age * 0.11), 0.12, 0.8) * clamp((sg.depth - 0.4) / 0.6, 0.3, 1) * E.bright;
        var ca = sg.A.rgb || sg.A.gasRgb, cb = sg.B.rgb || sg.B.gasRgb;   // colours of the chains, from their coin logos
        for (var li = 0; li < count; li++) { var u = grow * (li + 0.5) / count, p0 = bez(sg, Math.max(0, u - 0.01)), p1 = bez(sg, Math.min(1, u + 0.01)), pc = bez(sg, u);
          var rgb = [Math.round(lerp(ca[0], cb[0], u)), Math.round(lerp(ca[1], cb[1], u)), Math.round(lerp(ca[2], cb[2], u))], ang2 = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          ctx.globalAlpha = alpha; stadium(ctx, pc.x, pc.y, ang2 + (li % 2) * 0.3, LW * pc.p, LH * pc.p, TUBE * pc.p, rgba(lift(rgb, 0.22), 0.95)); }
        // a data pulse travelling the link
        if (grow >= 1 && age < 2) { var pu = ((t * 0.35) + si * 0.13) % 1, pp = bez(sg, pu); ctx.globalAlpha = 0.85 * alpha; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(pp.x, pp.y, TUBE * 0.9, 0, 6.2832); ctx.fill(); }
      }
      ctx.globalAlpha = 1; }

    // ── nodes back → front: gas-coin glow · glossy logo disc · Δ rim · pill labels ──
    var order = this.nodes.slice().sort(function (a, b) { return a.depth - b.depth; });
    var fs = Math.max(11 * dpr, unit * 0.013 * Math.max(0.8, this.scale));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var k = 0; k < order.length; k++) { var nd2 = order[k], r = nd2.sr, X = nd2.sx, Y = nd2.sy, depthA = clamp((nd2.depth - 0.45) / 0.55, 0.3, 1) * E.bright;
      var col = nd2.chg == null ? FLAT : nd2.chg >= 0 ? UP : DOWN, mag = Math.abs(nd2.chg || 0);
      var entry = this.resolveLogo ? this.logoCache.get(this.resolveLogo(nd2.chain)) : null, img = entry && entry.img;
      var glow = (entry && entry.rgb && !nd2.branded) ? entry.rgb : nd2.gasRgb;   // the gas coin's own colour (sampled from the mark when readable)
      nd2.rgb = glow;
      var halo = clamp(mag / (HALO[tf] || 10), 0, 1) + E.bass * 0.4 + (E.bloom > 0 && nd2.chg > 0 ? E.bloom * 0.8 : 0);
      var hR = r * (2.2 + 2.6 * halo);
      ctx.globalAlpha = (0.35 + 0.45 * halo + 0.1 * nd2.breath) * depthA; ctx.drawImage(this._haloSprite(glow), X - hR, Y - hR, hR * 2, hR * 2);
      // the glossy disc (cached sprite: base sheen · logo · glass highlight · inner shadow · specular arc)
      ctx.globalAlpha = 0.97 * depthA; ctx.drawImage(this._discSprite(img, img ? this.resolveLogo(nd2.chain) : '', glow, r), X - r, Y - r, r * 2, r * 2);
      if (!img && nd2.sym && r > fs * 0.8) { ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = '700 ' + Math.round(Math.min(fs, r * 0.7)) + 'px ui-monospace, monospace'; ctx.fillText(nd2.sym.slice(0, 5), X, Y); }
      // the Δ rim (market) over the gas glow (identity)
      ctx.lineWidth = Math.max(1.2, r * 0.13); ctx.strokeStyle = col.base; ctx.beginPath(); ctx.arc(X, Y, r + ctx.lineWidth * 0.5, 0, 6.2832); ctx.stroke();
      ctx.lineWidth = Math.max(1, r * 0.05); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(X, Y, r + ctx.lineWidth, 0, 6.2832); ctx.stroke();
      if (nd2.rank === 1) { ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(1, unit * 0.002); ctx.beginPath(); ctx.arc(X, Y, r + r * 0.32, 0, 6.2832); ctx.stroke(); }
      // labels on pills (front half only; top ranks / big / hovered)
      if ((nd2.rank <= 24 || r > unit * 0.014) && nd2.depth > 0.55 && this.hover !== nd2) { var stag = (nd2.slot % 2) * fs * 1.25, lf = Math.round(fs * (0.8 + 0.2 * nd2.depth));
        var lbl = String(nd2.rank) + (nd2.sym ? ' · ' + nd2.sym : ''); ctx.font = '600 ' + lf + 'px ui-monospace, monospace'; var lw = ctx.measureText(lbl).width + lf, ly2 = Y - r - lf * 0.9 - stag;
        ctx.globalAlpha = 0.9 * depthA; ctx.fillStyle = 'rgba(5,8,16,0.8)'; pill(ctx, X - lw / 2, ly2 - lf * 0.7, lw, lf * 1.4, lf * 0.7);
        ctx.fillStyle = '#fff'; ctx.fillText(lbl, X, ly2);
        if (nd2.chg != null && nd2.rank <= 12) { var cl = (nd2.chg >= 0 ? '+' : '') + nd2.chg.toFixed(1) + '%', cf = Math.round(lf * 0.9); ctx.font = '600 ' + cf + 'px ui-monospace, monospace'; var cw = ctx.measureText(cl).width + cf, cy2 = Y + r + cf * 1.0 + stag;
          ctx.fillStyle = 'rgba(5,8,16,0.8)'; pill(ctx, X - cw / 2, cy2 - cf * 0.7, cw, cf * 1.4, cf * 0.7); ctx.fillStyle = col.hi; ctx.fillText(cl, X, cy2); } }
      ctx.globalAlpha = 1;
    }

    if (this.showTail && this.tail > 0) { var dots = Math.min(28, this.tail); ctx.fillStyle = 'rgba(86,204,242,0.4)';
      for (var d2 = 0; d2 < dots; d2++) { var ta = a0 + flow * (0.5 * arc + (d2 + 1) * 0.018), tp = project(ta, 0); ctx.globalAlpha = 0.4 * (1 - d2 / dots) * tp.p; ctx.beginPath(); ctx.arc(tp.x, tp.y, unit * 0.002 * tp.p, 0, 6.2832); ctx.fill(); }
      ctx.globalAlpha = 1; }

    // hover card
    if (this.hover) { var hv = this.hover, lines = [hv.name, (hv.sym ? hv.sym + ' ' : '') + price(hv.px) + (hv.gas && hv.gas !== hv.sym ? ' · gas ' + hv.gas : ''), 'cap ' + short(hv.cap) + (hv.chg != null ? ' · ' + tf + ' ' + (hv.chg >= 0 ? '+' : '') + hv.chg.toFixed(2) + '%' : ''), '#' + hv.rank + ' of ' + this.total + ' · click for details'];
      ctx.font = Math.round(fs) + 'px ui-monospace, monospace'; var wmax = 0; lines.forEach(function (l) { wmax = Math.max(wmax, ctx.measureText(l).width); });
      var bw = wmax + fs * 2, bh = fs * 1.5 * lines.length + fs, bx = clamp(hv.sx - bw / 2, fs, W - bw - fs), by = hv.sy - hv.sr - bh - fs * 1.4; if (by < fs) by = hv.sy + hv.sr + fs * 1.4;
      ctx.globalAlpha = 0.94; ctx.fillStyle = 'rgba(8,10,22,0.94)'; ctx.strokeStyle = rgba(hv.gasRgb, 0.9); ctx.lineWidth = 1.5; pill(ctx, bx, by, bw, bh, fs * 0.6); ctx.stroke();
      ctx.textAlign = 'left'; lines.forEach(function (l, li) { ctx.fillStyle = li === 0 ? '#fff' : 'rgba(255,255,255,0.78)'; ctx.font = (li === 0 ? '600 ' : '') + Math.round(fs) + 'px ui-monospace, monospace'; ctx.fillText(l, bx + fs, by + fs * 1.1 + li * fs * 1.5); });
      ctx.textAlign = 'center'; ctx.globalAlpha = 1;
      if (global.document && global.document.body) global.document.body.style.cursor = 'pointer'; }
    else if (global.document && global.document.body && global.document.body.style.cursor === 'pointer') global.document.body.style.cursor = '';

    // the ordering glyph turns over on the flip: "123 · A→Z" ↔ "321 · Z→A" (+ key · timeframe · weave · senses)
    var g = desc ? '321 · Z→A' : '123 · A→Z', keyLbl = { marketcap: 'MCAP', price: 'PRICE', change: 'Δ' + tf.toUpperCase(), volume: 'VOL', name: 'NAME', chainid: 'CHAIN ID', rpc_count: 'RPCS' }[this.state.key] || String(this.state.key).toUpperCase();
    var sst = this.senses && this.senses.state, organs = sst ? ((sst.audio.active ? ' · 👂' : '') + (sst.face.active ? (sst.face.present ? ' · 👁 ' + Math.round(sst.face.proximity * 100) + '%' : ' · 👁 —') : '')) : '';
    var padX = W * 0.06, gy = this.glyphPos === 'above' ? (cy - Rz * Math.sin(cam.pitch) * 0.9 - unit * 0.075) : (cy + Rz * Math.sin(cam.pitch) + unit * 0.08);
    ctx.save(); ctx.translate(W - padX, gy); var sc = flipping ? Math.cos(flipK * Math.PI) : 1; ctx.scale(1, Math.abs(sc) < 0.05 ? 0.05 : sc);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(5,8,16,0.7)'; var gf = Math.round(unit * 0.022), gtxt = (flipping && flipK < 0.5 ? (this._flipFrom === 'desc' ? '321 · Z→A' : '123 · A→Z') : g);
    ctx.font = '600 ' + gf + 'px ui-monospace, monospace'; var gw = ctx.measureText(gtxt).width; ctx.globalAlpha = 0.85; pill(ctx, -gw - gf * 0.6, -gf * 0.75, gw + gf * 1.2, gf * 1.5, gf * 0.5);
    ctx.fillStyle = '#7DDBF7'; ctx.fillText(gtxt, 0, 0);
    ctx.globalAlpha = 0.75; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = Math.round(unit * 0.012) + 'px ui-monospace, monospace';
    ctx.fillText(keyLbl + (desc ? ' ▼' : ' ▲') + ' · ' + tf + ' · ' + this.total + ' chains · weave L' + (this.layer + 1) + '/' + this.links.length + organs + (this.dragMode === 'move' ? ' · ✥ drag to move' : ''), 0, unit * 0.026);
    ctx.restore();
  };

  Field.prototype.start = function () {
    if (!this.ctx || this._raf) return this; this._resize(); this._bind();
    var self = this; global.addEventListener && global.addEventListener('resize', function () { self._resize(); });
    if (global.document) this._hidden = !!global.document.hidden;
    if (this.reduceMotion && this.demo) this._demoTick(0);
    var s = this; this._raf = global.requestAnimationFrame(function (n) { s._draw(n); }); return this;
  };
  Field.prototype.stop = function () { if (this._raf) global.cancelAnimationFrame(this._raf); this._raf = 0; return this; };

  var DVMarketSubstrate = { Field: Field, LogoCache: LogoCache, DEMO: DEMO, GAS: GAS, TIMEFRAMES: TIMEFRAMES, PERIOD: PERIOD, MAX_NODES: MAX_NODES, version: '2.0.0' };
  if (typeof module !== 'undefined' && module.exports) module.exports = DVMarketSubstrate;
  global.DVMarketSubstrate = DVMarketSubstrate;
})(typeof window !== 'undefined' ? window : this);
