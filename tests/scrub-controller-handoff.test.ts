// Two acts share one #zoom-veil element and one wireframe overlay. Whatever
// the last act left on them must be overwritten by the act that takes over,
// also when the scroll position jumps (browser Back, a link, a reload) instead
// of passing through every frame in between.
import { describe, expect, it, vi } from 'vitest';
import { poseAt } from '../src/motion/scrub-tracks';
import type { ActPose } from '../src/motion/act-tracks';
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

function setup() {
  states.length = 0;
  const fakes = makeFakes();
  const veilEl = { style: { opacity: '' } } as unknown as HTMLElement;
  let active = 0;
  const router = { isActive: (i: number) => i === active, report: vi.fn() };
  const looks: Pick<ActPose, 'veil' | 'lineColor'>[] = [
    { veil: 0, lineColor: 0x111111 },
    { veil: 1, lineColor: 0x222222 },
  ];
  const onProgress = vi.fn();
  looks.forEach((look, actIndex) =>
    createScrubController({
      ...fakes,
      reducedMotion: false,
      actIndex,
      poseFn: () => ({ ...poseAt(0), ...look }),
      router,
      veilEl,
      onProgress: actIndex === 0 ? onProgress : undefined,
    }),
  );
  const frames = fakes.add.mock.calls.map((call) => call[0] as (dt: number) => void);
  function showAct(index: number): void {
    active = index;
    for (const frame of frames) frame(0.016);
  }
  return { fakes, veilEl, onProgress, showAct };
}

describe('createScrubController: handing the scene over between acts', () => {
  it('clears the veil and restores the line colour when an earlier act takes over again', () => {
    const { fakes, veilEl, showAct } = setup();

    showAct(0);
    showAct(1);
    expect(veilEl.style.opacity).toBe('1');
    expect(fakes.setLineColor).toHaveBeenLastCalledWith(0x222222);

    showAct(0);
    expect(veilEl.style.opacity).toBe('0');
    expect(fakes.setLineColor).toHaveBeenLastCalledWith(0x111111);
  });

  it('re-applies pose and progress on return even when the act sits at the same scroll position', () => {
    const { fakes, onProgress, showAct } = setup();

    showAct(0);
    showAct(1);
    fakes.setPose.mockClear();
    onProgress.mockClear();
    showAct(0);

    expect(fakes.setPose).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledTimes(1);
  });
});
