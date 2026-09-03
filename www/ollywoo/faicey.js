// faicey.js — webcam face recognition + distance finder for the ollywoo ovie.
// Wraps MediaPipe FaceLandmarker (vendored from facerig → /vendor/mediapipe).
// Returns, per frame: face presence, a distance estimate (inter-ocular proxy),
// head position (for parallax) and blendshapes (jawOpen → the actor "speaks").
// Cleaned house into DeltaVerse so it runs offline, no CDN.
import { FaceLandmarker, FilesetResolver } from "/vendor/mediapipe/vision_bundle.mjs";

let landmarker = null;
let lastVideoTime = -1;
let lastResult = null;

export async function initFaicey() {
  if (landmarker) return landmarker;
  const fileset = await FilesetResolver.forVisionTasks("/vendor/mediapipe/wasm");
  landmarker = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: "/vendor/mediapipe/face_landmarker.task" },
    runningMode: "VIDEO",
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
  return landmarker;
}

export function disposeFaicey() {
  try { landmarker && landmarker.close(); } catch (e) {}
  landmarker = null; lastVideoTime = -1; lastResult = null;
}

// detect(video, tsMs) → null | { present, iod, proximity, distance_m, head:{x,y,z}, blendshapes, landmarks }
export function detect(video, tsMs) {
  if (!landmarker || !video || video.readyState < 2) return null;
  // New-frame gating: consumers poll at rAF (60+ fps) but the camera delivers ~30 fps —
  // re-detecting an unchanged frame doubles CPU for identical output, so return the cached read.
  if (video.currentTime === lastVideoTime) return lastResult;
  lastVideoTime = video.currentTime;
  let r;
  try { r = landmarker.detectForVideo(video, tsMs); } catch (e) { return (lastResult = null); }
  if (!r || !r.faceLandmarks || !r.faceLandmarks.length) return (lastResult = { present: false });
  const lm = r.faceLandmarks[0];
  // inter-ocular distance: left-eye-outer (33) ↔ right-eye-outer (263), normalized.
  const a = lm[33], b = lm[263];
  const iod = Math.hypot(a.x - b.x, a.y - b.y);
  // distance finder: a closer face has a larger iod. Map to a proximity 0..1 and a
  // rough metric distance (the human IOD ~0.063 m subtends iod fraction of frame).
  const proximity = Math.max(0, Math.min(1, (iod - 0.06) / (0.22 - 0.06)));
  const distance_m = +(0.063 / Math.max(iod, 0.03) * 1.2).toFixed(2);
  const nose = lm[1];
  const head = { x: nose.x - 0.5, y: nose.y - 0.5, z: proximity };  // -0.5..0.5 parallax + proximity
  const bs = {};
  (r.faceBlendshapes?.[0]?.categories || []).forEach((c) => { bs[c.categoryName] = c.score; });
  // head pose (pitch/yaw/roll, radians) from the facial transformation matrix
  // (column-major 4x4; top-left 3x3 is rotation). XYZ extraction.
  let pose = null;
  const M = r.facialTransformationMatrixes?.[0]?.data;
  if (M && M.length >= 11) {
    const cl = (v) => Math.max(-1, Math.min(1, v));
    pose = {
      pitch: Math.atan2(-M[9], M[10]),  // R12, R22
      yaw: Math.asin(cl(M[8])),         // R02
      roll: Math.atan2(-M[4], M[0]),    // R01, R00
    };
  }
  return (lastResult = { present: true, iod, proximity, distance_m, head, pose, blendshapes: bs, landmarks: lm.length, points: lm });
}

// topology() — the FaceLandmarker tesselation: the connection list (pairs of
// landmark indices) that turns the 478 points into the canonical face MESH.
// This is the wireframe-to-face-clone substrate: consumers draw one line
// segment per connection and the participant's actual face geometry appears.
export function topology() {
  return (FaceLandmarker && FaceLandmarker.FACE_LANDMARKS_TESSELATION) || [];
}

// derive(blendshapes) → the shared expression vocabulary (gaze, smile, jaw, brows…) so every
// consumer (the ovie set, DVDirector senses) reads the same face the same way.
export function derive(bs) {
  bs = bs || {};
  const g = (n) => bs[n] || 0;
  return {
    jaw: g("jawOpen"),
    smile: (g("mouthSmileLeft") + g("mouthSmileRight")) / 2,
    frown: (g("mouthFrownLeft") + g("mouthFrownRight")) / 2,
    pucker: g("mouthPucker"),
    puff: g("cheekPuff"),
    sneer: (g("noseSneerLeft") + g("noseSneerRight")) / 2,
    browUp: Math.max(g("browInnerUp"), g("browOuterUpLeft"), g("browOuterUpRight")),
    browDownL: g("browDownLeft"),
    browDownR: g("browDownRight"),
    wide: (g("eyeWideLeft") + g("eyeWideRight")) / 2,
    blinkL: g("eyeBlinkLeft"),
    blinkR: g("eyeBlinkRight"),
    // gaze: +x = looking to the participant's left on screen, +y = looking up
    gazeX: (g("eyeLookOutLeft") + g("eyeLookInRight")) / 2 - (g("eyeLookInLeft") + g("eyeLookOutRight")) / 2,
    gazeY: (g("eyeLookUpLeft") + g("eyeLookUpRight")) / 2 - (g("eyeLookDownLeft") + g("eyeLookDownRight")) / 2,
  };
}
