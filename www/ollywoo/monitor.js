// monitor.js — what the set can actually HEAR and SEE, shown.
//
// ollywoo already fed the mic into the scene (particles, glow, a 3D scope ring)
// and the camera onto a plane inside the 3D world. Both are expressive and
// neither is legible: you cannot tell from a glowing particle field whether the
// mic is picking you up, clipping, or dead, and a video plane parked at
// (2.0, 1.3, -0.6) in world space is a prop, not a display.
//
// So this is the instrument panel — 2D, on top, honest:
//
//   MIC   oscilloscope (real waveform) · spectrum · level in dBFS with a peak
//         hold and a CLIP light · pitch in Hz with its note name · voiced/silent
//   CAM   the actual camera picture, with the face mesh drawn over it when
//         faicey has a lock, plus resolution, fps, distance and landmark count
//
// Dependency-free, vendored nothing. Self-driving rAF that stops dead when the
// panel is hidden or the tab is, because a monitor nobody is looking at should
// not cost a frame.
//
// © Professor Codephreak - rage.pythai.net

const CSS = `
.mon{position:fixed;right:12px;z-index:12;width:300px;border-radius:11px;overflow:hidden;
  border:1px solid color-mix(in srgb,var(--mon-accent) 28%,transparent);
  background:linear-gradient(160deg,rgba(6,9,17,.84),rgba(6,9,17,.6));
  backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
  box-shadow:0 0 24px -9px color-mix(in srgb,var(--mon-accent) 55%,transparent);
  font-family:'JetBrains Mono',ui-monospace,monospace;color:#e6edf3;font-size:10px}
.mon[hidden]{display:none}
.mon-h{display:flex;align-items:center;gap:6px;padding:6px 9px;
  border-bottom:1px solid color-mix(in srgb,var(--mon-accent) 16%,transparent);background:rgba(4,6,12,.5)}
.mon-h b{font-size:9px;letter-spacing:2px;text-transform:uppercase;color:var(--mon-accent);font-weight:700}
.mon-h .g{flex:1}
.mon-h .x{cursor:pointer;color:#6e7681;padding:1px 4px;border-radius:4px}
.mon-h .x:hover{color:#f85149;background:rgba(248,81,73,.1)}
.mon-h .x.on{color:#f85149;background:rgba(248,81,73,.14);animation:monrec 1.2s ease-in-out infinite}
@keyframes monrec{50%{opacity:.45}}
.mon-h [data-rec]{color:#f85149;font-size:9px;letter-spacing:.5px}
.mon canvas,.mon video{display:block;width:100%;background:#03050a}
/* A <video> has NO intrinsic height until metadata arrives, so without this the
   panel renders collapsed to a sliver and reads as "not showing". Reserve the
   box up front and let the picture fill it when it lands. */
.mon video{aspect-ratio:4/3;object-fit:cover;min-height:120px}
.mon-r{display:flex;flex-wrap:wrap;gap:8px;padding:6px 9px;color:#8b949e;line-height:1.5}
.mon-r b{color:#e6edf3;font-weight:400}
.mon-r .ok{color:#56d364}.mon-r .warn{color:#e3b341}.mon-r .bad{color:#f85149}
.mon-clip{color:#6e7681;letter-spacing:1px}
.mon-clip.lit{color:#f85149;text-shadow:0 0 8px rgba(248,81,73,.8)}
.mon-tools{display:flex;flex-wrap:wrap;gap:5px;padding:0 9px 8px}
.mon-tools button{cursor:pointer;font-family:inherit;font-size:9.5px;border-radius:999px;padding:4px 9px;
  color:#9fb0c3;border:1px solid rgba(121,192,255,.22);background:rgba(10,14,24,.55);
  transition:color .12s,border-color .12s,box-shadow .18s}
.mon-tools button:hover{color:var(--mon-accent);border-color:var(--mon-accent);
  box-shadow:0 0 11px -3px color-mix(in srgb,var(--mon-accent) 70%,transparent)}
.mon-tools button.on{color:#56d364;border-color:#56d364;background:rgba(86,211,100,.08)}
.mon-out{padding:0 9px 8px;color:#6e7681;line-height:1.5;word-break:break-all;max-height:96px;overflow-y:auto}
.mon-out b{color:var(--mon-accent);font-weight:400}
.mon-vwrap{position:relative}
.mon-vwrap canvas{display:block;width:100%;background:#03050a}
`;

