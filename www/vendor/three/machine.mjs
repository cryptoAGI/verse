/*!
 * DeltaVerse three.js machine — modular tier loader (lean core; engine tiers load on demand).
 *
 * Clean-room: dynamic-imports the vendored, minified builds (NO CDN). Tiers: webgl · webgpu · webcpu(fallback).
 * Lean and mean — the public IPFS app loads only what a scene needs; the FULL engine ships in the Tauri2
 * client dapp; heavy tiers are chunked to Lighthouse (5GB lifetime) and retrieved via incentivized gateways.
 *
 *   import { loadThree, loadAddon } from '/vendor/three/machine.mjs';
 *   const THREE = await loadThree('auto');           // webgpu if the device has it, else webgl
 *   const { OrbitControls } = await loadAddon('controls/OrbitControls.js');
 *
 * webcpu: the zero-GPU floor is the nGn 2D-canvas expression layer (engine/ngn/*.js) — motion + interaction
 * with no GPU at all; this loader covers the GPU tiers.
 */
const BUILD = new URL('./build/', import.meta.url);

export const THREE_TIERS = {
  webgl: new URL('three.module.min.js', BUILD).href,   // imports ./three.core.min.js (resolved relatively)
  webgpu: new URL('three.webgpu.min.js', BUILD).href,  // standalone (carries its own core)
  tsl: new URL('three.tsl.min.js', BUILD).href
};

/** Choose a tier: explicit, or 'auto' → webgpu when navigator.gpu exists, else webgl. */
export function pickTier(pref) {
  if (pref && pref !== 'auto') return pref;
  return (typeof navigator !== 'undefined' && navigator.gpu) ? 'webgpu' : 'webgl';
}

/** Dynamically import a three.js tier; the returned namespace is tagged with __tier. */
export async function loadThree(pref) {
  const tier = pickTier(pref);
  const mod = await import(THREE_TIERS[tier] || THREE_TIERS.webgl);
  try { mod.__tier = tier; } catch (e) { /* frozen namespace — ignore */ }
  return mod;
}

/** Load an addon by path relative to vendor/three/addons (e.g. 'controls/OrbitControls.js'). */
export async function loadAddon(rel) {
  return import(new URL('./addons/' + rel, import.meta.url).href);
}
