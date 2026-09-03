// akeu.js — MAKEUP. The department that puts skin and hair on the actor.
//
// (makeup → akeu, the same elision as movie → ovie, director → irecto,
// participant → articipan.)
//
// Every other module here is an organ: faicey sees, voicey speaks, monitor
// measures. akeu is the one that does not do anything functional — it decides
// what the actor LOOKS like, which is the department a real set would never
// confuse with the camera crew. So it is its own module, it owns only materials
// and hair geometry, and it can be applied to any head the set stages:
//
//   primitive   the procedural head — skin is its material, hair is added
//   faice       the globe — skin is the shell, hair sits on the crown
//   gltf        the morph head — skin is retinted, hair is added over it
//
// It never touches landmarks, blendshapes, audio or timing. If akeu is absent
// the actor is still fully functional and simply looks default, which is the
// correct dependency direction for a makeup department.
//
// SKIN is a small set of named tones rather than a colour picker, because an
// actor's look should be reproducible from a .persona field — `akeu:{skin,hair}`
// — not from whatever hex someone dragged to once.
//
// © Professor Codephreak - rage.pythai.net

/** Skin tones: base colour, roughness, and the subsurface-ish warmth in shadow. */
export const SKINS = {
  default:  { color: 0x2a3550, rough: 0.55, warm: 0x000000 },
  porcelain:{ color: 0xf1ddd2, rough: 0.42, warm: 0x3a1712 },
  fair:     { color: 0xe8c4a8, rough: 0.46, warm: 0x40160f },
  olive:    { color: 0xc79a6b, rough: 0.50, warm: 0x3a1608 },
  tan:      { color: 0xa9743f, rough: 0.52, warm: 0x30110a },
  bronze:   { color: 0x7d4a26, rough: 0.54, warm: 0x260c06 },
  deep:     { color: 0x4a2a18, rough: 0.50, warm: 0x1a0704 },
  // Not-human on purpose: an actor on this set is a model trained into a role,
  // and pretending every one of them is a person is its own kind of dishonesty.
  chrome:   { color: 0x9fb0c3, rough: 0.12, warm: 0x0a1018, metal: 0.9 },
  glass:    { color: 0x5ad7ff, rough: 0.05, warm: 0x001018, metal: 0.2, opacity: 0.45 },
  matte:    { color: 0x1b2233, rough: 0.95, warm: 0x000000 },
};

/** Hair: a style (how it is built) and a colour. */
export const HAIRS = {
  none:   null,
  crop:   { style: 'cap',   thick: 0.06, drop: 0.10 },
  bob:    { style: 'cap',   thick: 0.10, drop: 0.42 },
  long:   { style: 'cap',   thick: 0.11, drop: 0.85 },
  mohawk: { style: 'crest', thick: 0.09, drop: 0.16 },
  braids: { style: 'locks', thick: 0.05, drop: 0.70, count: 14 },
  locs:   { style: 'locks', thick: 0.07, drop: 0.55, count: 22 },
  halo:   { style: 'ring',  thick: 0.05, drop: 0.05 },
};

export const HAIR_COLORS = {
  black: 0x120f12, brown: 0x3a2418, auburn: 0x5c2412, blonde: 0xc9a15a,
  grey: 0x8a8f98, white: 0xe6edf3, accent: null,   // null = take the set's accent
};

export const skinNames = () => Object.keys(SKINS);
export const hairNames = () => Object.keys(HAIRS);
export const hairColorNames = () => Object.keys(HAIR_COLORS);

/**
 * createAkeu(THREE, opts) — the makeup department for one actor.
 *
 * apply(target, look) where target is { skinMeshes:[], crown:Object3D, radius }
 * and look is { skin, hair, hairColor }. Returns what was actually applied, so a
 * caller can report the look rather than assume it took.
 */
