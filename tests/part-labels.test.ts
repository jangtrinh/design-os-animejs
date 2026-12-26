// part-labels.ts against a hand-made DOM (the suite runs in plain "node"):
// real three.js camera and node, fake label and path elements.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createPartLabels } from '../src/ui/part-labels';

const canvas = { clientWidth: 1000, clientHeight: 800 } as HTMLCanvasElement;
let rect = { left: 60, right: 120, top: 700, height: 20 };
let path: { d: string };

function classList() {
  return { add: vi.fn(), remove: vi.fn(), toggle: vi.fn() };
}

beforeEach(() => {
  rect = { left: 60, right: 120, top: 700, height: 20 };
  path = { d: '' };
  vi.stubGlobal('document', {
    getElementById: () => ({ appendChild: vi.fn() }),
    querySelectorAll: () => [
      {
        dataset: { node: 'part', col: 'left', reveal: '0.2' },
        classList: classList(),
        getBoundingClientRect: () => rect,
      },
    ],
    createElementNS: () => ({
      classList: classList(),
      setAttribute: (_name: string, value: string) => (path.d = value),
    }),
  });
});
afterEach(() => vi.unstubAllGlobals());

function setup() {
  const node = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  const camera = new THREE.PerspectiveCamera(35, canvas.clientWidth / canvas.clientHeight, 0.05, 100);
  const labels = createPartLabels({ camera, canvas, nodes: new Map([['part', node]]), reducedMotion: false });
  return { camera, labels };
}

/** Numbers of "M x0 y0 L x1 y1 L x2 y2". */
function coordinates(): number[] {
  return (path.d.match(/-?[\d.]+/g) ?? []).map(Number);
}

describe('createPartLabels', () => {
  it('ends the line on the part in the same frame the camera moved, before any render', () => {
    const { camera, labels } = setup();
    camera.position.set(3, 2, 4); // off-axis, so lookAt() has to turn the camera
    camera.lookAt(0, 0, 0);

    labels.update(1);

    expect(coordinates().slice(4)).toEqual([500, 400]); // the part sits at the look-at point
  });

  it('starts the line at the new label position after refresh()', () => {
    const { camera, labels } = setup();
    camera.position.set(0, 0, 5);
    labels.update(1);
    expect(coordinates().slice(0, 2)).toEqual([128, 710]);

    rect = { ...rect, top: 560 };
    labels.refresh();
    labels.update(1);

    expect(coordinates().slice(0, 2)).toEqual([128, 570]);
  });
});
