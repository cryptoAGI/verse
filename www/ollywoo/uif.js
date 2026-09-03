// uif.js — the ultimate-input-field, completed, as ollywoo's director console.
//
// Ported from Professor-Codephreak/ultimate-input-field (React/TSX) into one
// dependency-free ES module, because ollywoo is deliberately build-free: three.js
// is vendored, nothing comes from a CDN, there is no bundler. The BEHAVIOUR is
// the original's — draggable, resizable, dockable, glass, glow, dual-mode,
// send-on-Enter. The LOOK is ollywoo's own.
//
// The original ships dock + toggle and stops there. The rest of the design is
// implemented here:
//
//   input → response      every send becomes an EXCHANGE, the response linked to
//                         the input that produced it — never a loose log line
//   toggle to output      ▤ view flips input ⇄ output without losing either
//   multiple output       every exchange is kept, listed and selectable
//   connection strings    the console speaks to a named endpoint; ⇄ conn cycles
//                         them, and docking carries the connection with it
//   call home             ☎ home handshakes the active connection and reports
//                         what answered — reachability proven, never assumed
//   share → next instance ⇴ pipes a response into the NEXT instance's input, so
//                         instances chain: one's output is the next one's input
//
// The mode toggle is TERMINAL ⇄ AIML, which is the device's dual role:
//   aiml     — you address the model/actor. It answers, and it can speak.
//   terminal — you direct the set: /theme, /cam, /persona, /clip …
//
// API
//   mountUIF({ connections, onAsk, onCommand, commands, accent, title })
//     → { open, close, toggle, print, ask, receive, setActions, el, id }
//   onAsk(text, conn)      → Promise<string> — the response for an aiml input
//   onCommand(name, args)  → Promise<string> — the result of a director command
//
// © Professor Codephreak - rage.pythai.net

