import { describe, expect, it } from 'vitest';
import type { TextElement, Track } from '@cg/shared-schema';
import { applyAnimationAtFrame } from '../src/animation-applier.js';
import { applyFieldValues } from '../src/bindings.js';
import { buildScene } from '../src/scene-builder.js';
import { lowerThirdScene } from './fixtures.js';

function setup(patch: Partial<TextElement>) {
  const scene = structuredClone(lowerThirdScene);
  const source = scene.layers[0]?.children.find((e) => e.id === 'name');
  if (source?.type !== 'text') throw new Error('Missing name in lower-third fixture');
  Object.assign(source, patch);
  const { elementMap, textOriginals, container } = buildScene(scene);
  const elementId = source.id;
  const node = elementMap.get(elementId)!;
  function update(anchor: string, value: number, property: 'x' | 'scale' | 'rotation') {
    scene.bindings.push({ fieldId: 'v', target: { kind: 'transform', elementId, property } });
    applyFieldValues(scene, { anchor, v: value }, elementMap, textOriginals, container);
    scene.bindings.pop();
  }
  return { source, node, update };
}

function linear(from: number, to: number): Track {
  return {
    keyframes: [
      { frame: 0, value: from, easing: 'linear' },
      { frame: 10, value: to, easing: 'linear' },
    ],
  };
}

describe('D-227 · Auto text anchoring at build, field update and animation', () => {
  it('can pin RTL text to the left without changing its paragraph direction', () => {
    const { node } = setup({ direction: 'rtl', autoSizeAnchor: 'left' });
    expect(node.style.direction).toBe('rtl');
    expect(node.style.left).toBe('120px');
    expect(node.style.right).toBe('');
    expect(node.style.transform).toBe('');
  });

  it('keeps X at the right edge through a field and both position tracks', () => {
    const { node, source, update } = setup({ direction: 'auto', autoSizeAnchor: 'right' });
    expect(node.style.right).toBe('1800px');
    update('با عرض سلام', 900, 'x');
    expect(node.textContent).toBe('با عرض سلام');
    expect(node.style.right).toBe('1020px');
    expect(node.style.left).toBe('auto');
    const animation = {
      tracks: { 'position.x': linear(800, 1400), 'position.y': linear(300, 500) },
    };
    applyAnimationAtFrame({ id: source.id, node, source, animation }, 5);
    expect(node.style.left).toBe('auto');
    expect(node.style.right).toBe('820px');
    expect(node.style.top).toBe('400px');
  });

  it('reapplies the centre pin exactly once when replacing the host transform', () => {
    const { node, source, update } = setup({ direction: 'rtl', autoSizeAnchor: 'center' });
    expect(node.style.left).toBe('120px');
    expect(node.style.transform).toBe('translateX(-50%)');
    update('سلام', 2, 'scale');
    expect(node.style.transform).toBe('translateX(-50%) scale(2)');
    update('با عرض سلام و خسته نباشید', 25, 'rotation');
    expect(node.style.transform).toBe('translateX(-50%) rotate(25deg)');
    const animation = { tracks: { rotation: linear(0, 60), 'position.x': linear(400, 800) } };
    applyAnimationAtFrame({ id: source.id, node, source, animation }, 5);
    expect(node.style.left).toBe('600px');
    expect(node.style.transform).toBe('translateX(-50%) rotate(30deg)');
    expect(node.style.width).toBe('max-content');
  });

  it('ignores a retained centre preference while Fixed', () => {
    const { node } = setup({ fitMode: 'fixed', autoSizeAnchor: 'center' });
    expect(node.style.width).toBe('760px');
    expect(node.style.left).toBe('120px');
    expect(node.style.transform).toBe('');
  });
});
