// Small icons (used in the world and in the HUD) and the action bubbles above buildings.
// Drawing code ported unchanged from the art reference (docs/art/art-reference.js). Only imports, exports and
// types were added. tests/unit/art/reference-parity.test.ts proves the pixels are identical.
import { PAL } from '../palette';
import { Pix } from '../pix';
import { type Sprite, spr } from '../sprite';

// ── small icons (used in the world and in the HUD) ────────────────────────────────────
export const ICON_MAPS = {
  coin: [
    '  oooo  ',
    ' oyyYYo ',
    'oyYYYYDo',
    'oyYdDYDo',
    'oYYdDYDo',
    'oYYYYDDo',
    ' oYDDDo ',
    '  oooo  '],
  pop: [
    '  HHHH  ',
    ' HHHHHH ',
    ' HSSSSH ',
    ' SeSSeS ',
    '  SSSS  ',
    ' BBBBBB ',
    'BBBBBBBB',
    'BbBBBBbB'],
  wheat: [
    '   Yy   ',
    '  yYYy  ',
    '  YyyY  ',
    '  yYYy  ',
    '  YyyY  ',
    '   Gg   ',
    '   G    ',
    '   G    '],
  wrench: [
    '     MM ',
    '    M  m',
    '    Mm m',
    '   MMMm ',
    '  MMm   ',
    ' MMm    ',
    'MMm     ',
    'Mm      '],
  wind: [
    '   ww   ',
    '     w  ',
    'wwwwww  ',
    '        ',
    'wwwwwww ',
    '       w',
    '     ww ',
    '        '],
  vault: [
    '  dddd  ',
    '   dd   ',
    '  GGGG  ',
    ' GYyYYG ',
    'GYYdDYYG',
    'GYYdDYYG',
    'GYYYYYYG',
    ' GGGGGG '],
  up: [
    '   aa   ',
    '  aAAa  ',
    ' aAAAAa ',
    'aaaAAaaa',
    '  aAAa  ',
    '  aAAa  ',
    '  aAAa  ',
    '  aaaa  '],
  lock: [
    '  mmmm  ',
    ' m    m ',
    ' m    m ',
    'oooooooo',
    'oYYYYYYo',
    'oYYddYYo',
    'oYYYYYYo',
    'oooooooo'],
  bolt: [
    '    yy  ',
    '   yY   ',
    '  yYY   ',
    ' yYYYYy ',
    '   YYy  ',
    '   Yy   ',
    '  Yy    ',
    '  y     '],
  star: [
    '   yy   ',
    '   YY   ',
    'yYYYYYYy',
    ' YYYYYY ',
    '  YYYY  ',
    ' YYDDYY ',
    ' YD  DY ',
    '        '],
  x: [
    'rr    rr',
    'rRr  rRr',
    ' rRrrRr ',
    '  rRRr  ',
    '  rRRr  ',
    ' rRrrRr ',
    'rRr  rRr',
    'rr    rr'],
  heart: [
    ' rr  rr ',
    'rRRrrRRr',
    'rRRRRRRr',
    'rRRRRRRr',
    ' rRRRRr ',
    '  rRRr  ',
    '   rr   ',
    '        '],
};
export type IconName = keyof typeof ICON_MAPS;

export const ICON_PAL: Readonly<Record<string, string>> = {
  o: PAL.gold[0], Y: PAL.gold[3], y: PAL.gold[5], D: PAL.gold[2], d: PAL.gold[1], G: PAL.gold[1], g: PAL.grass[3],
  H: PAL.wood[1], S: '#f3c9a5', e: '#2a2238', B: PAL.blue[3], b: PAL.blue[2],
  M: PAL.metal[4], m: PAL.metal[2], w: PAL.water[4], a: PAL.teal[1], A: PAL.teal[4], r: PAL.red[1], R: PAL.red[3],
};
export function icon(name: IconName, outline?: boolean): Pix {
  const p = new Pix(10, 10).map(ICON_MAPS[name], ICON_PAL, 1, 1);
  if (outline) p.outline(0.2);
  return p;
}

// Action bubble shown above a building that wants a click.
export function bubble(iconName: IconName, bg: string, rim: string): Sprite {
  const p = new Pix(16, 18);
  p.rect(2, 1, 12, 12, bg); p.rect(1, 2, 14, 10, bg);
  p.hl(2, 1, 12, '#ffffff'); p.vl(1, 2, 10, '#ffffff');
  p.hl(2, 12, 12, rim); p.vl(14, 2, 10, rim);
  p.rect(7, 13, 3, 1, bg); p.px(8, 14, bg); p.px(9, 13, rim);
  p.blit(new Pix(8, 8).map(ICON_MAPS[iconName], ICON_PAL), 4, 3);
  p.outline(0.15);
  return spr(p, { ax: 8, ay: 17 });
}
