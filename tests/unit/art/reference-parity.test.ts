// The port must draw exactly what the owner's reference draws. This test runs the original JavaScript and the
// TypeScript port side by side and compares every sprite: pixels, sizes, anchors, shadows and night layers.
import { describe, expect, it } from 'vitest';
import { PAL } from '../../../src/art/palette';
import { Pix } from '../../../src/art/pix';
import { buildArt } from '../../../src/art/registry';
import type { Sprite } from '../../../src/art/sprite';
import { barSegment, button9, frame9 } from '../../../src/art/sprites/ui';
import { bytesOf, type FakeCanvas, loadReference, type RefPix, type RefSprite } from '../../helpers/reference';

const ref = loadReference();
const { SPR } = buildArt();
const R = ref.SPR;

function expectSamePixels(name: string, mine: Pix, theirs: RefPix): void {
  expect([mine.w, mine.h], `${name}: size`).toEqual([theirs.w, theirs.h]);
  // toEqual on big typed arrays prints unreadable diffs, so compare by first difference.
  const at = mine.d.findIndex((v, i) => v !== theirs.d[i]);
  expect(at, `${name}: first differing pixel at (${at % mine.w}, ${Math.floor(at / mine.w)})`).toBe(-1);
}

function expectSameAsCanvas(name: string, mine: Pix, theirs: FakeCanvas): void {
  expect([mine.w, mine.h], `${name}: size`).toEqual([theirs.width, theirs.height]);
  const a = bytesOf(mine.d);
  const at = a.findIndex((v, i) => v !== theirs.data[i]);
  expect(at, `${name}: first differing byte ${at}`).toBe(-1);
}

/** Compare one sprite record with the reference's: pixels and every field the renderer reads. */
function expectSameSprite(name: string, mine: Sprite, theirs: RefSprite): void {
  expectSamePixels(name, mine.p, theirs.p);
  expectSameAsCanvas(`${name} canvas`, mine.p, theirs.c);
  expect(mine.p.em, `${name}: light rectangles`).toEqual(theirs.p.em);
  for (const key of ['fw', 'fh', 'ax', 'ay', 'sh', 'shx', 'shy', 'smoke', 'hub', 'flag'] as const)
    expect(mine[key], `${name}: ${key}`).toEqual(theirs[key]);

  if (theirs.shc) expectSameAsCanvas(`${name} shadow`, mine.shp as Pix, theirs.shc);
  else expect(mine.shp ?? null, `${name}: shadow`).toBeNull();

  if (theirs.em) expectSameAsCanvas(`${name} own light`, mine.emp as Pix, theirs.em);
  else expect(mine.emp, `${name}: own light`).toBeUndefined();

  expect(mine.emv?.length, `${name}: night variants`).toBe(theirs.emv?.length);
  theirs.emv?.forEach((e, i) => {
    const m = (mine.emv as NonNullable<Sprite['emv']>)[i as 0 | 1];
    expectSameAsCanvas(`${name} night ${i}`, m.p, e.c);
    expect(m.pts, `${name}: night ${i} glow points`).toEqual(e.pts);
  });
}

function expectSameList(name: string, mine: readonly Sprite[], theirs: readonly RefSprite[]): void {
  expect(mine.length, `${name}: count`).toBe(theirs.length);
  mine.forEach((s, i) => {
    expectSameSprite(`${name}[${i}]`, s, theirs[i] as RefSprite);
  });
}

