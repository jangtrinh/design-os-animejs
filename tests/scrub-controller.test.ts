// Reduced-motion branch of scrub-controller.ts with fake ArmRig/SceneContext/
// WireframeOverlay/RenderLoop collaborators (no DOM/three.js needed — this
// repo's vitest environment is plain "node"). The 'animejs' module is mocked
// for the reason given in scrub-controller-router-gate.test.ts. The scroll-
// driven branch lives in that file and its -idle-gate/-handoff siblings.
import { describe, expect, it, vi } from 'vitest';
import { makeFakes } from './scrub-controller-fakes';

const states = vi.hoisted(() => [] as { p: number }[]);

vi.mock('animejs', () => ({
  onScroll: () => ({ refresh: vi.fn(), revert: vi.fn() }),
  createTimeline: () => ({
    add: (state: { p: number }) => {
      states.push(state);
      return { revert: vi.fn() };
    },
  }),
}));

import { createScrubController } from '../src/motion/scrub-controller';
import { poseAtAct } from '../src/motion/act-tracks';
import { poseAt } from '../src/motion/scrub-tracks';
import { ACTS, activeIndex } from '../src/motion/section-router';

/** All six acts in reduced motion behind the router's own active-act rule. */
function setup() {
  states.length = 0;
  const fakes = makeFakes();
  const veilEl = { style: { opacity: '' } } as unknown as HTMLElement;
  const local = ACTS.map(() => 0);
  const router = {
    isActive: (i: number) => i === activeIndex(local),
    report: (i: number, p: number) => void (local[i] = p),
  };
  const onProgress = vi.fn();
  const controllers = ACTS.map((_act, actIndex) =>
    createScrubController({
      ...fakes,
      reducedMotion: true,
      actIndex,
      poseFn: (p) => poseAtAct(actIndex, p),
      router,
      veilEl,
      onProgress: actIndex === 1 ? onProgress : undefined,
    }),
  );
  const frames = fakes.add.mock.calls.map((call) => call[0] as (dt: number) => void);
  /** Scrolls to local progress `p` of act `index`; earlier acts are complete. */
  function scrollTo(index: number, p: number): void {
    states.forEach((state, i) => (state.p = i < index ? 1 : i === index ? p : 0));
    // The real router settles the active act between two frames.
    for (let i = 0; i < 2; i++) for (const frame of frames) frame(0.016);
  }
  return { fakes, veilEl, local, onProgress, controllers, scrollTo };
}

describe('createScrubController — reduced-motion branch', () => {
  it('holds the hero at poseAt(0): dark background, full render, neutral line colour', () => {
    const { fakes, scrollTo } = setup();
    scrollTo(0, 0);

    const expected = poseAt(0);
    expect(fakes.setPose).toHaveBeenLastCalledWith({
      baseYawDeg: expected.baseYawDeg,
      shoulderPitchDeg: expected.shoulderPitchDeg,
      elbowPitchDeg: expected.elbowPitchDeg,
    });
    const x = expected.camRadius * Math.sin(expected.camPhi) * Math.sin(expected.camTheta);
    const y = expected.camRadius * Math.cos(expected.camPhi) + expected.camTargetY;
    const z = expected.camRadius * Math.sin(expected.camPhi) * Math.cos(expected.camTheta);
    expect(fakes.positionSet).toHaveBeenLastCalledWith(x, y, z);
    expect(fakes.lookAt).toHaveBeenLastCalledWith(0, expected.camTargetY, 0);
    expect(fakes.setBackgroundMix).toHaveBeenLastCalledWith(0);
    expect(fakes.setMix).toHaveBeenLastCalledWith(0);
    expect(fakes.setLineColor).toHaveBeenLastCalledWith(0xa7a29c);
  });

  it('makes every act active as the reader scrolls, never behind the veil', () => {
    const { veilEl, local, scrollTo } = setup();
    ACTS.forEach((_act, index) => {
      veilEl.style.opacity = '1'; // left behind by the act before
      scrollTo(index, 0.01);
      expect(activeIndex(local)).toBe(index);
      expect(veilEl.style.opacity).toBe('0');
    });
  });

  it('puts the blueprint on paper, pulled apart, and projects its labels once', () => {
    const { fakes, onProgress, scrollTo } = setup();
    scrollTo(1, 0.01);

    expect(fakes.setBackgroundMix).toHaveBeenLastCalledWith(1);
    expect(fakes.setExplode).toHaveBeenLastCalledWith(1);
    expect(fakes.setLineColor).toHaveBeenLastCalledWith(0x1a1a1a);
    expect(onProgress).toHaveBeenCalledTimes(1);
  });

  it('does not move the scene while the reader scrolls inside one act', () => {
    const { fakes, scrollTo } = setup();
    scrollTo(3, 0.1);
    fakes.setPose.mockClear();
    fakes.positionSet.mockClear();

    for (const p of [0.2, 0.5, 0.9]) scrollTo(3, p);

    expect(fakes.setPose).not.toHaveBeenCalled();
    expect(fakes.positionSet).not.toHaveBeenCalled();
  });

  it('refresh() projects the labels again at the new size', () => {
    const { onProgress, controllers, scrollTo } = setup();
    scrollTo(1, 0.5);
    for (const controller of controllers) controller.refresh();
    scrollTo(1, 0.5);

    expect(onProgress).toHaveBeenCalledTimes(2);
  });
});