/**
 * encodeWav — 16-bit mono PCM, written here in the browser.
 *
 * NOT an arbitrary choice. MediaRecorder gives webm/opus, audiocpp's --voice-ref
 * wants a WAV, and the host running audiocpp has NO ffmpeg. Encoding client-side
 * means the clip arrives in the one format everything downstream reads, and adds
 * a transcoder dependency to nobody.
 */
export function encodeWav(samples, sampleRate) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Decode any recorded blob → mono Float32 at a target rate, via the browser's
 *  own decoder. OfflineAudioContext does the resample, so no DSP of ours. */
export async function toMonoWav(blob, targetRate = 24000) {
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const decoded = await ac.decodeAudioData(await blob.arrayBuffer());
  ac.close();
  const frames = Math.ceil(decoded.duration * targetRate);
  const off = new OfflineAudioContext(1, frames, targetRate);
  const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
  const out = await off.startRendering();
  return { blob: encodeWav(out.getChannelData(0), targetRate), seconds: out.duration, sampleRate: targetRate };
}

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = (f) => {
  if (!f) return '—';
  const m = Math.round(12 * Math.log2(f / 440)) + 69;
  return NOTES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
};
const dbfs = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

export function mountMonitor(opts = {}) {
  const accent = opts.accent || '#5ad7ff';
  if (!document.getElementById('mon-css')) {
    const s = document.createElement('style');
    s.id = 'mon-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  // ── MIC panel ──────────────────────────────────────────────────────────────
  const mic = document.createElement('div');
  mic.className = 'mon'; mic.hidden = true;
  mic.style.setProperty('--mon-accent', accent);
  mic.style.top = '12px';
  mic.innerHTML = `
    <div class="mon-h"><b>mic · monitor</b><span class="g"></span>
      <span class="mon-clip" data-clip>CLIP</span><span class="x" data-close>✕</span></div>
    <canvas data-scope width="600" height="150"></canvas>
    <canvas data-spec  width="600" height="90"></canvas>
    <div class="mon-r">
      <span>level <b data-lvl>—</b></span>
      <span>peak <b data-peak>—</b></span>
      <span>pitch <b data-f0>—</b></span>
      <span>note <b data-note>—</b></span>
      <span data-state>silent</span>
    </div>
    <div class="mon-tools" data-mictools></div>
    <div class="mon-out" data-micout></div>`;
  document.body.appendChild(mic);

  // ── CAM panel ──────────────────────────────────────────────────────────────
  const cam = document.createElement('div');
  cam.className = 'mon'; cam.hidden = true;
  cam.style.setProperty('--mon-accent', accent);
  cam.innerHTML = `
    <div class="mon-h"><b>cam · display</b><span class="g"></span>
      <span data-rec></span>
      <span class="x" data-record title="record this stream">⏺</span>
      <span class="x" data-mirror title="mirror the picture">⇋</span><span class="x" data-close>✕</span></div>
    <div class="mon-vwrap">
      <!-- The <video> is a frame SOURCE only, deliberately hidden. Relying on it
           to paint itself means relying on stacking, transforms and object-fit
           all behaving inside a translucent blurred panel — and when that goes
           wrong you get a live camera with a black rectangle, which is exactly
           what was reported. Drawing frames onto a canvas we own cannot fail
           that way, and puts the mesh overlay in the same buffer. -->
      <video data-video muted playsinline style="display:none"></video>
      <canvas data-overlay width="480" height="360"></canvas>
    </div>
    <div class="mon-r">
      <span data-res>—</span><span data-fps>—</span><span data-face>no face</span><span data-dist></span>
    </div>
    <div class="mon-tools" data-camtools></div>
    <div class="mon-out" data-camout></div>`;
  document.body.appendChild(cam);

  const mq = (r, s) => r.querySelector(s);
  const scope = mq(mic, '[data-scope]'), spec = mq(mic, '[data-spec]');
  const sx = scope.getContext('2d'), px = spec.getContext('2d');
  const vid = mq(cam, '[data-video]'), ov = mq(cam, '[data-overlay]'), ox = ov.getContext('2d');

  let analyser = null, ftime = null, ffreq = null, pitchOf = null, micStream = null;
  let faceOf = null, mirror = true;
  let peakHold = 0, peakAt = 0, clipAt = 0, raf = 0;
  let frames = 0, fpsAt = 0, fps = 0;
  let rec = null, recChunks = [], recording = false, recAt = 0;

  mq(mic, '[data-close]').onclick = () => hideMic();
  mq(cam, '[data-close]').onclick = () => hideCam();
  mq(cam, '[data-mirror]').onclick = () => { mirror = !mirror; };
  mq(cam, '[data-record]').onclick = () => toggleRecord();

  function layout() {
    // Stack: mic on top when both are open, camera under it.
    // Keep the camera panel on screen: if the mic panel is tall, stacking the
    // camera under it can push it past the viewport, which looks like "not
    // showing" and is not.
    const top = mic.hidden ? 12 : mic.offsetHeight + 22;
    cam.style.top = Math.min(top, Math.max(12, innerHeight - cam.offsetHeight - 12)) + 'px';
  }

  function draw() {
    raf = 0;
    if (document.hidden) { schedule(); return; }

    // ── mic ──
    if (!mic.hidden && analyser && ftime) {
      analyser.getFloatTimeDomainData(ftime);
      analyser.getByteFrequencyData(ffreq);

      let peak = 0, acc = 0;
      for (let i = 0; i < ftime.length; i++) { const v = ftime[i], a = v < 0 ? -v : v; if (a > peak) peak = a; acc += v * v; }
      const rms = Math.sqrt(acc / ftime.length);

      // oscilloscope — the real waveform, edge-triggered on the rising zero
      // crossing so a steady tone stands still instead of sliding.
      const W = scope.width, H = scope.height, mid = H / 2;
      sx.clearRect(0, 0, W, H);
      sx.strokeStyle = 'rgba(121,192,255,.13)'; sx.lineWidth = 1;
      sx.beginPath(); sx.moveTo(0, mid); sx.lineTo(W, mid); sx.stroke();
      let t0 = 0;
      for (let i = 1; i < ftime.length / 2; i++) if (ftime[i - 1] <= 0 && ftime[i] > 0) { t0 = i; break; }
      const span = Math.min(ftime.length - t0, 1024);
      sx.strokeStyle = accent; sx.lineWidth = 1.6; sx.beginPath();
      for (let i = 0; i < span; i++) {
        const y = mid - Math.max(-1, Math.min(1, ftime[t0 + i])) * (mid - 4);
        const x = (i / span) * W;
        i ? sx.lineTo(x, y) : sx.moveTo(x, y);
      }
      sx.stroke();

      // spectrum — log-spaced bars, so speech is not crushed into the left edge
      const SW = spec.width, SH = spec.height, bins = ffreq.length, bars = 64;
      px.clearRect(0, 0, SW, SH);
      for (let b = 0; b < bars; b++) {
        const lo = Math.floor(Math.pow(bins, b / bars)), hi = Math.max(lo + 1, Math.floor(Math.pow(bins, (b + 1) / bars)));
        let m = 0; for (let i = lo; i < hi && i < bins; i++) if (ffreq[i] > m) m = ffreq[i];
        const h = (m / 255) * SH, w = SW / bars;
        px.fillStyle = `hsl(${190 + (m / 255) * 70},85%,${35 + (m / 255) * 30}%)`;
        px.fillRect(b * w, SH - h, w - 1, h);
      }

      // level + peak hold + clip
      const now = performance.now();
      if (peak >= peakHold || now - peakAt > 1200) { peakHold = peak; peakAt = now; }
      if (peak >= 0.995) clipAt = now;
      const lvl = dbfs(rms), pk = dbfs(peakHold);
      const lvlEl = mq(mic, '[data-lvl]');
      lvlEl.textContent = isFinite(lvl) ? lvl.toFixed(1) + ' dB' : '−∞';
      lvlEl.className = lvl > -3 ? 'bad' : lvl > -30 ? 'ok' : '';
      mq(mic, '[data-peak]').textContent = isFinite(pk) ? pk.toFixed(1) + ' dB' : '−∞';
      mq(mic, '[data-clip]').classList.toggle('lit', now - clipAt < 900);

      const pd = pitchOf ? pitchOf(ftime) : null;
      const voiced = pd && pd.f0 && pd.conf > 0.3;
      mq(mic, '[data-f0]').textContent = voiced ? pd.f0.toFixed(1) + ' Hz' : '—';
      mq(mic, '[data-note]').textContent = voiced ? noteName(pd.f0) : '—';
      const st = mq(mic, '[data-state]');
      st.textContent = voiced ? 'voiced' : (rms > 0.004 ? 'sound' : 'silent');
      st.className = voiced ? 'ok' : '';
    }

    // ── cam ──
    if (!cam.hidden && !vid.videoWidth) {
      // Open, but no pixels. Say which, rather than showing an empty box that
      // looks identical to a broken panel.
      const r = mq(cam, '[data-res]');
      if (!/no picture/.test(r.textContent)) r.textContent = vid.srcObject ? 'waiting for frames…' : 'no stream';
    }
    if (!cam.hidden && vid.videoWidth) {
      mq(cam, '[data-res]').className = '';
      frames++;
      const now = performance.now();
      if (now - fpsAt > 500) { fps = Math.round(frames * 1000 / (now - fpsAt)); frames = 0; fpsAt = now; }
      if (ov.width !== vid.videoWidth) { ov.width = vid.videoWidth; ov.height = vid.videoHeight; }
      mq(cam, '[data-res]').textContent = `${vid.videoWidth}\u00d7${vid.videoHeight}`;
      mq(cam, '[data-fps]').textContent = `${fps} fps`;

      // PAINT THE FRAME OURSELVES. This is the fix for "camera light on, black
      // rectangle": we no longer depend on the <video> element rendering itself
      // inside a blurred translucent panel. Mirroring is a transform on the
      // context, so the overlay lands in the same space as the picture.
      ox.save();
      if (mirror) { ox.translate(ov.width, 0); ox.scale(-1, 1); }
      try { ox.drawImage(vid, 0, 0, ov.width, ov.height); }
      catch (e) { ox.restore(); ox.fillStyle = '#03050a'; ox.fillRect(0, 0, ov.width, ov.height); ox.save(); }

      const f = faceOf ? faceOf() : null;
      const fe = mq(cam, '[data-face]');
      if (f && f.present && f.points) {
        // The face mesh over the real picture — the most direct possible answer
        // to "can the camera see me": if the dots track your face, it can.
        ox.fillStyle = accent;
        for (const pt of f.points) ox.fillRect(pt.x * ov.width - 1, pt.y * ov.height - 1, 2, 2);
        ox.restore();
        fe.textContent = 'face \u2713'; fe.className = 'ok';
        mq(cam, '[data-dist]').textContent = `${f.distance_m} m \u00b7 ${f.points.length} pts`;
      } else {
        ox.restore();
        fe.textContent = f ? 'no face' : 'faicey off';
        fe.className = f ? 'warn' : '';
        mq(cam, '[data-dist]').textContent = '';
      }
      if (recording) mq(cam, '[data-rec]').textContent = `\u23fa ${((now - recAt) / 1000).toFixed(1)}s`;
    }
    schedule();
  }
  function schedule() { if (!raf && (!mic.hidden || !cam.hidden)) raf = requestAnimationFrame(draw); }

  function showMic(an, opt = {}) {
    analyser = an;
    micStream = opt.stream || null;   // so ⏺ can mix the mic into the recording
    ftime = new Float32Array(an.fftSize);
    ffreq = new Uint8Array(an.frequencyBinCount);
    pitchOf = opt.pitch || null;
    mic.hidden = false; layout(); schedule();
  }
  function hideMic() { mic.hidden = true; analyser = null; layout(); }

  async function showCam(stream, opt = {}) {
    // The panel owns its own <video>. Sharing the 3D texture's element would
    // couple the display to the scene; a second element on the same MediaStream
    // costs nothing and keeps them independent.
    faceOf = opt.face || null;
    cam.hidden = false; layout(); schedule();
    mq(cam, '[data-res]').textContent = 'opening…';
    try {
      vid.srcObject = stream;
      // Wait for metadata, or say why not. play() resolving does NOT mean there
      // are pixels — videoWidth stays 0 until the first frame is described, and
      // a panel that silently shows nothing is the failure being reported here.
      if (!vid.videoWidth) {
        await new Promise((res, rej) => {
          const t = setTimeout(() => rej(new Error('no video frames after 8s')), 8000);
          vid.onloadedmetadata = () => { clearTimeout(t); res(); };
          vid.onerror = () => { clearTimeout(t); rej(new Error('video element error')); };
        });
      }
      await vid.play().catch((e) => { throw new Error(`autoplay refused: ${e.message}`); });
      layout();
    } catch (e) {
      mq(cam, '[data-res]').textContent = `no picture: ${e.message}`;
      mq(cam, '[data-res]').className = 'bad';
    }
  }
  function hideCam() { cam.hidden = true; try { vid.srcObject = null; } catch (e) {} faceOf = null; layout(); }

  // ── tools ──────────────────────────────────────────────────────────────────
  // The panels are where the instruments live, so the tools that act on what
  // they show live here too: voicey's on the mic, the faice clone's on the cam.
  // Each is a {label, title, run, toggle} the host supplies — the monitor knows
  // how to present a tool, never what any particular tool means.
  function mkTools(host, list, outEl) {
    host.innerHTML = '';
    for (const t of list) {
      const b = document.createElement('button');
      b.textContent = t.label; b.title = t.title || t.label;
      if (t.on) b.classList.add('on');
      b.onclick = async () => {
        try {
          const r = await t.run({ say: (h) => { outEl.innerHTML = h; } });
          if (t.toggle) b.classList.toggle('on');
          if (typeof r === 'string') outEl.innerHTML = r;
        } catch (e) { outEl.innerHTML = `<span style="color:#f85149">${e?.message || e}</span>`; }
      };
      host.appendChild(b);
    }
  }

  /**
   * Easy stream record — one button, no setup. Records the CANVAS, so what you
   * save is exactly what you were shown (mesh overlay and all), and mixes in the
   * microphone when it is open, because a silent recording of a face is rarely
   * what anyone wanted.
   */
  function toggleRecord() {
    if (recording) { try { rec && rec.stop(); } catch (e) {} return; }
    try {
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4']
        .find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
      const cs = ov.captureStream(30);
      if (micStream) micStream.getAudioTracks().forEach((t) => cs.addTrack(t));
      rec = new MediaRecorder(cs, mime ? { mimeType: mime } : undefined);
      recChunks = [];
      rec.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
      rec.onstop = () => {
        recording = false;
        mq(cam, '[data-record]').classList.remove('on');
        const type = mime || 'video/webm', ext = type.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(recChunks, { type });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `ollywoo-cam-${Date.now()}.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        mq(cam, '[data-rec]').textContent = `saved ${(blob.size / 1e6).toFixed(1)} MB`;
      };
      rec.start(1000);
      recording = true; recAt = performance.now();
      mq(cam, '[data-record]').classList.add('on');
    } catch (e) {
      mq(cam, '[data-rec]').textContent = `cannot record: ${e.message || e}`;
    }
  }

  /** A rolling few seconds of mic audio, so a voiceprint has something to measure.
   *  Held here rather than in the host because the monitor is already the thing
   *  holding the analyser. */
  let ring = null, ringAt = 0, ringRate = 48000;
  function captureSeconds(sec = 3) {
    if (!ring) return null;
    const want = Math.min(ring.length, Math.floor(sec * ringRate));
    const outBuf = new Float32Array(want);
    for (let i = 0; i < want; i++) outBuf[i] = ring[(ringAt - want + i + ring.length) % ring.length];
    return { samples: outBuf, sampleRate: ringRate };
  }

  return {
    showMic, hideMic, showCam, hideCam, toggleRecord,
    isRecording: () => recording,
    micOpen: () => !mic.hidden, camOpen: () => !cam.hidden,
    setMicTools: (list) => mkTools(mq(mic, '[data-mictools]'), list, mq(mic, '[data-micout]')),
    setCamTools: (list) => mkTools(mq(cam, '[data-camtools]'), list, mq(cam, '[data-camout]')),
    micSay: (h) => { mq(mic, '[data-micout]').innerHTML = h; },
    camSay: (h) => { mq(cam, '[data-camout]').innerHTML = h; },
    captureSeconds,
    setAccent(c) { mic.style.setProperty('--mon-accent', c); cam.style.setProperty('--mon-accent', c); },
  };
}

export default mountMonitor;
