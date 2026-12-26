// Composition root: wires renderer/scene, model load, Arm Rig, wireframe
// overlay and the Hero Intro behind the single owned render loop.
import './styles/main.css';
// Fable typography ruling: Space Grotesk Variable (display+body) + JetBrains
// Mono (labels/code/chip/ticker/credit) via fontsource self-hosted files.
import '@fontsource-variable/space-grotesk';
import '@fontsource/jetbrains-mono/400.css';
import { isWebGLAvailable, prefersReducedMotion } from './lib/motion-prefs';
import { createSceneContext } from './scene/scene-setup';
import { createRenderLoop } from './scene/render-loop';
import { loadArmModel } from './scene/model-loader';
import { buildArmRig } from './scene/arm-rig';
import { createWireframeOverlay } from './scene/wireframe-overlay';
import { createHeroIntro } from './motion/hero-intro';
import { wireActs, wireActsWithoutScene, type ActWiring } from './motion/act-wiring';
import { createLoaderOverlay } from './ui/loader-overlay';
import { createHeroReveals } from './ui/hero-reveals';
import { createPartLabels } from './ui/part-labels';
import { createTicker } from './ui/ticker';

const RESIZE_DEBOUNCE_MS = 150;

const loader = createLoaderOverlay();
const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement | null;

// No WebGL, or the 3D scene could not be built: hide the canvas and the loader
// and let the copy, the links and the ticker follow the scroll without it.
function showFallback(): void {
  document.getElementById('webgl-fallback')?.removeAttribute('hidden');
  if (canvas) canvas.hidden = true;
  loader.hide();
  createHeroReveals(true).showInstantly();

  const loop = createRenderLoop(() => {});
  const wiring = wireActsWithoutScene({ loop, ticker: createTicker() });
  window.addEventListener('resize', () => wiring.refresh());
  loop.start();
}

async function bootstrap(): Promise<void> {
  // Step 1: WebGL unavailable -> static fallback, no canvas/loader.
  if (!canvas || !isWebGLAvailable()) {
    showFallback();
    return;
  }

  // Step 2: renderer/camera/lights + the single owned render loop.
  const reducedMotion = prefersReducedMotion();
  const ctx = createSceneContext(canvas);
  const loop = createRenderLoop(() => ctx.render());

  // Step 4: load gltf with real loader %; a failure ends in the catch below.
  const model = await loadArmModel('/model/scene.gltf', (ratio) => loader.setProgress(ratio));

  // Steps 5-6: mount model, build Arm Rig + wireframe overlay, zero pose.
  ctx.scene.add(model.root);
  const rig = buildArmRig(model);
  // M-5: overlay computes its clipping bounds from the rig (union of bboxes
  // across the choreography's pose range) — see wireframe-overlay.ts.
  const overlay = createWireframeOverlay(model, rig);
  rig.setPose({ baseYawDeg: 0, shoulderPitchDeg: 0, elbowPitchDeg: 0 });

  // Step 7: resize wiring lives in main.ts per scene-setup contract. Camera
  // aspect updates immediately; every act's scroll-range recompute is
  // debounced 150ms on the same listener via ActWiring.refresh().
  let wiring: ActWiring | null = null;
  let resizeDebounceTimer = 0;
  function handleResize(): void {
    ctx.resize();
    window.clearTimeout(resizeDebounceTimer);
    resizeDebounceTimer = window.setTimeout(() => wiring?.refresh(), RESIZE_DEBOUNCE_MS);
  }
  window.addEventListener('resize', handleResize);
  ctx.resize();

  // Step 8: start the single RAF loop.
  loop.start();

  // Step 9: Hero Intro — wireframe draw-in then crossfade to PBR, once.
  const intro = createHeroIntro(overlay, rig, ctx);
  loop.add(() => intro.tick());

  if (reducedMotion) {
    intro.skipToEnd();
  } else {
    await intro.play();
  }

  // Step 10: reveal the scene once the first frame has rendered.
  loader.hide();

  // Step 12: headline -> subtitle -> CTA reveal, right after the Hero Intro
  // resolves (UC-01a), before the scrub controller (step 14) is created.
  const reveals = createHeroReveals(reducedMotion);
  if (reducedMotion) {
    reveals.showInstantly();
  } else {
    reveals.play();
  }

  // Step 13-14: part labels + film-strip ticker. act-wiring.ts creates the
  // section router + one ScrubController per act (single render-loop owner,
  // per-frame gating so exactly one act writes camera/rig/background), wires
  // labels to the blueprint act's onProgress and the ticker to the router's
  // page-global progress.
  // Phase 03: part-labels.ts now resolves each of its 8 anchors generically
  // from the live scene graph (model.byName), so main.ts no longer needs
  // rig.pivotWorldPositions() here (the rig method itself stays — it is
  // still the documented rig contract and is cheap).
  const labels = createPartLabels({
    camera: ctx.camera,
    canvas,
    nodes: model.byName,
    reducedMotion,
  });
  const ticker = createTicker();
  // Phase 05: shared zoom-through veil element (#zoom-veil, index.html) —
  // forwarded to every act's ScrubController; only acts 2 (zoom) and 3
  // (scroll) ever write a non-zero opacity (act-tracks.ts).
  const veilEl = document.getElementById('zoom-veil') ?? undefined;

  wiring = wireActs({ rig, ctx, overlay, loop, reducedMotion, labels, ticker, veilEl });
}

bootstrap().catch((err) => {
  console.error('3D scene unavailable', err);
  showFallback();
});