describe('the TypeScript art is pixel-identical to docs/art/art-reference.js', () => {
  it('has the same palette', () => {
    expect(JSON.parse(JSON.stringify(PAL))).toEqual(ref.PAL);
  });

  it('nature', () => {
    expectSameList('trees', SPR.trees, R.trees);
    expectSameList('bush', SPR.bush, R.bush);
    expectSameSprite('rock', SPR.rock, R.rock);
  });

  it('roads and the lamp post', () => {
    expectSameList('road', SPR.road, R.road);
    expectSameSprite('lamp', SPR.lamp, R.lamp);
  });

  it('people and cars', () => {
    expect(SPR.people.length).toBe(R.people.length);
    SPR.people.forEach((frames, i) => {
      expectSameList(`people[${i}]`, frames, R.people[i]);
    });
    expect(SPR.cars.length).toBe(R.cars.length);
    SPR.cars.forEach((car, i) => {
      for (const dir of ['r', 'l', 'd', 'u'] as const) expectSameSprite(`cars[${i}].${dir}`, car[dir], R.cars[i][dir]);
    });
  });

  it('homes, all four tiers and every variant', () => {
    for (const level of [1, 2, 3, 4] as const) expectSameList(`house[${level}]`, SPR.house[level], R.house[level]);
  });

  it('farm fields: three crops, four stages', () => {
    expect(SPR.farm.length).toBe(R.farm.length);
    SPR.farm.forEach((stages, c) => {
      expectSameList(`farm[${c}]`, stages, R.farm[c]);
    });
  });

  it('workshop, market, fountain, turbine, bank, town hall', () => {
    expectSameSprite('workshop', SPR.workshop, R.workshop);
    expectSameSprite('workshopBroken', SPR.workshopBroken, R.workshopBroken);
    expectSameSprite('market', SPR.market, R.market);
    expectSameList('fountain', SPR.fountain, R.fountain);
    expectSameSprite('turbine', SPR.turbine, R.turbine);
    expectSameList('rotor', SPR.rotor, R.rotor);
    expectSameSprite('bank', SPR.bank, R.bank);
    expectSameSprite('hall', SPR.hall, R.hall);
    expectSameList('flag', SPR.flag, R.flag);
  });

  it('bubbles and icons', () => {
    expect(Object.keys(SPR.bubble)).toEqual(Object.keys(R.bubble));
    for (const [k, s] of Object.entries(SPR.bubble)) expectSameSprite(`bubble.${k}`, s, R.bubble[k]);
    expect(Object.keys(SPR.icon)).toEqual(Object.keys(R.icon));
    for (const [k, s] of Object.entries(SPR.icon)) expectSameSprite(`icon.${k}`, s, R.icon[k]);
  });

  it('water sparkle, cloud shadows and gulls (canvases in the reference)', () => {
    for (const key of ['wave', 'cloud', 'bird'] as const) {
      expect(SPR[key].length, key).toBe(R[key].length);
      SPR[key].forEach((s, i) => {
        expectSameAsCanvas(`${key}[${i}]`, s.p, R[key][i]);
      });
    }
  });

  it('glows, including the stepped alpha', () => {
    expect(Object.keys(SPR.glow)).toEqual(Object.keys(R.glow));
    for (const [k, g] of Object.entries(SPR.glow)) {
      const theirs = R.glow[k] as FakeCanvas;
      expect([g.w, g.h], `glow.${k}: size`).toEqual([theirs.width, theirs.height]);
      expect(Array.from(g.data), `glow.${k}`).toEqual(Array.from(theirs.data));
    }
  });

  it('build-bar minis', () => {
    expect(Object.keys(SPR.mini)).toEqual(Object.keys(R.mini));
    for (const [k, s] of Object.entries(SPR.mini)) expectSamePixels(`mini.${k}`, s.p, R.mini[k]);
  });

  it('UI frames, buttons and bar segments, called with the same colours', () => {
    const cols = ['#14111f', '#6f6a9c', '#4d4a78', '#3a3760', '#1b192b', '#27243a'];
    expectSamePixels('frame9', frame9(cols), ref.frame9(cols));
    for (const ramp of [PAL.slate, PAL.gold, PAL.teal, PAL.red]) {
      expectSamePixels('button9 up', button9(ramp, false), ref.button9(ramp, false));
      expectSamePixels('button9 down', button9(ramp, true), ref.button9(ramp, true));
      expectSamePixels('barSegment', barSegment(ramp), ref.barSegment(ramp));
    }
  });

  it('the Pix toolkit itself behaves the same on a mixed drawing', () => {
    // Both classes have the same methods; the reference one is untyped, so the drawing is written once against Pix.
    const draw = (p: Pix): void => {
      p.rect(3, 4, 20, 12, '#a34b43');
      p.ell(20.5, 15.5, 9.3, 6.1, '#3fa886');
      p.line(1, 28, 38, 2, '#f9c846');
      p.line(38, 28, 30, 1, '#2e3f85');
      p.hl(-3, 10, 12, '#ffffff');
      p.vl(35, -2, 40, '#1c1830');
      p.map(['ab ', ' ba', 'aa?'], { a: '#ff0000', b: '#00ff00' }, 5, 20);
      p.clr(10, 6, 4, 3);
      p.px(39.9, 29.2, '#123456');
      p.outline();
    };
    const mine = new Pix(40, 30);
    const theirs = new ref.Pix(40, 30);
    draw(mine);
    draw(theirs);
    expectSamePixels('toolkit', mine, theirs);
    expectSamePixels('flipX', mine.flipX(), theirs.flipX());
    const a = new Pix(10, 10).blit(mine, -5, -5).outline(0.5, '#141c2e');
    const b = new ref.Pix(10, 10).blit(theirs, -5, -5).outline(0.5, '#141c2e');
    expectSamePixels('blit and tinted outline', a, b);
  });
});
