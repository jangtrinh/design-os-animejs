// The page without its 3D scene (no WebGL, or the model failed to load): the
// copy and the links must still follow the scroll. Fake DOM, 'animejs' mocked
// as in the scrub-controller tests.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

import { wireActsWithoutScene } from '../src/motion/act-wiring';
import { ACTS } from '../src/motion/section-router';

const body = { dataset: {} as Record<string, string> };

beforeEach(() => {
  states.length = 0;
  body.dataset = {};
  vi.stubGlobal('window', { addEventListener: vi.fn() });
  vi.stubGlobal('document', { body, addEventListener: vi.fn(), getElementById: (id: string) => ({ id }) });
});
afterEach(() => vi.unstubAllGlobals());

describe('wireActsWithoutScene', () => {
  it('shows the hero at once and every other act as the reader scrolls', () => {
    const frames: ((dt: number) => void)[] = [];
    const ticker = { update: vi.fn() };
    wireActsWithoutScene({ loop: { add: (cb) => void frames.push((dt) => cb(dt, 0)), start: vi.fn(), stop: vi.fn() }, ticker });
    expect(body.dataset.act).toBe('hero');

    ACTS.forEach((act, index) => {
      states.forEach((state, i) => (state.p = i < index ? 1 : i === index ? 0.01 : 0));
      for (let i = 0; i < 2; i++) for (const frame of frames) frame(0.016);
      expect(body.dataset.act).toBe(act.id);
    });
    expect(ticker.update.mock.lastCall?.[0]).toBeGreaterThan(0.8);
  });
});