const CSS = `
.uif{position:fixed;z-index:20;display:flex;flex-direction:column;
  min-width:300px;min-height:150px;max-width:96vw;
  border-radius:12px;overflow:hidden;
  border:1px solid color-mix(in srgb,var(--uif-accent) 30%,transparent);
  background:linear-gradient(160deg,rgba(6,9,17,.88),rgba(6,9,17,.66));
  backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
  box-shadow:0 0 30px -10px color-mix(in srgb,var(--uif-accent) 55%,transparent),
             inset 0 1px 0 rgba(255,255,255,.05);
  font-family:'JetBrains Mono',ui-monospace,monospace;color:#e6edf3;
  transition:box-shadow .25s ease}
.uif[hidden]{display:none}
.uif.focus{box-shadow:0 0 44px -8px color-mix(in srgb,var(--uif-accent) 78%,transparent),
           inset 0 1px 0 rgba(255,255,255,.07)}
.uif.docked{border-radius:0}
.uif-head{display:flex;align-items:center;gap:7px;padding:7px 10px;cursor:grab;
  border-bottom:1px solid color-mix(in srgb,var(--uif-accent) 18%,transparent);
  background:rgba(4,6,12,.55);user-select:none;flex:0 0 auto;flex-wrap:wrap}
.uif-head:active{cursor:grabbing}
.uif-title{font-size:9.5px;letter-spacing:2.4px;text-transform:uppercase;
  color:var(--uif-accent);font-weight:700;white-space:nowrap}
.uif-chip{font-size:8.5px;letter-spacing:1.3px;text-transform:uppercase;color:#8b949e;
  border:1px solid rgba(121,192,255,.22);border-radius:999px;padding:2px 8px;cursor:pointer;
  white-space:nowrap;transition:color .12s,border-color .12s}
.uif-chip:hover{color:var(--uif-accent);border-color:var(--uif-accent)}
.uif-chip.live{color:#56d364;border-color:rgba(86,211,100,.5)}
.uif-chip.dead{color:#f85149;border-color:rgba(248,81,73,.5)}
.uif-grow{flex:1}
.uif-x{cursor:pointer;color:#6e7681;font-size:12px;line-height:1;padding:2px 4px;border-radius:4px}
.uif-x:hover{color:var(--uif-accent);background:rgba(121,192,255,.1)}
.uif-x[data-close]:hover{color:#f85149;background:rgba(248,81,73,.1)}
.uif-main{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
.uif-log{flex:1 1 auto;overflow-y:auto;padding:8px 12px;font-size:11px;line-height:1.55;
  color:#8b949e;min-height:0;scrollbar-width:thin}
.uif-log .u{color:#e6edf3}.uif-log .a{color:var(--uif-accent)}
.uif-log .e{color:#f85149}.uif-log .d{color:#6e7681}
.uif-out{flex:1 1 auto;overflow-y:auto;min-height:0;scrollbar-width:thin;padding:4px 0}
.uif-ex{padding:7px 12px;border-left:2px solid transparent;cursor:pointer;font-size:11px;line-height:1.5}
.uif-ex:hover{background:rgba(121,192,255,.05)}
.uif-ex.sel{border-left-color:var(--uif-accent);background:rgba(121,192,255,.07)}
.uif-ex .q{color:#e6edf3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.uif-ex .r{color:#8b949e;margin-top:2px}
.uif-ex .m{color:#4d5560;font-size:9px;letter-spacing:.8px;margin-top:3px;text-transform:uppercase}
.uif-ex.pending .r{color:var(--uif-accent);opacity:.7}
.uif-ex.err .r{color:#f85149}
.uif-body{display:flex;align-items:flex-end;gap:8px;padding:8px 10px;flex:0 0 auto;
  border-top:1px solid color-mix(in srgb,var(--uif-accent) 14%,transparent)}
.uif-ta{flex:1;resize:none;background:transparent;border:0;outline:0;color:#f0f6fc;
  font-family:inherit;font-size:12.5px;line-height:1.5;max-height:120px;min-height:20px}
.uif-ta::placeholder{color:#4d5560}
.uif.terminal .uif-ta{color:#56d364}
.uif.terminal .uif-ta::placeholder{color:#3d6b45}
.uif-caret{color:var(--uif-accent);font-size:12.5px;opacity:.8;align-self:flex-end;padding-bottom:1px}
.uif-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:0 10px 9px;flex:0 0 auto}
.uif-bar button{cursor:pointer;font-family:inherit;font-size:10px;letter-spacing:.3px;
  border-radius:999px;padding:5px 11px;color:#9fb0c3;
  border:1px solid rgba(121,192,255,.22);background:rgba(10,14,24,.55);
  transition:box-shadow .18s ease,color .12s ease,border-color .12s ease}
.uif-bar button:hover{color:var(--uif-accent);border-color:var(--uif-accent);
  box-shadow:0 0 13px -3px color-mix(in srgb,var(--uif-accent) 70%,transparent)}
.uif-bar button.send{color:var(--uif-accent);border-color:color-mix(in srgb,var(--uif-accent) 55%,transparent)}
.uif-bar button:disabled{opacity:.4;cursor:not-allowed;box-shadow:none}
.uif-grip{position:absolute;width:14px;height:14px;right:0;bottom:0;cursor:nwse-resize;
  background:linear-gradient(135deg,transparent 50%,color-mix(in srgb,var(--uif-accent) 45%,transparent) 50%)}
.uif.docked .uif-grip{display:none}
`;

const DOCKS = [['bottom', '▁'], ['top', '▔'], ['left', '▏'], ['right', '▕'], ['', '◻']];

/** Every mounted console, in mount order. "The next instance" is a real thing,
 *  so it needs a real registry — this is what lets a response become the next
 *  console's input. */
export const INSTANCES = [];

let _seq = 0;

