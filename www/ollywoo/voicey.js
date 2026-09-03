// voicey.js — the actor's VOICE for the ollywoo ovie (sibling of faicey.js).
// OLLYWOO.md defines the voicey layer as "the actor's voice" — this module is that
// layer for the set: the staged actor speaks its persona lines, with a speech
// envelope the ovie reads every frame to drive the jaw (lip-sync).
//
// Tiered, sovereign-first, honestly labeled:
//   tier "voaice"  — a voaice TTS endpoint (persona.voice?.url, else
//                    window.OLLYWOO_VOAICE_URL). Real audio → AnalyserNode →
//                    a TRUE speech envelope; the audio track is capturable
//                    into ⏺ clip recordings.
//   tier "browser" — Web Speech API speechSynthesis. Voice/pitch/rate picked
//                    deterministically from the persona id (each actor sounds
//                    like itself on every visit). speechSynthesis exposes no
//                    output audio, so the envelope is APPROXIMATED from
//                    boundary events — labeled "browser·approx" in the HUD,
//                    never passed off as measured.
//
// API: initVoicey(persona) → {tier}
//      speak(text)  → Promise resolving when the utterance ends
//      stopSpeaking()
//      speaking()   → boolean
//      level()      → 0..1 speech envelope for jaw-sync (poll per frame)
//      getAudioTracks() → MediaStreamTrack[] (voaice tier only; [] otherwise)
//      linesFor(persona) → the persona's spoken lines (voice_examples first)
//      disposeVoicey()

let tier = null;            // "voaice" | "browser"
let persona = null;
let voaiceUrl = null;
let backendLabel = null;    // what the SERVER said produced the audio (X-Voaice-Backend)
let voaiceFails = 0;        // consecutive failures; one blip must not mute the actor for the visit

// voaice tier state
let actx = null, analyser = null, freq = null, audioEl = null, dest = null;

// browser tier state
let utter = null, chosenVoice = null, vPitch = 1, vRate = 1;
let approxOn = false, approxBoost = 0;

let isSpeaking = false;
let smooth = 0;

// Viseme track for the line being spoken: measured word timings from
// whisper.cpp -ojf, mapped to mouth shapes. The amplitude envelope stays as the
// fallback, because a track can be absent (no aligner) or late (still fetching).
let visTrack = null, visT0 = 0, visSource = null;

