// faice.js — the BASIC FAICE: a globe whose organs are the devices.
//
// The primitive head already had eyes, brows and a mouth, but they were
// decoration — geometry pushed around by numbers. This is the other idea: a face
// where each organ IS its input or output, so looking at the face tells you what
// the machine is actually doing.
//
//   eyes        the CAMERA. The live video is the iris texture — the faice sees
//               through the lens you are looking into. No camera, no sight: the
//               eyes go dark rather than pretending.
//   mouth       the SPEAKER, drawn as an OSCILLOSCOPE. The mouth is literally
//               the output waveform of the voice being spoken. It is not a jaw
//               approximating speech; it is the speech.
//   ears        the MICROPHONES. They swell with what is actually heard, so a
//               dead mic is visible as a face that cannot hear.
//   eyebrows    INFLECTION. Driven by f0 deviation from the speaker's own median,
//               because a brow tracks the melody of a voice, not its volume.
//   wrinklebrow the furrow BETWEEN the brows — effort. Loud and low and pressed
//               together; the shape a face makes under strain.
//
// The globe does NOT spin on its own. It sits still until a pointer grabs it,
// turns while dragged, and keeps the heading you leave it at. Idle rotation is a
// screensaver pretending to be life, and it makes it impossible to tell whether
// the thing is responding to you.
//
// Dependency-free apart from the three.js the set already vendors — passed in,
// not imported, so this module never pins a second copy.
//
// © Professor Codephreak - rage.pythai.net