export function mountUIF(opts = {}) {
  const accent = opts.accent || '#5ad7ff';
  const commands = opts.commands || [];
  const onAsk = opts.onAsk || (async (t) => `no aiml handler — echo: ${t}`);
  const onCommand = opts.onCommand || (async () => 'no command handler');

  // TTS is a FIRST-CLASS control, not a command you have to type. Anything the
  // console holds — a draft you are still writing, or a settled response — can
  // be spoken, and the button reports which engine actually did it.
  //
  // The default is the browser voice, so the button works on any host with no
  // wiring at all. A caller that has a real voice (ollywoo passes the actor's)
  // supplies onTTS and gets that instead; it must resolve to a label naming the
  // engine, or throw. It must never claim to have spoken when it did not.
  const onTTS = opts.onTTS || (async (text) => {
    if (!('speechSynthesis' in window)) throw new Error('no speech synthesis on this browser');
    await new Promise((res, rej) => {
      const u = new SpeechSynthesisUtterance(text);
      u.onend = res;
      u.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled') ? res() : rej(new Error(e.error || 'tts failed'));
      speechSynthesis.speak(u);
    });
    return 'browser·approx';
  });
  const onTTSStop = opts.onTTSStop || (() => { try { window.speechSynthesis?.cancel(); } catch (e) {} });
  // Hear ONE named actor — not the staged one. Resolves to a label naming the
  // engine. Defaults to the TTS path so the cast view degrades to the browser
  // voice rather than going silent.
  const onCast = opts.onCast || ((id) => onTTS(`I am ${id}.`, {}));
  // A connection is a NAMED STRING, not a hidden constant: the console should
  // always be able to say where it is talking to, and prove it (☎ home).
  const connections = (opts.connections && opts.connections.length ? opts.connections : [
    { id: 'local', label: 'local', url: '' },
  ]).slice();

  if (!document.getElementById('uif-css')) {
    const s = document.createElement('style');
    s.id = 'uif-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  const id = `uif${++_seq}`;
  const el = document.createElement('div');
  el.className = 'uif'; el.hidden = true; el.id = id;
  el.style.setProperty('--uif-accent', accent);
  el.innerHTML = `
    <div class="uif-head">
      <span class="uif-title">${opts.title || 'irecto · console'}</span>
      <span class="uif-chip" data-mode title="toggle terminal ⇄ aiml">aiml</span>
      <span class="uif-chip" data-view title="toggle input ⇄ output view">▤ input</span>
      <span class="uif-chip" data-conn title="connection string — click to cycle">conn</span>
      <span class="uif-chip" data-home title="call home — handshake this connection">☎</span>
      <span class="uif-grow"></span>
      ${DOCKS.map(([d, g]) => `<span class="uif-x" data-dock="${d}" title="${d ? 'dock ' + d : 'undock'}">${g}</span>`).join('')}
      <span class="uif-x" data-close title="close (Esc)">✕</span>
    </div>
    <div class="uif-main">
      <div class="uif-log" data-log></div>
      <div class="uif-out" data-out hidden></div>
      <div class="uif-out" data-cast hidden></div>
    </div>
    <div class="uif-body">
      <span class="uif-caret" data-caret>›</span>
      <textarea class="uif-ta" rows="1" data-ta></textarea>
    </div>
    <div class="uif-bar" data-bar></div>
    <div class="uif-grip" data-grip></div>`;
  document.body.appendChild(el);

  const $ = (s) => el.querySelector(s);
  const cast = $('[data-cast]');
  const ta = $('[data-ta]'), log = $('[data-log]'), out = $('[data-out]'), bar = $('[data-bar]'),
        head = $('.uif-head'), modeEl = $('[data-mode]'), viewEl = $('[data-view]'),
        connEl = $('[data-conn]'), homeEl = $('[data-home]'), caret = $('[data-caret]');

  let mode = 'aiml';            // 'aiml' | 'terminal'
  let view = 'input';           // 'input' | 'output'
  let docked = 'bottom';
  let connIdx = 0;
  let pos = { x: 0, y: 0 }, size = { w: 640, h: 260 };
  const history = []; let hIdx = -1;
  const exchanges = [];         // the multiple-output store: input ⇄ response, linked
  let selected = null;
  let actions = [];
  let speaking = false;
  let voices = [];              // selectable voices, from the server or the browser
  let voiceIdx = -1;            // -1 = the actor's own assigned voice

  const conn = () => connections[connIdx];
  const voice = () => (voiceIdx >= 0 ? voices[voiceIdx] : null);

  // ── log ────────────────────────────────────────────────────────────────────
  function print(text, cls = 'd') {
    const line = document.createElement('div');
    line.className = cls; line.textContent = text;
    log.appendChild(line); log.scrollTop = log.scrollHeight;
    while (log.childElementCount > 300) log.removeChild(log.firstChild);
    return line;
  }

  // ── exchanges: an input and its response are ONE object ────────────────────
  function addExchange(input) {
    const ex = { n: exchanges.length + 1, input, response: null, status: 'pending',
                 mode, conn: conn().id, ts: Date.now() };
    exchanges.push(ex); selected = ex.n; renderOut(); return ex;
  }
  function settle(ex, response, ok = true) {
    ex.response = response; ex.status = ok ? 'ok' : 'err'; renderOut(); return ex;
  }

  function renderOut() {
    if (view !== 'output') return;
    out.innerHTML = '';
    if (!exchanges.length) { out.innerHTML = `<div class="uif-ex"><div class="r">no exchanges yet — send something</div></div>`; return; }
    for (const ex of exchanges.slice().reverse()) {
      const d = document.createElement('div');
      d.className = 'uif-ex' + (ex.n === selected ? ' sel' : '') + (ex.status === 'pending' ? ' pending' : '') + (ex.status === 'err' ? ' err' : '');
      const resp = ex.status === 'pending' ? '…' : String(ex.response ?? '');
      d.innerHTML = `<div class="q">${ex.n}. ${esc(ex.input)}</div>
        <div class="r">${esc(resp).replace(/\n/g, '<br>')}</div>
        <div class="m">${ex.mode} · ${ex.conn} · ${new Date(ex.ts).toLocaleTimeString()}</div>`;
      d.onclick = () => { selected = ex.n; renderOut(); renderBar(); };
      out.appendChild(d);
    }
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sel = () => exchanges.find((e) => e.n === selected) || null;

  // ── layout ─────────────────────────────────────────────────────────────────
  function applyDock() {
    el.classList.toggle('docked', !!docked);
    const s = el.style;
    s.width = s.height = s.left = s.right = s.top = s.bottom = '';
    if (docked === 'bottom') { s.left = '0'; s.right = '0'; s.bottom = '0'; s.height = size.h + 'px'; }
    else if (docked === 'top') { s.left = '0'; s.right = '0'; s.top = '0'; s.height = size.h + 'px'; }
    else if (docked === 'left') { s.left = '0'; s.top = '0'; s.bottom = '0'; s.width = size.w + 'px'; }
    else if (docked === 'right') { s.right = '0'; s.top = '0'; s.bottom = '0'; s.width = size.w + 'px'; }
    else { s.left = pos.x + 'px'; s.top = pos.y + 'px'; s.width = size.w + 'px'; s.height = size.h + 'px'; }
  }

  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.uif-x') || e.target.closest('.uif-chip')) return;
    if (docked) {   // dragging a docked panel undocks it — the gesture is the intent
      const r = el.getBoundingClientRect();
      pos = { x: Math.max(0, e.clientX - 140), y: Math.max(0, r.top) };
      size = { w: Math.min(640, innerWidth - 40), h: Math.max(210, Math.min(size.h, r.height)) };
      docked = ''; applyDock();
    }
    const sx = e.clientX - pos.x, sy = e.clientY - pos.y;
    const move = (ev) => { pos.x = Math.max(0, Math.min(innerWidth - 90, ev.clientX - sx));
                           pos.y = Math.max(0, Math.min(innerHeight - 40, ev.clientY - sy)); applyDock(); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });

  $('[data-grip]').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const r = el.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
    const move = (ev) => { size.w = Math.max(300, Math.min(innerWidth - 20, r.width + (ev.clientX - sx)));
                           size.h = Math.max(150, Math.min(innerHeight - 20, r.height + (ev.clientY - sy))); applyDock(); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });

  el.querySelectorAll('[data-dock]').forEach((b) => b.onclick = () => {
    docked = b.dataset.dock || '';
    if (!docked) pos = { x: Math.max(0, (innerWidth - size.w) / 2), y: 90 };
    applyDock();
    // Docking carries the connection with it — the dock is where the console
    // says who it is wired to, so re-assert it on every dock change.
    print(`docked ${docked || 'free'} · connection "${conn().label}"${conn().url ? ' → ' + conn().url : ''}`, 'd');
  });
  $('[data-close]').onclick = () => close();

  // ── toggles ────────────────────────────────────────────────────────────────
  function setMode(m) {
    mode = m;
    el.classList.toggle('terminal', m === 'terminal');
    modeEl.textContent = m;
    caret.textContent = m === 'terminal' ? '$' : '›';
    ta.placeholder = m === 'terminal'
      ? 'direct the set — /help for commands'
      : 'address the actor — Enter to send, Shift+Enter for a newline';
    renderBar();
  }
  modeEl.onclick = () => setMode(mode === 'aiml' ? 'terminal' : 'aiml');

  const VIEWS = ['input', 'output', 'cast'];
  function setView(v) {
    view = v;
    log.hidden = v !== 'input'; out.hidden = v !== 'output'; cast.hidden = v !== 'cast';
    viewEl.textContent = v === 'input' ? '▤ input'
      : v === 'output' ? `▦ output ${exchanges.length ? '(' + exchanges.length + ')' : ''}`
      : `◍ cast ${roster.length ? '(' + roster.length + ')' : ''}`;
    renderOut(); renderCast(); renderBar();
  }
  viewEl.onclick = () => setView(VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]);

  // ── the cast: hear every persona in its own voice ──────────────────────────
  // Each actor's own lines are pre-rendered, so a whole-cast audition costs ten
  // file reads and no synthesis — which is why this can be a click, not a job.
  let roster = [];
  let auditioning = false;
  function renderCast() {
    if (view !== 'cast') return;
    cast.innerHTML = '';
    if (!roster.length) { cast.innerHTML = `<div class="uif-ex"><div class="r">no cast — /voicey/voices did not answer</div></div>`; return; }
    for (const m of roster) {
      const d = document.createElement('div');
      d.className = 'uif-ex';
      d.innerHTML = `<div class="q">▶ ${esc(m.name || m.id)}</div>
        <div class="m">${esc(m.id)} · voice ${esc(m.voice || '—')}</div>`;
      d.title = `hear ${m.name || m.id} in voice ${m.voice || 'default'}`;
      d.onclick = () => hearPersona(m);
      cast.appendChild(d);
    }
  }
  async function hearPersona(m) {
    const line = print(`◍ ${m.name || m.id} (${m.voice || 'default'})…`, 'd');
    try {
      const label = await onCast(m.id, m.voice);
      line.textContent = `◍ ${m.name || m.id} · ${m.voice || 'default'} · ${label || 'spoke'}`;
      line.className = 'a';
    } catch (e) { line.textContent = `◍ ${m.name || m.id}: ${e?.message || e}`; line.className = 'e'; }
  }
  async function audition() {
    if (auditioning) { auditioning = false; print('◍ audition stopped', 'd'); return; }
    if (!roster.length) { print('no cast to audition', 'd'); return; }
    auditioning = true; renderBar();
    print(`◍ auditioning ${roster.length} actors…`, 'a');
    for (const m of roster) {
      if (!auditioning) break;
      await hearPersona(m);
      await new Promise((r) => setTimeout(r, 250));   // a beat between actors
    }
    auditioning = false; renderBar();
    print('◍ audition complete', 'a');
  }

  function setConn(i) {
    connIdx = ((i % connections.length) + connections.length) % connections.length;
    connEl.textContent = conn().label;
    connEl.classList.remove('live', 'dead');
    connEl.title = `connection string: ${conn().url || '(in-page)'} — click to cycle`;
    renderBar();
  }
  connEl.onclick = () => setConn(connIdx + 1);

  // ── call home ──────────────────────────────────────────────────────────────
  // Proves the connection rather than assuming it. A console that cannot say
  // whether its endpoint answers is a console that will lie to you later.
  async function callHome() {
    const c = conn();
    if (!c.url) { print(`☎ "${c.label}" is in-page — nothing to call`, 'd'); connEl.classList.add('live'); return true; }
    const probe = c.home || c.url;
    print(`☎ calling home → ${probe}`, 'd');
    const t0 = performance.now();
    try {
      const r = await fetch(probe, { method: 'GET', cache: 'no-store' });
      const ms = Math.round(performance.now() - t0);
      const ct = r.headers.get('content-type') || '';
      const extra = r.headers.get('x-voaice-backend');
      connEl.classList.toggle('live', r.ok); connEl.classList.toggle('dead', !r.ok);
      print(`☎ ${r.status} ${r.ok ? 'answered' : 'refused'} in ${ms}ms · ${ct}${extra ? ' · ' + extra : ''}`, r.ok ? 'a' : 'e');
      return r.ok;
    } catch (e) {
      connEl.classList.add('dead');
      print(`☎ unreachable: ${e.message || e}`, 'e');
      return false;
    }
  }
  homeEl.onclick = () => { if (view !== 'input') setView('input'); callHome(); };

  // ── share a response as the NEXT instance's input ──────────────────────────
  function nextInstance() {
    const i = INSTANCES.indexOf(api);
    if (i < 0 || INSTANCES.length < 2) return null;
    return INSTANCES[(i + 1) % INSTANCES.length];
  }
  function shareToNext() {
    const ex = sel();
    if (!ex || ex.status === 'pending') { print('nothing settled to share', 'd'); return; }
    const nxt = nextInstance();
    if (!nxt) { print('no next instance — open another console to chain into', 'd'); return; }
    nxt.receive(String(ex.response ?? ''), { from: id, exchange: ex.n });
    print(`⇴ shared #${ex.n} → ${nxt.id}`, 'a');
  }

  /** receive() — this console's input, filled from somewhere else. The chain link. */
  function receive(text, meta = {}) {
    open(); setView('input');
    ta.value = text; autosize(); ta.focus();
    print(`⇴ received${meta.from ? ' from ' + meta.from : ''}${meta.exchange ? ' #' + meta.exchange : ''} — edit and send`, 'd');
  }

  // ── TTS: type, then hear it ────────────────────────────────────────────────
  // The whole point of the console is that you write a line and the actor says
  // it. So speak() takes whatever the console currently holds — the draft you
  // are typing, or the selected response — and reports which engine produced it.
  async function speak(text) {
    const t = String(text ?? '').trim();
    if (!t) { print('nothing to speak', 'd'); return; }
    if (speaking) { stopSpeaking(); return; }
    speaking = true; renderBar();
    const line = print(`🔊 speaking${voice() ? ' as ' + voice() : ''}…`, 'd');
    try {
      const label = await onTTS(t, { voice: voice(), conn: conn() });
      line.textContent = `🔊 spoke via ${label || 'unknown engine'}${voice() ? ' · ' + voice() : ''}`;
      line.className = 'a';
    } catch (e) {
      line.textContent = `🔊 could not speak: ${e?.message || e}`;
      line.className = 'e';
    } finally { speaking = false; renderBar(); }
  }
  function stopSpeaking() { try { onTTSStop(); } catch (e) {} speaking = false; renderBar(); print('🔊 stopped', 'd'); }

  /** Voices are DISCOVERED, not hardcoded — a baked-in list drifts from the box. */
  async function loadVoices() {
    const c = connections.find((x) => x.voices) || conn();
    if (c && c.voices) {
      try {
        const j = await (await fetch(c.voices, { cache: 'no-store' })).json();
        voices = j.voices || [];
        // The cast arrives with the voices, because "which voice" and "whose
        // voice" are the same question asked twice.
        roster = j.cast || [];
        renderCast();
        if (voices.length) {
          print(`🔊 ${voices.length} voices · ${j.engine || 'engine?'}${j.note ? ' — ' + j.note : ''}`, 'd');
          if (roster.length) print(`◍ ${roster.length} actors — ◍ cast to hear each one`, 'd');
          renderBar(); return;
        }
        if (j.note) print(`🔊 ${j.note}`, 'd');
      } catch (e) { /* fall through to the browser's own */ }
    }
    // Browser voices are the floor: they always exist and always take free text.
    try { voices = (window.speechSynthesis?.getVoices() || []).map((v) => v.name).slice(0, 24); } catch (e) { voices = []; }
    renderBar();
  }
  function cycleVoice() {
    if (!voices.length) { print('no selectable voices — the actor uses its own', 'd'); return; }
    voiceIdx = voiceIdx + 1 >= voices.length ? -1 : voiceIdx + 1;
    print(`🔊 voice → ${voice() || "the actor's own"}`, 'a');
    renderBar();
  }

  // ── the bar: ollywoo's own verbs ───────────────────────────────────────────
  function renderBar() {
    bar.innerHTML = '';
    const mk = (label, title, fn, cls = '') => {
      const b = document.createElement('button');
      b.textContent = label; b.title = title; b.className = cls;
      b.onclick = (e) => { e.preventDefault(); fn(b); };
      bar.appendChild(b); return b;
    };
    if (view === 'input') {
      mk(mode === 'aiml' ? '▶ send' : '⏎ run',
         mode === 'aiml' ? 'the actor answers' : 'run this director command', () => submit(), 'send');
      // TTS is first-class: type a line, press this, hear it. It never consumes
      // the draft — you can keep editing and speak it again.
      mk(speaking ? '■ stop' : '🔊 tts',
         speaking ? 'stop speaking' : 'speak what you have typed — the draft stays put',
         () => speak(ta.value), 'send');
      mk(`◑ ${voice() || 'actor'}`, 'cycle the voice — the actor’s own, or any the engine offers', () => cycleVoice());
      mk(mode === 'aiml' ? '$ terminal' : '◈ aiml', 'toggle terminal ⇄ aiml', () => setMode(mode === 'aiml' ? 'terminal' : 'aiml'));
      for (const a of actions) mk(a.label, a.title || a.label, () => a.run());
      mk('⌫ clear', 'clear the console', () => { log.innerHTML = ''; });
    } else if (view === 'cast') {
      mk('▤ input', 'back to the input view', () => setView('input'), 'send');
      mk(auditioning ? '■ stop' : '▶ hear all',
         'hear every actor in turn, each in its own voice', () => audition(), 'send');
      mk('↻ reload', 'refresh the cast from the server', () => loadVoices());
    } else {
      const ex = sel();
      mk('▤ input', 'back to the input view', () => setView('input'), 'send');
      mk(speaking ? '■ stop' : '🔊 tts', 'speak this response', () => { const e2 = sel(); if (e2) speak(e2.response); }, 'send');
      mk(`◑ ${voice() || 'actor'}`, 'cycle the voice', () => cycleVoice());
      mk('⇴ next', 'share this response as the next instance’s input', () => shareToNext());
      mk('↺ reuse', 'put this response back in THIS input', () => { const e2 = sel(); if (e2) receive(String(e2.response ?? '')); });
      mk('⧉ copy', 'copy the response', () => { const e2 = sel(); if (e2) navigator.clipboard?.writeText(String(e2.response ?? '')); });
      if (ex) bar.appendChild(Object.assign(document.createElement('span'),
        { className: 'uif-chip', textContent: `#${ex.n} ${ex.mode}/${ex.conn}` }));
    }
  }

  // ── submit ─────────────────────────────────────────────────────────────────
  async function submit() {
    const text = ta.value.trim();
    if (!text) return;
    history.push(text); hIdx = history.length;
    ta.value = ''; autosize();

    const isCmd = mode === 'terminal' || text.startsWith('/');
    const ex = addExchange(text);

    if (isCmd) {
      const raw = text.replace(/^\//, '');
      const [name, ...args] = raw.split(/\s+/);
      print('$ ' + text, 'u');
      if (name === 'help') { const h = helpText(); settle(ex, h); print(h, 'a'); return; }
      try {
        const outp = await onCommand(name, args, raw.slice(name.length).trim());
        settle(ex, outp ?? 'ok'); if (outp) print(String(outp), 'a');
      } catch (e) { settle(ex, e?.message || String(e), false); print('✕ ' + (e?.message || e), 'e'); }
      return;
    }

    print('› ' + text, 'u');
    const pending = print('… thinking', 'd');
    try {
      const resp = await onAsk(text, conn());
      pending.remove(); settle(ex, resp);
      print(String(resp), 'a');
    } catch (e) {
      pending.remove(); settle(ex, e?.message || String(e), false);
      print('✕ ' + (e?.message || e), 'e');
    }
    viewEl.textContent = view === 'input' ? '▤ input' : `▦ output (${exchanges.length})`;
  }

  const helpText = () => ['director commands — usable from aiml mode with a leading /']
    .concat(commands.map((c) => `  /${c.name}${c.args ? ' ' + c.args : ''}`.padEnd(24) + (c.help || ''))).join('\n');

  function autosize() { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; }

  ta.addEventListener('input', autosize);
  ta.addEventListener('focus', () => el.classList.add('focus'));
  ta.addEventListener('blur', () => el.classList.remove('focus'));
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); return; }
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    // History only at the caret edges, so arrows still navigate a multi-line draft.
    if (e.key === 'ArrowUp' && ta.selectionStart === 0 && history.length) {
      e.preventDefault(); hIdx = Math.max(0, hIdx - 1); ta.value = history[hIdx] || ''; autosize();
    } else if (e.key === 'ArrowDown' && ta.selectionStart === ta.value.length && history.length) {
      e.preventDefault(); hIdx = Math.min(history.length, hIdx + 1);
      ta.value = hIdx === history.length ? '' : history[hIdx]; autosize();
    }
  });

  function open() { el.hidden = false; applyDock(); setTimeout(() => ta.focus(), 30); }
  function close() { el.hidden = true; }
  function toggle() { el.hidden ? open() : close(); }

  const api = {
    id, el, open, close, toggle, print, receive, callHome, speak, loadVoices,
    ask: (t) => { ta.value = t; return submit(); },
    exchanges,
    isOpen: () => !el.hidden,
    setActions(list) { actions = list || []; renderBar(); },
    setAccent(c) { el.style.setProperty('--uif-accent', c); },
    setConnections(list) { connections.length = 0; connections.push(...list); setConn(0); },
  };
  INSTANCES.push(api);

  setMode('aiml'); setView('input'); setConn(0); applyDock();
  print(`console ${id} · connection "${conn().label}" · ⌨ toggle terminal/aiml · ▤ toggle input/output`, 'd');
  print('type a line, then press 🔊 tts to hear it — ◑ cycles the voice', 'd');
  loadVoices();
  // Chrome populates getVoices() asynchronously; without this the browser tier
  // reports zero voices on a cold load and looks broken.
  try { window.speechSynthesis?.addEventListener?.('voiceschanged', () => { if (!voices.length) loadVoices(); }, { once: true }); } catch (e) {}

  return api;
}

export default mountUIF;