function hash(id) { let h = 0; for (const c of String(id || "actor")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export async function initVoicey(p) {
  persona = p || null;
  voaiceUrl = (p && p.voice && p.voice.url) || (typeof window !== "undefined" && window.OLLYWOO_VOAICE_URL) || null;
  if (voaiceUrl) {
    // Reachability is proven per-utterance (first failure falls back for the
    // session) — no capability claimed before it is exercised.
    tier = "voaice";
  } else if ("speechSynthesis" in window) {
    tier = "browser";
    // Deterministic voice identity: same persona id → same voice/pitch/rate.
    const h = hash(persona && persona.id);
    vPitch = 0.75 + (h % 1000) / 1000 * 0.6;        // 0.75..1.35
    vRate = 0.9 + ((h >> 10) % 1000) / 1000 * 0.25; // 0.90..1.15
    const pick = () => {
      const vs = speechSynthesis.getVoices();
      if (vs.length) chosenVoice = vs[h % vs.length];
    };
    pick();
    if (!chosenVoice) speechSynthesis.addEventListener("voiceschanged", pick, { once: true });
  } else {
    throw new Error("no voice tier available (no voaice url, no speechSynthesis)");
  }
  return { tier };
}

export function disposeVoicey() {
  stopSpeaking();
  try { actx && actx.close(); } catch (e) {}
  actx = analyser = freq = audioEl = dest = null;
  tier = null; persona = null; chosenVoice = null; smooth = 0;
}

export function speaking() { return isSpeaking; }

// tierNow() — the tier that will actually speak NEXT (a voaice failure falls
// back for the session; labels must follow the truth, not the init-time hope).
export function tierNow() { return tier; }

// backend() — the ENGINE the server said produced the last utterance, straight
// from X-Voaice-Backend: "audiocpp:pocket_tts", "audiocpp:supertonic",
// "formant", … Null on the browser tier, which has no server and no measured
// envelope. The HUD should print this rather than infer one.
export function backend() { return backendLabel; }

// label() — the one string the HUD should show. "browser·approx" stays exactly
// as it was: an approximated envelope must never be passed off as measured.
export function label() {
  if (tier === "voaice") return backendLabel ? `voaice · ${backendLabel}` : "voaice";
  return "browser·approx";
}

// level() — the speech envelope, 0..1, smoothed for the jaw.
export function level() {
  if (!isSpeaking) { smooth *= 0.82; return smooth < 0.01 ? 0 : smooth; }
  let raw = 0;
  if (tier === "voaice" && analyser) {
    analyser.getByteFrequencyData(freq);
    let s = 0; for (let i = 0; i < freq.length; i++) s += freq[i];
    raw = s / freq.length / 255;
  } else {
    // browser tier: approximated envelope — syllabic oscillation while the
    // synthesizer speaks, kicked by word-boundary events. Approximate, labeled so.
    const t = performance.now() / 1000;
    approxBoost *= 0.9;
    raw = 0.22 + 0.28 * Math.abs(Math.sin(t * 11.3) * Math.sin(t * 6.7)) + approxBoost;
  }
  smooth += (raw - smooth) * 0.35;
  return Math.max(0, Math.min(1, smooth));
}

// viseme() — the mouth shape for RIGHT NOW, or null when there is no track.
//
// This is the difference between a jaw driven by loudness and a jaw driven by
// speech: loudness cannot tell "oo" from "ah", and a closed-lip "m" is often
// LOUDER than an open "a". A consumer should prefer this and keep level() only
// as the fallback.
export function viseme() {
  if (!visTrack || !isSpeaking) return null;
  const t = performance.now() / 1000 - visT0;
  // The track is ordered; a linear scan from the front is fine at these sizes
  // (tens of entries per line) and needs no index to go stale.
  let cur = null;
  for (const e of visTrack) {
    if (e.t > t) break;
    cur = e;
  }
  if (!cur || t > cur.t + cur.d + 0.25) return null;
  return { jaw: cur.jaw, pucker: cur.pucker, spread: cur.spread, v: cur.v, source: visSource };
}

// wave() — the speaker's TIME-DOMAIN output, for anything that wants to draw the
// voice rather than measure it. level() answers "how loud"; this is the shape
// itself, which is what a mouth drawn as an oscilloscope actually needs.
// Null on the browser tier: speechSynthesis exposes no output audio, so there is
// no waveform to hand out and inventing one would be the same lie as the
// approximated envelope, minus the label.
let _wave = null;
export function wave() {
  if (tier !== "voaice" || !analyser || !isSpeaking) return null;
  if (!_wave || _wave.length !== analyser.fftSize) _wave = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(_wave);
  return _wave;
}

// getAudioTracks() — real audio for ⏺ clip capture. Only the voaice tier has
// capturable output; the browser tier honestly returns [].
export function getAudioTracks() {
  return dest ? dest.stream.getAudioTracks() : [];
}

function ensureGraph() {
  if (actx) return;
  actx = new (window.AudioContext || window.webkitAudioContext)();
  analyser = actx.createAnalyser();
  // 256 was enough for an envelope and too coarse to DRAW a waveform.
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.6;
  freq = new Uint8Array(analyser.frequencyBinCount);
  dest = actx.createMediaStreamDestination();
  analyser.connect(actx.destination);   // wired ONCE — per-utterance connects would stack and double the volume
}

async function speakVoaice(text, opts = {}) {
  ensureGraph();
  if (actx.state === "suspended") await actx.resume();
  const u = new URL(voaiceUrl, location.origin);
  // No text = the server plays that persona's FIRST OWN LINE. That is what makes
  // auditioning the cast free: every actor's own lines are pre-rendered, so
  // hearing all ten costs ten file reads and no synthesis.
  if (text) u.searchParams.set("text", text);
  // An explicit persona lets one console audition ANOTHER actor without
  // recasting the set — the staged actor stays staged.
  const who = opts.persona || (persona && persona.id);
  if (who) u.searchParams.set("persona", who);
  // An explicit voice overrides the persona's assigned preset, so one line can
  // be auditioned across the cast.
  if (opts.voice) u.searchParams.set("voice", opts.voice);
  // A reference id clones: the server switches to the cloning family and
  // synthesises in the articipan's own voice.
  if (opts.ref) u.searchParams.set("ref", opts.ref);

  // Fetched rather than handed straight to <audio src>, for one reason: the
  // response carries X-Voaice-Backend, the server's own statement of which engine
  // actually produced this audio (audiocpp:pocket_tts / formant / …). An <audio>
  // element cannot see response headers, so src= forces the HUD to GUESS its
  // label from init-time hope. The label should follow the truth.
  const resp = await fetch(u.toString(), { mode: "cors", credentials: "omit" });
  if (!resp.ok) throw new Error(`voaice ${resp.status}`);
  backendLabel = resp.headers.get("X-Voaice-Backend") || "voaice";
  // The mouth shapes for THIS line, fetched in parallel with playback rather
  // than before it — the jaw falls back to the envelope for the first moments
  // and takes over when the track lands. Waiting for alignment before speaking
  // would trade a small visual gain for an audible delay.
  const vurl = resp.headers.get("X-Voaice-Visemes");
  visTrack = null; visT0 = 0;
  if (vurl) {
    fetch(vurl, { mode: "cors", credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && Array.isArray(j.track)) { visTrack = j.track; visSource = j.source || null; } })
      .catch(() => { visTrack = null; });
  }
  const blobUrl = URL.createObjectURL(await resp.blob());

  audioEl = new Audio();
  audioEl.crossOrigin = "anonymous";
  audioEl.src = blobUrl;
  const revoke = () => { try { URL.revokeObjectURL(blobUrl); } catch (e) {} };
  const srcNode = actx.createMediaElementSource(audioEl);
  srcNode.connect(analyser); srcNode.connect(dest);
  try {
    await new Promise((res, rej) => {
      // settle on ended OR pause — stopSpeaking() pauses the element, and a
      // promise that only listens for 'ended' would hang forever on manual stop
      audioEl.onended = res;
      audioEl.onpause = res;
      audioEl.onerror = () => rej(new Error("voaice endpoint unreachable"));
      visT0 = performance.now() / 1000;   // the track is relative to audio t=0
      audioEl.play().catch(rej);
    });
  } finally {
    try { srcNode.disconnect(); } catch (e) {}   // one graph node per utterance, released per utterance
    revoke();                                    // and one object URL per utterance, released per utterance
  }
}

function speakBrowser(text) {
  return new Promise((res, rej) => {
    if (!("speechSynthesis" in window)) return rej(new Error("no speechSynthesis"));
    utter = new SpeechSynthesisUtterance(text);
    if (chosenVoice) utter.voice = chosenVoice;
    utter.pitch = vPitch; utter.rate = vRate;
    utter.onboundary = () => { approxBoost = 0.25; };
    utter.onend = res;
    utter.onerror = (e) => (e.error === "interrupted" || e.error === "canceled") ? res() : rej(new Error(e.error || "tts error"));
    speechSynthesis.speak(utter);
  });
}

export async function speak(text, opts = {}) {
  if (!tier) throw new Error("initVoicey first");
  if (isSpeaking) stopSpeaking();
  isSpeaking = true;
  try {
    if (tier === "voaice") {
      try {
        await speakVoaice(text, opts);
        voaiceFails = 0;                    // a good utterance clears the record
      } catch (e) {
        // One blip is a blip. Downgrading the whole visit on a single transient
        // (a cold cache miss, a rate-limit tick) costs the sovereign voice for
        // the entire session — so retry once, and only then relabel.
        voaiceFails++;
        if (voaiceFails < 2) {
          try { await speakVoaice(text, opts); voaiceFails = 0; }
          catch (e2) { tier = "browser"; backendLabel = null; await speakBrowser(text); }
        } else {
          tier = "browser"; backendLabel = null; await speakBrowser(text);
        }
      }
    } else {
      await speakBrowser(text);
    }
  } finally {
    isSpeaking = false;
  }
}

export function stopSpeaking() {
  isSpeaking = false;
  try { audioEl && audioEl.pause(); } catch (e) {}
  audioEl = null;
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
}

// linesFor(persona) — what the actor says: its own recall corpus first
// (voice_examples from the .persona projection), else lines composed from
// the fields the roster actually has. Never an empty stage.
export function linesFor(p) {
  if (p && Array.isArray(p.voice_examples) && p.voice_examples.length) return p.voice_examples;
  const out = [];
  if (p && p.name) out.push(`I am ${p.name}${p.role ? " — " + p.role + "" : ""}.`);
  if (p && p.description) out.push(String(p.description));
  if (p && p.prompt) {
    const first = String(p.prompt).split(/(?<=[.!?])\s/)[0];
    if (first && first.length > 12) out.push(first);
  }
  if (p && Array.isArray(p.traits) && p.traits.length) out.push(`My traits: ${p.traits.slice(0, 4).join(", ")}.`);
  return out.length ? out : ["I am an actor on the ollywoo set."];
}
