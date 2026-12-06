import { describe, expect, it } from 'vitest';
import { nightAmount, skyTint } from '../../../src/render/sky';

const hex = (c: [number, number, number]): string =>
  `#${c
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

describe('sky', () => {
  it('passes through the keyframes of the art bible', () => {
    expect(hex(skyTint(0))).toBe('#ffd9c2');
    expect(hex(skyTint(0.06))).toBe('#ffffff');
    expect(hex(skyTint(0.3))).toBe('#ffffff');
    expect(hex(skyTint(0.66))).toBe('#ffc79e');
    expect(hex(skyTint(0.72))).toBe('#b58ad0');
    expect(hex(skyTint(0.85))).toBe('#5a66b8');
    expect(hex(skyTint(0.97))).toBe('#a989c9');
    expect(hex(skyTint(1))).toBe('#ffd9c2');
  });

  it('blends between keyframes', () => {
    // Halfway from #ffffff to #ffc79e.
    expect(hex(skyTint(0.62))).toBe('#ffe3cf');
  });

  it('has no night by day, full night from 0.78 to 0.93, and fades at both ends', () => {
    expect(nightAmount(0.3)).toBe(0);
    expect(nightAmount(0.66)).toBe(0);
    expect(nightAmount(0.72)).toBeCloseTo(0.5);
    expect(nightAmount(0.8)).toBe(1);
    expect(nightAmount(0.93)).toBeCloseTo(1);
    expect(nightAmount(0.965)).toBeCloseTo(0.5);
    expect(nightAmount(1)).toBe(0);
  });
});
