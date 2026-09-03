/*!
 * DeltaVerse nGn — the participant model (DVParticipant: the sequence learns who is watching).
 *
 * WHAT THIS IS, PLAINLY. Not a neural network and not a service: a CONTEXTUAL BANDIT with a
 * Beta–Bernoulli posterior per (mode, family), sampled by Thompson sampling, running entirely in the
 * browser. Nothing is uploaded, nothing is fetched, no model is downloaded; the whole state is a few
 * dozen numbers in localStorage that the participant can read (`explain()`) and delete (`reset()`).
 * It is small enough to be honest about, which is the point — a substrate that changes how it treats
 * you should be able to say why.
 *
 * WHAT IT DECIDES. Three things, in ascending order of liberty:
 *
 *   1. PACE   — how long a substrate holds. `dwellFor()` returns base × m(p), m spanning the golden
 *               interval [1/φ, φ] on the posterior mean. Attention buys time; indifference spends it.
 *   2. WEIGHT — how the frame transitions. `transitFor()` lengthens the return to the centre when the
 *               participant is engaged and cuts it short when they are not.
 *   3. ORDER  — opt-in ("follow me"). `arrange()` permutes ONLY slots 2–7 of a bundle, which are
 *               fillers by construction. Slot 1 stays the verb and slot 8 stays the ground, the eight
 *               members are the same eight and the emerged theme is unchanged, so the rule of the
 *               sequence is untouched: the bundle is still the bundle, read in a different order.
 *               It will not reorder bundles and it will not substitute a substrate. Those are the
 *               sequence's to decide, not the model's.
 *
 * THE CONTEXT is the participant's mode, read from what is actually observable:
 *   absent   — no face, no pointer, no voice for a while. The frame should not perform to an empty room.
 *   calm     — present, quiet, still.
 *   engaged  — leaning in, speaking, reaching, opening docks.
 *
 * THE REWARD is attention over one dwell, in [0,1]: presence (face or pointer), activity (menus,
 * gestures, pointer travel), voice level, and completion. An explicit SKIP is a zero — the clearest
 * signal a participant ever gives — and it is weighted as one full observation, not discounted.
 *
 * FORGETTING. Every observation decays the posterior by λ = 0.995 before adding to it, so the model
 * tracks the participant's current mood rather than averaging their history. A returning visitor is
 * recognised, not fossilised.
 *
 * Light  : nothing. This module draws nothing — it only ever changes how long, how hard, in what order.
 * Action : begin(entry) → observe(kind) … → end({skipped}) → the posterior moves.
 *
 * Prototype lane (.js, zero-dep, UMD).
 *   var p = DVParticipant.create({ senses: director.senses });
 *   p.begin(entry); … p.end({ skipped: false });  p.dwellFor(entry, 6000);  p.explain();
 */