export function createAkeu(THREE, opts = {}) {
  const accent = new THREE.Color(opts.accent || '#5ad7ff');
  let hairGroup = null;
  let current = { skin: 'default', hair: 'none', hairColor: 'black' };

  function skinMaterial(name) {
    const s = SKINS[name] || SKINS.default;
    const m = new THREE.MeshStandardMaterial({
      color: s.color,
      roughness: s.rough,
      metalness: s.metal ?? 0.08,
      // `warm` stands in for subsurface scattering: real skin is not dark in
      // shadow, it is RED there, because light is coming back through it. A flat
      // emissive is a cheap lie that reads far truer than a correct black.
      emissive: s.warm,
      emissiveIntensity: s.warm ? 0.35 : 0,
    });
    if (s.opacity != null) { m.transparent = true; m.opacity = s.opacity; }
    return m;
  }

  function buildHair(THREE_, spec, colorName, radius) {
    if (!spec) return null;
    const g = new THREE.Group();
    const col = HAIR_COLORS[colorName];
    const mat = new THREE.MeshStandardMaterial({
      color: col === null || col === undefined ? accent : col,
      roughness: 0.82, metalness: 0.05,
    });
    const R = radius;

    if (spec.style === 'cap') {
      // A shell over the crown, opened downward by `drop` so a bob and a crop are
      // the same geometry at two lengths.
      const phi = Math.PI * (0.30 + 0.34 * spec.drop);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(R * (1 + spec.thick), 32, 24, 0, Math.PI * 2, 0, phi), mat);
      cap.position.y = R * 0.02;
      g.add(cap);
    } else if (spec.style === 'crest') {
      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(R * 0.16, R * (0.5 + spec.drop), R * 1.7), mat);
      crest.position.y = R * 0.92;
      g.add(crest);
    } else if (spec.style === 'locks') {
      const n = spec.count || 16;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const len = R * (0.55 + spec.drop);
        const lock = new THREE.Mesh(new THREE.CylinderGeometry(R * spec.thick * 0.5, R * spec.thick * 0.35, len, 6), mat);
        // Ring them around the crown, tilted outward so they hang rather than stand.
        lock.position.set(Math.cos(a) * R * 0.78, R * 0.45 - len * 0.35, Math.sin(a) * R * 0.78);
        lock.rotation.z = Math.cos(a) * 0.32;
        lock.rotation.x = -Math.sin(a) * 0.32;
        g.add(lock);
      }
    } else if (spec.style === 'ring') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.92, R * spec.thick, 10, 40), mat);
      ring.rotation.x = Math.PI / 2; ring.position.y = R * 0.62;
      g.add(ring);
    }
    return g;
  }

  /**
   * apply — put a look on an actor. Unknown names FALL BACK and are reported,
   * rather than throwing: the show does not stop because makeup was asked for a
   * colour it does not stock.
   */
  function apply(target, look = {}) {
    const skin = SKINS[look.skin] ? look.skin : (look.skin ? 'default' : current.skin);
    const hair = HAIRS[look.hair] !== undefined ? look.hair : (look.hair ? 'none' : current.hair);
    const hairColor = HAIR_COLORS[look.hairColor] !== undefined ? look.hairColor
                    : (look.hairColor ? 'black' : current.hairColor);
    const unknown = [];
    if (look.skin && !SKINS[look.skin]) unknown.push(`skin "${look.skin}"`);
    if (look.hair && HAIRS[look.hair] === undefined) unknown.push(`hair "${look.hair}"`);
    if (look.hairColor && HAIR_COLORS[look.hairColor] === undefined) unknown.push(`colour "${look.hairColor}"`);

    // skin
    const mat = skinMaterial(skin);
    for (const m of target.skinMeshes || []) {
      if (!m) continue;
      try { if (m.material && m.material !== mat) m.material.dispose?.(); } catch (e) {}
      m.material = mat;
    }

    // hair — torn down and rebuilt, so switching styles cannot leave the old one behind
    strip(target);
    const R = target.radius || 0.26;
    hairGroup = buildHair(THREE, HAIRS[hair], hairColor, R);
    if (hairGroup && target.crown) target.crown.add(hairGroup);

    current = { skin, hair, hairColor };
    return { ...current, unknown, applied: true };
  }

  function strip(target) {
    if (hairGroup) {
      hairGroup.parent?.remove(hairGroup);
      hairGroup.traverse((o) => {
        if (o.geometry) try { o.geometry.dispose(); } catch (e) {}
        if (o.material) try { o.material.dispose(); } catch (e) {}
      });
      hairGroup = null;
    }
  }

  return {
    apply, strip,
    look: () => ({ ...current }),
    skins: skinNames, hairs: hairNames, colors: hairColorNames,
    dispose: () => strip({}),
  };
}

export default createAkeu;
