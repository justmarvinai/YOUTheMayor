// The interface's own icons (milestone M6): one for every tab, tool, panel and message of the HUD. New art in the
// style of the reference's icons (section 11 of the art bible): 8×8 string bitmaps with two or three tones and a
// shape that reads when squinting, stamped on a 10×10 Pix and outlined. They live beside the reference's icons as
// `icon.<name>`.
import { PAL } from '../palette';
import { Pix } from '../pix';
import { ICON_PAL } from './icons';

export const GLYPH_MAPS = {
  // the build bar's tabs: a traffic cone for the roads
  road: [
    '   Zz   ',
    '   Zz   ',
    '  WWVV  ',
    '  ZZzz  ',
    ' ZZZzzz ',
    ' WWWVVV ',
    'nnnnnnnn',
    '        '],
  home: [
    '   RK   ',
    '  RRKK  ',
    ' RRRKKK ',
    'RRRRKKKK',
    ' pppppp ',
    ' PQPPTp ',
    ' PPPPTp ',
    ' PPPPTp '],
  shop: [
    'RRWWRRWW',
    'RRWWRRWW',
    'R W R W ',
    ' t    t ',
    ' tCKFCt ',
    'TTTTTTTT',
    ' tttttt ',
    ' t    t '],
  civic: [
    '   BB   ',
    ' BBBBbb ',
    'BBBBBbbb',
    'IIIIIIII',
    'LnLnnLnL',
    'LnLnnLnL',
    'LnLnnLnL',
    'LLLLLLLL'],
  decor: [
    '  FFEE  ',
    ' FFFEEE ',
    'FFFEEEEf',
    'FFEEEEff',
    'EEEEEfff',
    ' Efffff ',
    '   Tt   ',
    '   Tt   '],
  // tools
  dozer: [
    '   CCc  ',
    '   Qqc  ',
    'M CCCCc ',
    'MCCCCCCc',
    'MCCCCCCc',
    'Mnnnnnnn',
    ' nNnNnN ',
    '        '],
  move: [
    '   W    ',
    '  WWW   ',
    ' W W W  ',
    'WWWWWWW ',
    ' W W W  ',
    '  WWW   ',
    '   W    ',
    '        '],
  land: [
    ' tRR    ',
    ' tRRRR  ',
    ' tRRRRRK',
    ' tRRRK  ',
    ' tKK    ',
    ' t      ',
    'JJtJJJ  ',
    'jjjjjjj '],
  undo: [
    '  W     ',
    ' WW     ',
    'WWWWWW  ',
    ' WW   W ',
    '  W    W',
    '       W',
    '      W ',
    '  WWWW  '],
  brush: [
    '      tT',
    '     tT ',
    '    tT  ',
    '   MM   ',
    '  MM    ',
    ' RK     ',
    'RK      ',
    'R       '],
  // what the status line says
  info: [
    '  uuuu  ',
    ' uUWWUu ',
    'uUUUUUUu',
    'uUUWWUUu',
    'uUUWWUUu',
    'uUUWWUUu',
    ' uUUUUu ',
    '  uuuu  '],
  check: [
    '       X',
    '      XX',
    '     XXx',
    'X   XXx ',
    'XX XXx  ',
    'xXXXx   ',
    ' xXx    ',
    '  x     '],
  alert: [
    '  rrrr  ',
    ' rRWWRr ',
    'rRRWWRRr',
    'rRRWWRRr',
    'rRRWWRRr',
    'rRRRRRRr',
    ' rRWWRr ',
    '  rrrr  '],
  // panels
  disk: [
    'uUUUUUU ',
    'uUMMmUUu',
    'uUMMmUUu',
    'uUUUUUUu',
    'uWWWWWWu',
    'uWVVVVWu',
    'uWWWWWWu',
    'uuuuuuuu'],
  gear: [
    '   MM   ',
    ' MMMMMM ',
    ' MMmmMM ',
    'MMm  mMM',
    'MMm  mMM',
    ' MMmmMM ',
    ' MMMMMM ',
    '   MM   '],
  // the City Ledger: an open book of figures
  ledger: [
    '        ',
    'WWW  WWW',
    'WVVWWVVW',
    'WWWWWWWW',
    'WVVWWVVW',
    'WWWWWWWW',
    'xXXWWXXx',
    ' xxxxxx '],
  // the Industry tab: a works under a sawtooth roof, with its chimney
  industry: [
    '      1 ',
    '      23',
    '  M  M23',
    ' Mm Mm23',
    'MmmMmm23',
    '22222223',
    '2Q22Q223',
    '33333333'],
  // materials (Food has the reference's wheat)
  wood: [
    '   OO   ',
    '  OhhO  ',
    '  OhhH  ',
    ' OOHHOO ',
    'OhhOOhhO',
    'OhhHOhhH',
    ' HH  HH ',
    '        '],
  stone: [
    '  iii   ',
    ' iilll  ',
    'iillllv ',
    'illllvv ',
    'lllvv il',
    ' vvv ilv',
    '     vv ',
    '        '],
  planks: [
    'TOOOOOO ',
    'thhhhhhH',
    ' TOOOOOO',
    ' thhhhhH',
    'TOOOOOO ',
    'thhhhhhH',
    '        ',
    '        '],
  bricks: [
    '  1111  ',
    '  2222  ',
    '  2223  ',
    '11113111',
    '22223222',
    '22233223',
    '        ',
    '        '],
  goods: [
    ' PPRPPP ',
    'PPPRPPPP',
    'pppRpppp',
    'RRRRRRRR',
    'pppRpppp',
    'pppRpppp',
    'pppRpppp',
    '        '],
  // milestone M6's needs: a drop of water, and a balloon for Leisure
  water: [
    '   55   ',
    '   w5   ',
    '  w556  ',
    '  4556  ',
    ' w45556 ',
    ' w55556 ',
    ' 555566 ',
    '  6666  '],
  leisure: [
    '  7888  ',
    ' 7W8889 ',
    ' 7W8889 ',
    ' 788889 ',
    '  8899  ',
    '   9    ',
    '   V    ',
    '    V   '],
  // Borough's needs: an open book in blue covers for Education, a green cross on a white sign for Health (never a red
  // cross, which is the Red Cross's own emblem), and the front of a teal bus for Transit
  education: [
    '        ',
    ' WWW VV ',
    'WWWWlVVV',
    'WllWlllV',
    'WWWWlVVV',
    'WllWlllV',
    'UUUUuuuu',
    ' UUU uu '],
  health: [
    ' WWWWWV ',
    'WWWFEWVV',
    'WWWFEWVV',
    'WFFFEEEV',
    'WEEEEEfV',
    'WWWEfWVV',
    'WVVEfVVV',
    ' VVVVVV '],
  transit: [
    ' XXXXXX ',
    'XQQQQQqx',
    'XQQQQqqx',
    'XXXXXXxx',
    'XCXXXCxx',
    'XXXXXXxx',
    ' nn  nn ',
    '        '],
  // milestone M6's overlays: two links of a chain, gold and green as the Synergy lines, and rising bars from grey
  // through teal to gold as the Productivity overlay's colours
  link: [
    ' yyY    ',
    'yeeeY   ',
    'yeeeYAA ',
    'yeeAYeex',
    'YeeAYeex',
    ' YYAeeex',
    '   Aeeex',
    '    xxx '],
  chart: [
    '      yD',
    '      YD',
    '   Xx YD',
    '   Xx YD',
    'lv Xx YD',
    'lv Xx YD',
    'lv Xx YD',
    'nnnnnnnn'],
};
export type GlyphName = keyof typeof GLYPH_MAPS;

