// Raw, unsmoothed scroll progress of one act section. anime.js's
// ScrollObserver drives a plain `{ p }` object (sync:true), applied on each
// native scroll event, independent of the render loop's engine.update() calls.
import { createTimeline, onScroll } from 'animejs';

export interface SectionProgress {
  /** 0 until the section's top reaches the viewport top, 1 once its bottom reaches the viewport bottom. */
  value(): number;
  refresh(): void;
  destroy(): void;
}

export function trackSectionProgress(sectionEl: HTMLElement): SectionProgress {
  const state = { p: 0 };
  const observer = onScroll({
    target: sectionEl,
    axis: 'y',
    sync: true,
    enter: 'top top',
    leave: 'bottom bottom',
  });
  const timeline = createTimeline({ defaults: { ease: 'linear' }, autoplay: observer }).add(
    state,
    { p: [0, 1], duration: 1000, ease: 'linear' },
    0,
  );

  return {
    value: () => state.p,
    refresh(): void {
      observer.refresh();
    },
    destroy(): void {
      timeline.revert();
      observer.revert();
    },
  };
}
