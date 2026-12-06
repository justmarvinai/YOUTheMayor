// The palette, ported unchanged from the art reference (docs/art/art-reference.js, part 1).
// Colour ramps run dark → light and hue-shift as they go (cool shadows, warm highlights).
// New ramps follow the ramp rule in section 4 of the art bible and need the owner's agreement.

/** A colour ramp, dark to light. */
export type Ramp = readonly string[];

// biome-ignore format: the palette is a table and reads best one ramp per line
export const PAL = {
  ink: '#1c1830', inkSoft: '#3a3558',
  grass:   ['#1d4a47', '#2a684d', '#3d874f', '#58a34f', '#7dbb54', '#a9d665'],
  water:   ['#263379', '#2b52a4', '#3075c6', '#44a0dc', '#7ccdec', '#cdf4f6'],
  sand:    ['#b08655', '#cfa76b', '#e6c88a', '#f3dfa8', '#fbf0c9'],
  stone:   ['#33364d', '#4b5069', '#6a7189', '#8f97ab', '#b8c0cf', '#dde3ea', '#f4f7f9'],
  lime:    ['#75656b', '#a39184', '#cdbda3', '#e6d9bd', '#f6eed8', '#fffaf0'],
  wood:    ['#3f2832', '#5c3a36', '#7d5239', '#a4713f', '#c9954f', '#e3bb72'],
  soil:    ['#42262f', '#5e3835', '#7c4e3b', '#9a6847', '#b78757'],
  plaster: ['#9a7d74', '#c3a48f', '#e3cbae', '#f3e5c9', '#fdf6e3'],
  white:   ['#8d92a8', '#b4b9ca', '#d7dbe6', '#eef0f5', '#ffffff'],
  brick:   ['#5a2836', '#7f363c', '#a34b43', '#c2674d', '#da8b64'],
  red:     ['#5e1f3a', '#8c2a3e', '#bf3f40', '#e0623f', '#f28f5a', '#f9bd84'],
  blue:    ['#222a5c', '#2e3f85', '#3c5fb0', '#5285d1', '#7bb0e6', '#b3d8f4'],
  teal:    ['#143f52', '#1b5f65', '#268275', '#3fa886', '#74cc9c', '#b3e8b8'],
  purple:  ['#33214f', '#4f2f78', '#7043a3', '#9562c6', '#bb8fe0', '#dfc2f2'],
  mustard: ['#6b3f1f', '#99591f', '#c98026', '#e8a935', '#f6cf5a', '#fcec9a'],
  pink:    ['#6e2a4e', '#a13a62', '#d2567c', '#ee82a0', '#f8b3c2', '#fddbe0'],
  slate:   ['#232846', '#333c63', '#465583', '#5f73a3', '#829ac2', '#adc3de'],
  glass:   ['#1b2f5e', '#27508f', '#3b7fbd', '#68b3de', '#a6e0f1', '#e4fafc'],
  gold:    ['#7a441c', '#b56a1c', '#e39a26', '#f9c846', '#ffe680', '#fff8c9'],
  metal:   ['#2f3550', '#48516f', '#677391', '#8b99b3', '#b4c1d4', '#dbe4ee'],
  leaf:    ['#163a40', '#1e5745', '#2c7748', '#47974a', '#70b54e', '#a3d35d'],
  pine:    ['#122f3d', '#174845', '#20634a', '#31814f', '#4f9f58', '#7dbf66'],
  autumn:  ['#6b2a2a', '#9c4326', '#cf6b25', '#eb9a2f', '#f7c653', '#fde68f'],
  asphalt: ['#2b2c3f', '#373a50', '#44485f', '#535871', '#676d87'],
  warm:    ['#b5651d', '#e08a2e', '#f9b84a', '#ffd66e', '#fff1b0', '#fffbe0'],
} as const;

/** Shorthands used all over the sprite code. */
export const ST: Ramp = PAL.stone;
export const WD: Ramp = PAL.wood;
export const GL: Ramp = PAL.glass;

// Extra ramps from the reference's variant tables: apartment walls and the second leaf green.
export const SALMON: Ramp = ['#70323f', '#a85355', '#d27e6d', '#ebab90', '#f8d2b8'];
export const MINT: Ramp = ['#2a5559', '#4a8778', '#80ba9c', '#b3d9b8', '#def1d5'];
export const CONCRETE: Ramp = ['#4b4a63', '#77768f', '#a7a8b9', '#cfd0da', '#eeeef2'];
export const LEAF2: Ramp = ['#143a45', '#1a5a4e', '#268052', '#3fa056', '#6cc05c', '#a6dc6c'];
