// adapter.js — where the set's surfaces actually ARE, on whichever host it is
// served from.
//
// OLLYWOO.md has always described the three layers as "endpoint-agnostic", and
// the code was not: every module hardcoded `/ollywoo/...`, `/vendor/...` and
// `/voicey`, which is only correct on a host that happens to serve all three.
// Measured 2026-08-17: deltaverse.pythai.net serves the set (200) while
// mindx.pythai.net returns 401 for /ollywoo.html and every asset under it — the
// FastAPI catch-all and its access gate — and 200 only for /voicey.
//
// So this module resolves rather than assumes, and REPORTS rather than papers
// over. Three rules it keeps:
//
//   1. SAME-ORIGIN FIRST. Cross-origin costs CORS on module imports, on
//      MediaPipe's wasm, and on the ⏺ recorder's audio capture. If the host
//      serves it, use the host.
//   2. A FALLBACK IS NAMED. When a surface is reached on a peer host instead,
//      `report()` says so. A set silently pulling half its body from another
//      origin is a debugging problem waiting to happen.
//   3. MISSING IS MISSING. Nothing is invented. A surface that answers nowhere
//      resolves to null and the caller decides — the same rule voicey follows
//      when no tier can speak.
//
// © Professor Codephreak - rage.pythai.net

/** Hosts that may carry the set, best first. Same-origin is always tried before any of these. */
export const PEERS = [
  'https://deltaverse.pythai.net',
  'https://mindx.pythai.net',
];

/**
 * The surfaces a set needs, and how to tell whether a host really has one.
 * `probe` is a URL that must answer 2xx; `kind` decides how it is checked,
 * because a JS module, a JSON file and a binary asset fail differently.
 */
export const SURFACES = {
  // the set's own modules — voicey.js, faicey.js, monitor.js, uif.js, akeu.js, faice.js
  modules:  { probe: '/ollywoo/voicey.js',                     kind: 'text' },
  // the cast
  personas: { probe: '/ollywoo/personas.json',                 kind: 'json' },
  // three.js + MediaPipe, vendored (never a CDN)
  vendor:   { probe: '/vendor/three/build/three.module.min.js', kind: 'text' },
  // the actor's voice
  voicey:   { probe: '/voicey/voices',                          kind: 'json' },
};

const ORIGIN = typeof location !== 'undefined' ? location.origin : '';

async function reachable(base, s, timeoutMs) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    // GET, not HEAD: some proxies answer HEAD differently from GET, and the
    // question here is "will the browser actually get this", not "does something
    // exist". Range-limited so probing vendor does not pull megabytes.
    const r = await fetch(base + s.probe, {
      signal: ctl.signal, cache: 'no-store',
      headers: s.kind === 'text' ? { Range: 'bytes=0-64' } : {},
    });
    if (!r.ok && r.status !== 206) return false;
    if (s.kind === 'json') { try { await r.json(); } catch { return false; } }
    return true;
  } catch { return false; }
  finally { clearTimeout(t); }
}

let _resolved = null;

/**
 * resolve() → { base, voicey, personas, vendor, modules, sameOrigin, notes[] }
 * Every value is an absolute base URL, or null when nothing answered.
 * Memoised: a set resolves its world once.
 */
export async function resolve(opts = {}) {
  if (_resolved && !opts.force) return _resolved;
  const timeoutMs = opts.timeoutMs ?? 4000;
  const peers = [ORIGIN, ...(opts.peers || PEERS).filter((p) => p && p !== ORIGIN)];
  const out = { origin: ORIGIN, sameOrigin: true, notes: [] };

  for (const [name, s] of Object.entries(SURFACES)) {
    let found = null;
    for (const base of peers) {
      if (!base) continue;
      if (await reachable(base, s, timeoutMs)) { found = base; break; }
    }
    out[name] = found;
    if (!found) {
      out.notes.push(`${name}: nothing answered ${s.probe} on ${peers.length} host(s)`);
    } else if (found !== ORIGIN) {
      out.sameOrigin = false;
      // Named, because this is the condition that later shows up as an
      // inexplicable CORS failure in a module import or a silent recorder.
      out.notes.push(`${name}: not on this origin — falling back to ${found} (cross-origin; expect CORS to matter)`);
    }
  }
  out.base = out.modules || out.origin;
  _resolved = out;
  return out;
}

/** url('modules', '/ollywoo/faice.js') → an absolute URL, or the raw path if unresolved. */
export function url(surface, path) {
  const base = _resolved && _resolved[surface];
  return base ? base + path : path;
}

/** A one-line human summary — what this set found, and what it had to borrow. */
export function report() {
  if (!_resolved) return 'adapter: not resolved yet';
  const r = _resolved;
  const where = (k) => (r[k] === r.origin ? 'here' : r[k] ? r[k].replace(/^https?:\/\//, '') : 'MISSING');
  return `adapter · modules ${where('modules')} · cast ${where('personas')} · vendor ${where('vendor')} · voice ${where('voicey')}`
       + (r.sameOrigin ? ' · all same-origin' : ' · MIXED ORIGIN');
}

export const resolved = () => _resolved;
export default { resolve, url, report, resolved, SURFACES, PEERS };
