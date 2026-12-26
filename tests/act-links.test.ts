// Where an in-page link lands. A section's own top is still progress 0, which
// the router counts as the PREVIOUS act, so main.css gives each act a landing
// offset (negative scroll-margin-top). These tests tie that CSS to the router
// and to the choreography it has to clear.
import { describe, expect, it } from 'vitest';
import { ACTS, activeIndex } from '../src/motion/section-router';
import { poseAtAct } from '../src/motion/act-tracks';
import css from '../src/styles/main.css?raw';
import html from '../index.html?raw';

/** How far past its own top (in vh) the browser stops when jumping to `domId`. */
function landingVh(domId: string): number {
  const rule = new RegExp(`#${domId} \\{[^}]*scroll-margin-top: -([\\d.]+)vh`).exec(css);
  return rule ? Number(rule[1]) : 0;
}

/** Acts whose background has settled on paper; the other link targets stay dark. */
const ON_PAPER = new Set(['blueprint']);

const linkTargets = [...new Set([...html.matchAll(/href="#([\w-]+)"/g)].map((m) => m[1]))];

describe('in-page links', () => {
  it('only point at sections that exist', () => {
    expect(linkTargets.length).toBeGreaterThan(0);
    for (const id of linkTargets) expect(html).toContain(`<section id="${id}"`);
  });

  it.each(linkTargets)('#%s opens its own act, clear of the veil and the background change', (id) => {
    const index = ACTS.findIndex((act) => act.domId === id);
    const p = landingVh(id) / ACTS[index].rangeVh;
    const local = ACTS.map((_act, i) => (i < index ? 1 : i === index ? p : 0));

    expect(p).toBeLessThan(1); // further than its range is already the next act
    expect(activeIndex(local)).toBe(index);
    const pose = poseAtAct(index, p);
    expect(pose.veil).toBe(0);
    expect(pose.bgMix).toBe(ON_PAPER.has(ACTS[index].id) ? 1 : 0);
  });
});