export const GLYPH_PAL: Readonly<Record<string, string>> = {
  ...ICON_PAL,
  R: PAL.red[3], K: PAL.red[2], r: PAL.red[1],
  P: PAL.plaster[3], p: PAL.plaster[1],
  W: PAL.white[4], V: PAL.white[2],
  L: PAL.lime[4], I: PAL.lime[2],
  T: PAL.wood[4], t: PAL.wood[2],
  F: PAL.leaf[5], E: PAL.leaf[4], f: PAL.leaf[2],
  N: PAL.asphalt[4], n: PAL.asphalt[1],
  C: PAL.mustard[4], c: PAL.mustard[2],
  Q: PAL.glass[4], q: PAL.glass[2],
  U: PAL.blue[4], u: PAL.blue[2],
  X: PAL.teal[4], x: PAL.teal[2],
  J: PAL.grass[4], j: PAL.grass[2],
  Z: PAL.autumn[3], z: PAL.autumn[2],
  // milestone M6's materials: cut wood, stone, brick
  O: PAL.wood[5], h: PAL.wood[3],
  i: PAL.stone[5], l: PAL.stone[3], v: PAL.stone[1],
  1: PAL.brick[4], 2: PAL.brick[3], 3: PAL.brick[1],
  // milestone M6's needs: water, and the purple of a balloon
  4: PAL.water[5], 5: PAL.water[3], 6: PAL.water[2],
  7: PAL.purple[4], 8: PAL.purple[3], 9: PAL.purple[2],
};

export function glyph(name: GlyphName): Pix {
  const p = new Pix(10, 10).map(GLYPH_MAPS[name], GLYPH_PAL, 1, 1);
  p.outline(0.2);
  return p;
}

// ── the citizens' mood ────────────────────────────────────────────────────────────────
// A face on a disc in the mood's colour, lit from the top-left: green with a wide smile and smiling eyes, gold with a
// straight mouth, red with a frown. The HUD shows the city's, a home's card shows its own.
export const FACES = ['happy', 'content', 'unhappy'] as const;
export type Face = (typeof FACES)[number];

const FACE_MAPS: Readonly<Record<Face, readonly string[]>> = {
  happy: [
    '  llbb  ',
    ' lllbbb ',
    'llebbebb',
    'llbbbbbs',
    'lebbbbes',
    'bbeeeebs',
    ' bbbbss ',
    '  ssss  '],
  content: [
    '  llbb  ',
    ' lllbbb ',
    'llebbebb',
    'llebbebs',
    'lbbbbbbs',
    'bbeeeebs',
    ' bbbbss ',
    '  ssss  '],
  unhappy: [
    '  llbb  ',
    ' lllbbb ',
    'llebbebb',
    'llebbebs',
    'lbbbbbbs',
    'bbbeebss',
    ' bebbes ',
    '  ssss  '],
};

/** Each mood's light, body and shade. */
const FACE_RAMP: Readonly<Record<Face, readonly [string, string, string]>> = {
  happy: [PAL.leaf[5], PAL.leaf[4], PAL.leaf[3]],
  content: [PAL.gold[4], PAL.gold[3], PAL.gold[2]],
  unhappy: [PAL.red[4], PAL.red[3], PAL.red[2]],
};

export function face(name: Face): Pix {
  const [l, b, s] = FACE_RAMP[name];
  const p = new Pix(10, 10).map(FACE_MAPS[name], { l, b, s, e: ICON_PAL.e }, 1, 1);
  p.outline(0.2);
  return p;
}