export function createFaice(THREE, opts = {}) {
  const accent = new THREE.Color(opts.accent || '#5ad7ff');
  const R = opts.radius || 0.42;
  const group = new THREE.Group();

  // ── the globe ──────────────────────────────────────────────────────────────
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220, roughness: 0.35, metalness: 0.15,
    emissive: accent.clone().multiplyScalar(0.06),
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 36), shellMat);
  group.add(shell);
  // A wireframe over the globe so rotation is legible even on a dark sphere —
  // without it a still globe and a turning one look identical.
  const grid = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.002, 24, 18),
    new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.09 })
  );
  group.add(grid);

  const face = new THREE.Group();       // everything that faces forward
  group.add(face);

  // ── eyes = the camera ──────────────────────────────────────────────────────
  const eyeGeo = new THREE.SphereGeometry(R * 0.17, 24, 18);
  const blindMat = () => new THREE.MeshStandardMaterial({ color: 0x05070d, roughness: 0.9, emissive: 0x000000 });
  const eyeL = new THREE.Mesh(eyeGeo, blindMat());
  const eyeR = new THREE.Mesh(eyeGeo, blindMat());
  eyeL.position.set(-R * 0.38, R * 0.20, R * 0.80);
  eyeR.position.set(R * 0.38, R * 0.20, R * 0.80);
  face.add(eyeL, eyeR);
  // Lids — the face can close its eyes, which is how "camera off" should read.
  const lidGeo = new THREE.SphereGeometry(R * 0.185, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.5, side: THREE.DoubleSide });
  const lidL = new THREE.Mesh(lidGeo, lidMat), lidR = new THREE.Mesh(lidGeo, lidMat);
  lidL.position.copy(eyeL.position); lidR.position.copy(eyeR.position);
  face.add(lidL, lidR);

  let camTex = null;
  function setCamera(video) {
    disposeCam();
    if (!video) { eyeL.material = blindMat(); eyeR.material = blindMat(); return; }
    camTex = new THREE.VideoTexture(video);
    camTex.colorSpace = THREE.SRGBColorSpace;
    // The same texture in both eyes: two lenses, one camera — which is the truth
    // of the hardware, and stereo would be a lie about it.
    const m = new THREE.MeshBasicMaterial({ map: camTex });
    eyeL.material = m; eyeR.material = m;
  }
  function disposeCam() {
    if (camTex) { try { camTex.dispose(); } catch (e) {} camTex = null; }
  }

  // ── mouth = the speaker, drawn as an oscilloscope ──────────────────────────
  const SCOPE_N = opts.scopePoints || 128;
  const scopePos = new Float32Array(SCOPE_N * 3);
  const scopeGeo = new THREE.BufferGeometry();
  scopeGeo.setAttribute('position', new THREE.BufferAttribute(scopePos, 3));
  const scopeMat = new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.85 });
  const mouth = new THREE.Line(scopeGeo, scopeMat);
  mouth.position.set(0, -R * 0.34, R * 0.86);
  face.add(mouth);
  const MOUTH_W = R * 0.86;

  /** Draw the speaker's real waveform as the mouth. Silence is a flat line —
   *  a closed mouth, which is the honest resting shape. */
  function drawMouth(wave, gain) {
    for (let i = 0; i < SCOPE_N; i++) {
      const x = (i / (SCOPE_N - 1) - 0.5) * MOUTH_W;
      // Taper the ends so the line reads as lips rather than a stripe.
      const taper = Math.sin((i / (SCOPE_N - 1)) * Math.PI);
      const v = wave ? wave[Math.floor(i * wave.length / SCOPE_N)] : 0;
      scopePos[i * 3] = x;
      scopePos[i * 3 + 1] = v * gain * taper;
      scopePos[i * 3 + 2] = 0;
    }
    scopeGeo.attributes.position.needsUpdate = true;
  }
  drawMouth(null, 0);

  // ── ears = the microphones ─────────────────────────────────────────────────
  const earGeo = new THREE.TorusGeometry(R * 0.15, R * 0.035, 10, 22);
  const earMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220, roughness: 0.5, emissive: accent.clone().multiplyScalar(0.0),
  });
  const earL = new THREE.Mesh(earGeo, earMat.clone());
  const earR = new THREE.Mesh(earGeo, earMat.clone());
  earL.position.set(-R * 0.98, 0, 0); earL.rotation.y = Math.PI / 2;
  earR.position.set(R * 0.98, 0, 0); earR.rotation.y = Math.PI / 2;
  group.add(earL, earR);

  // ── eyebrows = inflection · wrinklebrow = effort ───────────────────────────
  const browGeo = new THREE.BoxGeometry(R * 0.34, R * 0.045, R * 0.05);
  const browMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.6 });
  const browL = new THREE.Mesh(browGeo, browMat), browR = new THREE.Mesh(browGeo, browMat);
  const BROW_Y = R * 0.46;
  browL.position.set(-R * 0.38, BROW_Y, R * 0.80);
  browR.position.set(R * 0.38, BROW_Y, R * 0.80);
  face.add(browL, browR);

  // The furrow: vertical creases between the brows, hidden until effort appears.
  const wrinkles = new THREE.Group();
  const wrMat = new THREE.MeshStandardMaterial({ color: 0x060a12, roughness: 0.9, transparent: true, opacity: 0 });
  for (const dx of [-R * 0.05, 0, R * 0.05]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(R * 0.018, R * 0.16, R * 0.03), wrMat);
    w.position.set(dx, BROW_Y - R * 0.06, R * 0.82);
    wrinkles.add(w);
  }
  face.add(wrinkles);

  // ── the globe turns only when grabbed ──────────────────────────────────────
  let dragging = false, lastX = 0, lastY = 0, dom = null;
  const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; dom?.setPointerCapture?.(e.pointerId); };
  const onUp = (e) => { dragging = false; try { dom?.releasePointerCapture?.(e.pointerId); } catch (err) {} };
  const onMove = (e) => {
    if (!dragging) return;
    // No inertia, no drift: the globe holds exactly the heading you leave it at,
    // so its stillness is information rather than a missing animation.
    group.rotation.y += (e.clientX - lastX) * 0.006;
    group.rotation.x = Math.max(-0.7, Math.min(0.7, group.rotation.x + (e.clientY - lastY) * 0.004));
    lastX = e.clientX; lastY = e.clientY;
  };
  function attachDrag(element) {
    detachDrag();
    dom = element;
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
  }
  function detachDrag() {
    if (!dom) return;
    dom.removeEventListener('pointerdown', onDown);
    dom.removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    removeEventListener('pointercancel', onUp);
    dom = null;
  }

  // ── per-frame ──────────────────────────────────────────────────────────────
  let f0med = 0, browS = 0, wrinkS = 0, earSL = 0, earSR = 0, lidS = 1;

  /**
   * update({ wave, speaking, micLevel, f0, f0conf, camOn, effort })
   *   wave      Float32Array of the SPEAKER's output — the mouth is this
   *   micLevel  0..1 of what the microphones hear — the ears are this
   *   f0/f0conf the voice's pitch — the brows are its deviation from median
   *   effort    0..1 — the wrinklebrow
   */
  function update(s = {}) {
    // mouth — the speaker's own waveform, or a closed line
    drawMouth(s.speaking ? s.wave : null, R * 0.42);
    scopeMat.opacity += ((s.speaking ? 0.95 : 0.35) - scopeMat.opacity) * 0.2;

    // ears — the microphones. Dead mic, still ears.
    const ml = Math.max(0, Math.min(1, s.micLevel || 0));
    earSL += (1 + ml * 0.55 - earSL) * 0.25; earSR += (1 + ml * 0.55 - earSR) * 0.25;
    earL.scale.setScalar(earSL); earR.scale.setScalar(earSR);
    earL.material.emissive.copy(accent).multiplyScalar(ml * 0.7);
    earR.material.emissive.copy(accent).multiplyScalar(ml * 0.7);

    // eyes — open only when the camera can actually see
    lidS += ((s.camOn ? 0 : 1) - lidS) * 0.18;
    lidL.scale.y = lidR.scale.y = Math.max(0.001, lidS);
    lidL.visible = lidR.visible = lidS > 0.02;

    // brows — INFLECTION, not volume: deviation from this speaker's own median
    // pitch, so a low voice and a high voice both read as expressive.
    if (s.f0 && (s.f0conf ?? 1) > 0.3) {
      f0med = f0med ? f0med + (s.f0 - f0med) * 0.02 : s.f0;
      const cents = 1200 * Math.log2(s.f0 / f0med);          // ±200 cents ≈ ±2 semitones
      browS += (Math.max(-1, Math.min(1, cents / 200)) - browS) * 0.25;
    } else browS *= 0.9;
    browL.position.y = BROW_Y + browS * R * 0.12;
    browR.position.y = BROW_Y + browS * R * 0.12;
    browL.rotation.z = -browS * 0.22; browR.rotation.z = browS * 0.22;

    // wrinklebrow — effort. Explicit if given; otherwise loud-and-low, which is
    // what pressing through a phrase actually looks like.
    const eff = s.effort != null ? s.effort
      : (s.speaking && s.f0 && f0med ? Math.max(0, (1200 * Math.log2(f0med / s.f0)) / 300) * Math.min(1, (s.level || 0) * 2) : 0);
    wrinkS += (Math.max(0, Math.min(1, eff)) - wrinkS) * 0.15;
    wrMat.opacity = wrinkS * 0.85;
    browL.position.x = -R * 0.38 + wrinkS * R * 0.06;        // brows draw together
    browR.position.x = R * 0.38 - wrinkS * R * 0.06;
  }

  function dispose() {
    detachDrag(); disposeCam();
    group.traverse((o) => {
      if (o.geometry) try { o.geometry.dispose(); } catch (e) {}
      if (o.material) try { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); } catch (e) {}
    });
  }

  return { group, face, update, setCamera, attachDrag, detachDrag, dispose,
           isDragging: () => dragging };
}

export default createFaice;
