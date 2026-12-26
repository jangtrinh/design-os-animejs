// prefers-reduced-motion version of an act: the scene holds one still pose per
// act and cuts to the next one when the reader scrolls into it. No scrubbing,
// no damping, no idle layer. `applyPose()` stays the single writer of arm,
// camera and background state.
import type { ArmRig } from '../scene/arm-rig';
import type { SceneContext } from '../scene/scene-setup';
import type { WireframeOverlay } from '../scene/wireframe-overlay';
import type { RenderLoop } from '../scene/render-loop';
import type { ActPose } from './act-tracks';
import type { ScrubController, ScrubRouter } from './scrub-controller';
import { applyPose } from './apply-scrub-pose';
import { trackSectionProgress } from './section-progress';

/**
 * Local progress each act is frozen at, in section-router.ts's ACTS order.
 * Every value has the zoom veil at 0. Hero stays at 0: dark background under
 * its white text, full render, rest pose. Blueprint is fully exploded and
 * labelled; zoom repeats that same frame, so crossing into it changes nothing.
 */
export const STILL_PROGRESS: readonly number[] = [0, 1, 0, 0.5, 1, 1];

export function createReducedMotionController(args: {
  sectionEl: HTMLElement;
  rig: ArmRig;
  ctx: SceneContext;
  overlay: WireframeOverlay;
  loop: RenderLoop;
  actIndex: number;
  poseFn: (p: number) => ActPose;
  router: ScrubRouter;
  onProgress?: (p: number) => void;
  veilEl?: HTMLElement;
}): ScrubController {
  const { sectionEl, rig, ctx, overlay, loop, actIndex, poseFn, router, onProgress, veilEl } = args;
  const stillP = STILL_PROGRESS[actIndex] ?? 0;
  const section = trackSectionProgress(sectionEl);
  let shown = false;

  loop.add(() => {
    router.report(actIndex, section.value());
    if (!router.isActive(actIndex)) {
      shown = false;
      return;
    }
    if (shown) return;
    shown = true;

    const pose = poseFn(stillP);
    applyPose(pose, rig, ctx, overlay);
    rig.setExplode(pose.explode);
    overlay.setLineColor(pose.lineColor);
    if (veilEl) veilEl.style.opacity = String(pose.veil);
    onProgress?.(stillP);
  });

  return {
    refresh(): void {
      section.refresh();
      shown = false; // part labels have to be projected again at the new size
    },
    destroy(): void {
      section.destroy();
    },
    progress(): number {
      return stillP;
    },
  };
}
