// focus-follow.ts with stand-in window/document listeners (plain "node" env).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followFocus } from '../src/ui/focus-follow';

type Listener = (event?: { target: unknown }) => void;
let listeners: Record<string, Listener>;
let doc: { activeElement: unknown; addEventListener: (type: string, fn: Listener) => void };

beforeEach(() => {
  vi.useFakeTimers();
  listeners = {};
  const addEventListener = (type: string, fn: Listener) => void (listeners[type] = fn);
  doc = { activeElement: null, addEventListener };
  vi.stubGlobal('window', { addEventListener, setTimeout });
  vi.stubGlobal('document', doc);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** A link inside act `index`, or outside every act when `index` is null. */
function link(index: number | null) {
  const section = { dataset: { actIndex: String(index) }, scrollIntoView: vi.fn() };
  return { section, closest: () => (index === null ? null : section) };
}

describe('followFocus', () => {
  it('brings the act on screen when Tab reaches a link in a hidden act', () => {
    followFocus((index) => index === 0);
    const outroLink = link(5);
    listeners.focusin({ target: outroLink });
    expect(outroLink.section.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('leaves the page alone for the act on screen and for links outside the acts', () => {
    followFocus((index) => index === 5);
    const shown = link(5);
    listeners.focusin({ target: shown });
    expect(shown.section.scrollIntoView).not.toHaveBeenCalled();
    expect(() => listeners.focusin({ target: link(null) })).not.toThrow();
  });

  it('does not jump back when the browser restores focus on returning to the tab', () => {
    followFocus((index) => index === 3); // the reader scrolled on to act 3
    const heroLink = link(0);
    doc.activeElement = heroLink;
    listeners.blur();
    listeners.focusin({ target: heroLink });
    expect(heroLink.section.scrollIntoView).not.toHaveBeenCalled();

    listeners.focusin({ target: heroLink }); // a real Tab afterwards still counts
    expect(heroLink.section.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('follows the next Tab when returning to the tab did not focus the link again', () => {
    followFocus((index) => index === 3);
    const heroLink = link(0);
    doc.activeElement = heroLink;
    listeners.blur();
    listeners.focus?.(); // the reader came back by clicking on plain text
    vi.runAllTimers();

    listeners.focusin({ target: heroLink });
    expect(heroLink.section.scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