(function (global) {
  'use strict';

  var PHI = 1.6180339887498949;
  var KEY = 'dv_participant_v1';
  var LAMBDA = 0.995;                 // forgetting: the model tracks a mood, not a life
  var MODES = ['absent', 'calm', 'engaged'];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ── randomness (seedable, so the maths can be tested) ──────────────────
  function Rng(seed) {
    this.s = (seed == null ? (Date.now() ^ 0x9e3779b9) : seed) >>> 0;
    if (!this.s) this.s = 0x9e3779b9;
  }
  Rng.prototype.next = function () {                       // xorshift32 — enough for sampling
    var x = this.s;
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    this.s = x;
    return x / 4294967296;
  };
  Rng.prototype.normal = function () {                     // Box–Muller
    var u = 1 - this.next(), v = this.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307179586 * v);
  };
  // Marsaglia–Tsang gamma, shape a > 0
  Rng.prototype.gamma = function (a) {
    if (a < 1) return this.gamma(1 + a) * Math.pow(this.next() || 1e-12, 1 / a);
    var d = a - 1 / 3, c = 1 / Math.sqrt(9 * d), x, v, u;
    for (;;) {
      do { x = this.normal(); v = 1 + c * x; } while (v <= 0);
      v = v * v * v; u = this.next();
      if (u < 1 - 0.0331 * x * x * x * x) return d * v;
      if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  };
  Rng.prototype.beta = function (a, b) {
    var x = this.gamma(a), y = this.gamma(b);
    return (x + y) > 0 ? x / (x + y) : 0.5;
  };

  // ── the model ──────────────────────────────────────────────────────────
  function Participant(opts) {
    opts = opts || {};
    this.rng = new Rng(opts.seed);
    this.senses = opts.senses || null;
    this.post = {};                                        // 'mode|family' → { a, b, n }
    this.mode_ = 'calm';
    this.followOn = false;
    this.pacingOn = true;
    this.session = { starts: 0, skips: 0, completes: 0 };
    this.cur = null;
    this._lastAct = Date.now();
    this._load();
  }

  Participant.prototype._key = function (mode, family) { return mode + '|' + (family || 'unknown'); };
  Participant.prototype._cell = function (mode, family) {
    var k = this._key(mode, family);
    if (!this.post[k]) this.post[k] = { a: 1, b: 1, n: 0 };   // uniform prior: it knows nothing, and says so
    return this.post[k];
  };

  Participant.prototype._load = function () {
    try {
      var raw = JSON.parse(global.localStorage.getItem(KEY) || 'null');
      if (raw && raw.post) { this.post = raw.post; this.followOn = !!raw.follow; this.pacingOn = raw.pacing !== false; }
    } catch (e) {}
  };
  Participant.prototype._save = function () {
    try { global.localStorage.setItem(KEY, JSON.stringify({ post: this.post, follow: this.followOn, pacing: this.pacingOn })); } catch (e) {}
  };
  Participant.prototype.reset = function () {
    this.post = {}; this.session = { starts: 0, skips: 0, completes: 0 };
    try { global.localStorage.removeItem(KEY); } catch (e) {}
    return this;
  };

  // ── the context ────────────────────────────────────────────────────────
  Participant.prototype.mode = function () {
    var s = this.senses && this.senses.state;
    var idle = Date.now() - this._lastAct;
    var face = s && s.face && s.face.present;
    var voice = s ? (s.audio.level || 0) : 0;
    var lean = s && s.face ? (s.face.engagement || 0) : 0;
    if (!face && idle > 45000) this.mode_ = 'absent';
    else if ((face && lean > 0.5) || voice > 0.16 || idle < 4000) this.mode_ = 'engaged';
    else this.mode_ = 'calm';
    return this.mode_;
  };

  // ── one dwell ──────────────────────────────────────────────────────────
  Participant.prototype.begin = function (entry, plannedMs) {
    this.cur = {
      entry: entry || {}, family: (entry && entry.family) || 'unknown',
      mode: this.mode(), t0: Date.now(),
      acts: 0, gestures: 0, menus: 0, pointer: 0, voice: 0, samples: 0, present: 0,
      plannedS: plannedMs ? plannedMs / 1000 : 6,
      faceAvail: !!(this.senses && this.senses.state && this.senses.state.face.active),
      audioAvail: !!(this.senses && this.senses.state && this.senses.state.audio.active)
    };
    this.session.starts++;
    return this;
  };

  // kinds: 'pointer' | 'menu' | 'gesture' | 'key' | 'peak'
  Participant.prototype.observe = function (kind, v) {
    this._lastAct = Date.now();
    var c = this.cur; if (!c) return this;
    c.acts++;
    if (kind === 'gesture' || kind === 'peak') c.gestures++;
    else if (kind === 'menu') c.menus++;
    else if (kind === 'pointer') c.pointer += (v == null ? 1 : v);
    return this;
  };

  // called on a timer while a substrate holds the stage — samples the senses
  Participant.prototype.sample = function () {
    var c = this.cur; if (!c) return this;
    var s = this.senses && this.senses.state;
    c.samples++;
    if (s) {
      c.voice += clamp(s.audio.level || 0, 0, 1);
      if (s.face && s.face.present) c.present++;
    }
    return this;
  };

  // the reward: attention over one dwell, in [0,1].
  // Only channels that were actually AVAILABLE are scored, and the weights are renormalised over them.
  // A participant who never granted the camera must not be read as permanently inattentive — the
  // absence of a signal is not evidence against them.
  Participant.prototype._reward = function (c, skipped) {
    if (skipped) return 0;                                   // the clearest signal a participant gives
    var dur = Math.max(1, Date.now() - c.t0) / 1000;
    var num = 0, den = 0;
    function ch(w, v) { num += w * clamp(v, 0, 1); den += w; }

    // Letting a substrate play out is itself a weak positive — a passive full dwell with no senses
    // granted lands just above the 0.5 prior, so a quiet watcher does not erode every family they see.
    ch(0.30, clamp((c.menus * 0.34 + c.gestures * 0.25 + Math.min(c.pointer, 40) / 40 * 0.4), 0, 1));
    ch(0.34, clamp(dur / (c.plannedS || 6), 0, 1));
    if (c.faceAvail && c.samples) ch(0.24, c.present / c.samples);
    if (c.audioAvail && c.samples) ch(0.12, c.voice / c.samples * 3);

    if (!den) return 0.5;                                    // nothing observable at all → the prior
    return clamp(num / den, 0, 1);
  };

  Participant.prototype.end = function (o) {
    o = o || {};
    var c = this.cur; if (!c) return 0;
    var r = this._reward(c, !!o.skipped);
    var cell = this._cell(c.mode, c.family);
    cell.a = 1 + (cell.a - 1) * LAMBDA + r;                  // decay the evidence, then add today's
    cell.b = 1 + (cell.b - 1) * LAMBDA + (1 - r);
    cell.n++;
    if (o.skipped) this.session.skips++; else this.session.completes++;
    this.cur = null;
    this._save();
    return r;
  };

  // ── what the model is for ──────────────────────────────────────────────
  Participant.prototype.expect = function (family, mode) {
    var c = this._cell(mode || this.mode_, family);
    return c.a / (c.a + c.b);                                // posterior mean
  };
  Participant.prototype.sampleFamily = function (family, mode) {
    var c = this._cell(mode || this.mode_, family);
    return this.rng.beta(c.a, c.b);                          // Thompson: explore in proportion to doubt
  };

  // dwell: base × m(p), m spanning the golden interval [1/φ, φ]
  Participant.prototype.dwellFor = function (entry, base) {
    base = base || 6000;
    if (!this.pacingOn) return base;
    var p = this.expect((entry && entry.family) || 'unknown', this.mode());
    var m = (1 / PHI) + p * (PHI - 1 / PHI);
    if (this.mode_ === 'absent') m *= 1 / PHI;               // nobody is there; do not linger
    return Math.round(clamp(base * m, base / (PHI * PHI), base * PHI));
  };

  // the frame's own weight: an engaged participant gets the full return to the centre
  Participant.prototype.transitFor = function (entry, base) {
    base = base || 900;
    if (!this.pacingOn) return base;
    var p = this.expect((entry && entry.family) || 'unknown', this.mode());
    if (this.mode_ === 'absent') return Math.round(base / PHI);
    return Math.round(clamp(base * (0.7 + 0.6 * p), base / PHI, base * PHI));
  };

  // follow me: permute ONLY the six fillers of a bundle (slots 2–7). Verb, ground and membership hold.
  Participant.prototype.arrange = function (entries) {
    if (!this.followOn || !entries || entries.length !== 8) return entries;
    var self = this, mode = this.mode();
    var head = entries[0], tail = entries[7];
    var mid = entries.slice(1, 7).map(function (e, i) {
      return { e: e, i: i, s: self.sampleFamily((e && e.family) || 'unknown', mode) };
    });
    mid.sort(function (x, y) { return (y.s - x.s) || (x.i - y.i); });
    return [head].concat(mid.map(function (m) { return m.e; })).concat([tail]);
  };

  // ── say why ────────────────────────────────────────────────────────────
  Participant.prototype.explain = function () {
    var mode = this.mode(), rows = [], k;
    for (k in this.post) {
      if (k.indexOf(mode + '|') !== 0) continue;
      var c = this.post[k];
      rows.push({ family: k.slice(mode.length + 1), p: c.a / (c.a + c.b), n: c.n });
    }
    rows.sort(function (a, b) { return b.p - a.p; });
    var top = rows.slice(0, 3).map(function (r) { return r.family + ' ' + r.p.toFixed(2) + ' (n' + r.n + ')'; });
    var low = rows.slice(-2).map(function (r) { return r.family + ' ' + r.p.toFixed(2); });
    return {
      mode: mode,
      pacing: this.pacingOn, follow: this.followOn,
      observed: rows.reduce(function (a, r) { return a + r.n; }, 0),
      families: rows.length,
      top: top, low: low,
      session: this.session,
      text: 'mode ' + mode + ' · ' + rows.length + ' families, ' +
            rows.reduce(function (a, r) { return a + r.n; }, 0) + ' dwells observed · holds longest for ' +
            (top.join(', ') || 'nothing yet') + (low.length ? ' · shortest for ' + low.join(', ') : '') +
            ' · pacing ' + (this.pacingOn ? 'on' : 'off') + ', follow ' + (this.followOn ? 'on' : 'off') +
            ' · everything here is local to this browser'
    };
  };

  Participant.prototype.follow = function (v) { this.followOn = v !== false; this._save(); return this; };
  Participant.prototype.pacing = function (v) { this.pacingOn = v !== false; this._save(); return this; };

  var DV = {
    create: function (o) { return new Participant(o); },
    Participant: Participant, Rng: Rng, MODES: MODES, LAMBDA: LAMBDA,
    version: '1.0.0'
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DV;
  global.DVParticipant = DV;
})(typeof window !== 'undefined' ? window : this);
