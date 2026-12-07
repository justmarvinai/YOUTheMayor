// The sprite registry: every finished sprite, built once at boot and addressed two ways.
//   SPR       the structured set from the art reference (SPR.house[level][variant], SPR.trees[i], SPR.road[mask]),
//             followed by the game's own new art (SPR.path[mask])
//   sprites   the same records by stable string id ('home.cottage.v2'), which is what content data refers to
// The order and arguments of the build are ported unchanged from buildArt() in docs/art/art-reference.js, part 4.
import { lit } from './night';
import { LEAF2, MINT, PAL, type Ramp } from './palette';
import type { Pix } from './pix';
import { ellShadow, type Sprite, spr } from './sprite';
import { BLIMP_FRAMES, blimp } from './sprites/blimp';
import { boatSprites } from './sprites/boats';
import { chainMinis, lumberCamp, SAW_FRAMES, sawBlade, sawmill } from './sprites/chain';
import { flagFrame, fountain, townHall } from './sprites/civic';
import { decorMinis, decorSprites } from './sprites/decor';
import { fleetSprites } from './sprites/fleet';
import { folkSprites } from './sprites/folk';
import { type Glow, glowSprite, waveFrames } from './sprites/fx';
import { FACES, type Face, face, GLYPH_MAPS, type GlyphName, glyph } from './sprites/glyphs';
import { apartment, cottage, HOUSE_VARIANTS, tower, townhouse } from './sprites/homes';
import { bubble, ICON_MAPS, type IconName, icon } from './sprites/icons';
import { CROPS, farm, workshop } from './sprites/industry';
import { MINI_KINDS, type MiniKind, mini } from './sprites/minis';
import { bush, rock, treePine, treeRound } from './sprites/nature';
import { dirtTrack, gravelPath, wayMini } from './sprites/paths';
import { citizen } from './sprites/people';
import { plantsMinis, plantsSprites } from './sprites/plants';
import { rotor, turbineBase } from './sprites/power';
import { lampPost, roadTile } from './sprites/roads';
import { servicesMinis, servicesSprites } from './sprites/services';
import { bank, market } from './sprites/shops';
import { birdFrames, cloudShadow } from './sprites/sky';
import { tierMinis } from './sprites/tiers';
import { barSegment, button9, frame9 } from './sprites/ui';
import {
  badge9,
  buttonTall,
  medal,
  pill9,
  plinth,
  ribbon9,
  SLOT,
  SLOT_HOVER,
  SLOT_SELECTED,
  slot9,
  thoughtPuff,
} from './sprites/uikit';
import { type CarSet, carSprites } from './sprites/vehicles';
import { bakery, generalStore, lemonadeStand, villageMinis, well } from './sprites/village';
import { worksMinis, worksSprites } from './sprites/works';

export type BubbleName = 'coin' | 'wheat' | 'wrench' | 'wrench2' | 'wind' | 'vault';
export type GlowName = 's' | 'm' | 'l' | 'red';
export type ButtonRamp = 'slate' | 'gold' | 'teal' | 'red' | 'disabled';
export type BarRamp = 'gold' | 'teal' | 'blue' | 'red';

/** UI art. Section 14 of the art bible gives the sizes and colours. */
export interface UiArt {
  /** 16×16 nine-slice panels with a 4 px border. */
  panel: Sprite;
  panelGold: Sprite;
  /** 12×13 nine-slice buttons, raised and pressed. */
  button: Record<ButtonRamp, { up: Sprite; down: Sprite }>;
  /** 6×8 progress-bar segments. */
  bar: Record<BarRamp, Sprite>;
  /** 12×12 inset nine-slices for the build bar's slots. */
  slot: { up: Sprite; hover: Sprite; selected: Sprite };
  /** The puffs of the trail under a citizen's thought: 7×7 by the panel, 4×4 by the citizen. */
  thought: { big: Sprite; small: Sprite };
  /** Milestone M6, the interface's game look: 12×20 buttons for the panels, raised and pressed. */
  tall: Record<ButtonRamp, { up: Sprite; down: Sprite }>;
  /** The ribbons titles are set on (nine-slices that stretch across): 30×18 for a line of type, 30×26 for a title. */
  ribbon: { red: Sprite; gold: Sprite; big: Sprite };
  /** The medal of the City Rank. */
  medal: Sprite;
  /** The patch of turf under a build card's miniature. */
  plinth: Sprite;
  /** The plates of counts (8×10 nine-slices). */
  badge: { red: Sprite; ink: Sprite };
  /** The sunk plate of the numbers at the top of the screen (a 10×10 nine-slice). */
  pill: Sprite;
}

export interface SpriteSet {
  trees: Sprite[];
  bush: Sprite[];
  rock: Sprite;
  /** 16 auto-tiles, indexed by the 4-neighbour mask (N=1, E=2, S=4, W=8). */
  road: Sprite[];
  lamp: Sprite;
  /** 20 citizens, three walk frames each. */
  people: Sprite[][];
  cars: CarSet[];
  /** Home tiers 1 to 4, each with its colour variants. */
  house: { 1: Sprite[]; 2: Sprite[]; 3: Sprite[]; 4: Sprite[] };
  /** farm[crop][stage]: three crops, four growth stages. */
  farm: Sprite[][];
  workshop: Sprite;
  workshopBroken: Sprite;
  market: Sprite;
  fountain: Sprite[];
  turbine: Sprite;
  rotor: Sprite[];
  bank: Sprite;
  hall: Sprite;
  flag: Sprite[];
  bubble: Record<BubbleName, Sprite>;
  /** Action bubbles new in this game (milestone M6), indexed with the reference's as `bubble.<name>`. */
  bubbleNew: Record<'up', Sprite>;
  icon: Record<IconName, Sprite>;
  /** The interface's own icons of milestone M6, indexed with the icons as `icon.<name>`. */
  glyph: Record<GlyphName, Sprite>;
  /** The citizens' mood as a face, indexed with the icons as `icon.<mood>`. */
  face: Record<Face, Sprite>;
  wave: Sprite[];
  cloud: Sprite[];
  bird: Sprite[];
  glow: Record<GlowName, Glow>;
  mini: Record<MiniKind, Sprite>;
  ui: UiArt;
  // New art, not in the reference.
  /** 16 gravel path auto-tiles, indexed like the roads. */
  path: Sprite[];
  /** 16 dirt track auto-tiles, indexed like the roads. */
  dirt: Sprite[];
  /** Build-bar miniatures of the new art, by name (`mini.<name>`). */
  minis: [string, Sprite][];
  /** The buildings of milestone M4, each with its looks. */
  lemonade: Sprite[];
  bakery: Sprite[];
  store: Sprite[];
  well: Sprite[];
  /** Decorations by id, in the order of the sheet. */
  decor: [string, Sprite][];
  /** Milestone M5: the boats and their foam by id, and the blimp's frames by id, both ways. */
  boats: [string, Sprite][];
  blimp: [string, Sprite][];
  /** Adults in hats, children and workers, three walk frames each. */
  folk: [string, Sprite[]][];
  /** Buses, vans and lorries in their four views. */
  fleet: [string, CarSet][];
  /** Milestone M6: the first production chain. The blade is the sawmill's moving part. */
  lumberCamp: Sprite;
  sawmill: Sprite;
  sawBlade: Sprite[];
  /** The rest of M6's buildings by id, with the frames of their moving parts: industry, services, power. */
  works: [string, Sprite][];
  services: [string, Sprite][];
  plants: [string, Sprite][];
}

export interface Art {
  SPR: SpriteSet;
  /** Every sprite by stable id. */
  sprites: ReadonlyMap<string, Sprite>;
  /** The glows by stable id. They are not sprites: they have partial alpha. */
  glows: ReadonlyMap<string, Glow>;
}

// Panel colours from section 14 of the art bible: [outline, light, mid, dark, inner, fill].
const PANEL = ['#14111f', '#6f6a9c', '#4d4a78', '#3a3760', '#1b192b', '#27243a'];
const PANEL_GOLD = ['#14111f', '#ffe680', '#e39a26', '#b56a1c', '#1b192b', '#27243a'];
// The "grey ramp for disabled" buttons: the panel's own indigo-greys, so a disabled button sinks into its panel.
const UI_GREY: Ramp = ['#1f1d2e', '#2c2a40', '#353349', '#434159', '#55536c', '#6a6883'];

const CAR_COLOURS = ['red', 'blue', 'mustard', 'teal', 'white', 'purple', 'slate'] as const;
const TREE_IDS = ['round.v0', 'round.v1', 'pine.v0', 'pine.v1', 'blossom', 'autumn', 'fruit'] as const;
const HOME_IDS = { 1: 'cottage', 2: 'townhouse', 3: 'apartments', 4: 'glass-tower' } as const;

const fromPix = (p: Pix): Sprite => spr(p);
const record = <K extends string, V>(keys: readonly K[], make: (k: K) => V): Record<K, V> =>
  Object.fromEntries(keys.map((k) => [k, make(k)])) as Record<K, V>;

function buildSprites(): SpriteSet {
  const trees = [
    treeRound(PAL.leaf),
    treeRound(LEAF2),
    treePine(PAL.pine),
    treePine(PAL.pine),
    treeRound(PAL.pink, { dots: [PAL.pink[5], '#ffffff'] }),
    treeRound(PAL.autumn),
    treeRound(PAL.leaf, { dots: [PAL.red[3], PAL.red[4]] }),
  ].map(ellShadow);
  const bushes = [bush(PAL.leaf), bush(LEAF2, PAL.pink[3]), bush(PAL.leaf, PAL.mustard[4])].map(ellShadow);
  const road: Sprite[] = [];
  for (let m = 0; m < 16; m++) road.push(roadTile(m));

  const skins = ['#f6d2b0', '#e8b58c', '#c98d67', '#99613f'];
  const hairs = ['#3a2a36', '#6b4337', '#c9954f', '#f0d38a', '#8c2a3e', '#d9dce8', '#232846'];
  const shirts = [
    PAL.red[3],
    PAL.blue[3],
    PAL.teal[3],
    PAL.mustard[3],
    PAL.purple[3],
    PAL.pink[3],
    PAL.white[3],
    PAL.leaf[4],
    PAL.autumn[2],
    PAL.slate[4],
  ];
  const pants = [PAL.blue[1], PAL.inkSoft, PAL.wood[1], PAL.metal[1], PAL.slate[2]];
  const people: Sprite[][] = [];
  const look = (i: number) => ({
    skin: skins[i % 4] as string,
    hair: hairs[(i * 3 + 1) % 7] as string,
    shirt: shirts[i % 10] as string,
  });
  for (let i = 0; i < 20; i++)
    people.push(
      citizen(
        skins[i % 4] as string,
        hairs[(i * 3 + 1) % 7] as string,
        shirts[i % 10] as string,
        pants[(i * 2) % 5] as string,
      ),
    );
  const carRamps: Ramp[] = [
    PAL.red,
    PAL.blue,
    PAL.mustard,
    PAL.teal,
    PAL.white.concat('#ffffff'),
    PAL.purple,
    PAL.slate,
  ];

  const rotors: Sprite[] = [];
  for (let i = 0; i < 12; i++) rotors.push(rotor((i * Math.PI * 2) / 36 - Math.PI / 2));

  const decor = decorSprites({ bush: bushes.map((b) => b.p), rock: rock().p });
  return {
    trees,
    bush: bushes,
    rock: ellShadow(rock()),
    road,
    lamp: ellShadow(lampPost()),
    people,
    cars: carRamps.map(carSprites),
    house: {
      1: HOUSE_VARIANTS[1].map((v) => lit(cottage(v))),
      2: HOUSE_VARIANTS[2].map((v) => lit(townhouse(v))),
      3: HOUSE_VARIANTS[3].map((v) => lit(apartment(v))),
      4: HOUSE_VARIANTS[4].map((v) => lit(tower(v))),
    },
    farm: CROPS.map((_, c) => [0, 1, 2, 3].map((s) => farm(c, s))),
    workshop: lit(workshop(false)),
    workshopBroken: workshop(true),
    market: market(),
    fountain: [0, 1, 2].map(fountain),
    turbine: lit(turbineBase()),
    rotor: rotors,
    bank: lit(bank()),
    hall: lit(townHall()),
    flag: [0, 1, 2, 3].map(flagFrame),
    bubble: {
      coin: bubble('coin', '#fff8e6', '#e6cf9c'),
      wheat: bubble('wheat', '#f1fbe4', '#bfe0a0'),
      wrench: bubble('wrench', '#ffd9d2', '#e08a80'),
      wrench2: bubble('wrench', '#ff8a78', '#c2453f'),
      wind: bubble('wind', '#e8f6ff', '#a9cfe8'),
      vault: bubble('vault', '#fff3c4', '#f0c860'),
    },
    // Over a home that can evolve: the reference's bubble with its up arrow, on mint.
    bubbleNew: { up: bubble('up', '#e4fbf4', '#8fd6c0') },
    icon: record(Object.keys(ICON_MAPS) as IconName[], (k) => spr(icon(k, true))),
    glyph: record(Object.keys(GLYPH_MAPS) as GlyphName[], (k) => spr(glyph(k))),
    face: record(FACES, (k) => spr(face(k))),
    wave: waveFrames().map(fromPix),
    cloud: [11, 23, 37].map((seed) => spr(cloudShadow(seed))),
    bird: birdFrames().map(fromPix),
    glow: {
      s: glowSprite(7, '#ffd27a'),
      m: glowSprite(13, '#ffcf70'),
      l: glowSprite(22, '#ffc868'),
      red: glowSprite(5, '#ff6a5a'),
    },
    mini: record(MINI_KINDS, (k) => spr(mini(k))),
    ui: {
      panel: spr(frame9(PANEL)),
      panelGold: spr(frame9(PANEL_GOLD)),
      button: record(['slate', 'gold', 'teal', 'red', 'disabled'] as const, (k) => {
        const ramp = k === 'disabled' ? UI_GREY : PAL[k];
        return { up: spr(button9(ramp, false)), down: spr(button9(ramp, true)) };
      }),
      bar: record(['gold', 'teal', 'blue', 'red'] as const, (k) => spr(barSegment(PAL[k]))),
      slot: { up: spr(slot9(SLOT)), hover: spr(slot9(SLOT_HOVER)), selected: spr(slot9(SLOT_SELECTED)) },
      thought: { big: spr(thoughtPuff(PANEL, true)), small: spr(thoughtPuff(PANEL, false)) },
      tall: record(['slate', 'gold', 'teal', 'red', 'disabled'] as const, (k) => {
        const ramp = k === 'disabled' ? UI_GREY : PAL[k];
        return { up: spr(buttonTall(ramp, false)), down: spr(buttonTall(ramp, true)) };
      }),
      ribbon: { red: spr(ribbon9(PAL.red)), gold: spr(ribbon9(PAL.gold)), big: spr(ribbon9(PAL.red, 20)) },
      medal: spr(medal(PAL.gold, PAL.red)),
      plinth: spr(plinth()),
      badge: { red: spr(badge9(PAL.red)), ink: spr(badge9(UI_GREY)) },
      pill: spr(pill9()),
    },
    path: Array.from({ length: 16 }, (_, m) => gravelPath(m)),
    dirt: Array.from({ length: 16 }, (_, m) => dirtTrack(m)),
    minis: newMinis(decor),
    lemonade: [PAL.white, PAL.pink].map((stripe) => lit(lemonadeStand({ stripe }))),
    bakery: [
      { roof: PAL.slate, wall: PAL.plaster, accent: PAL.red, seed: 4 },
      { roof: PAL.red, wall: PAL.plaster, accent: PAL.teal, seed: 7 },
    ].map((v) => lit(bakery(v))),
    store: [
      { roof: PAL.red, wall: MINT, accent: PAL.mustard },
      { roof: PAL.slate, wall: PAL.plaster, accent: PAL.red },
    ].map((v) => lit(generalStore(v))),
    well: [PAL.red, PAL.slate].map((roof) => lit(well({ roof }))),
    decor,
    boats: boatSprites([0, 7, 13, 18].map(look)),
    folk: folkSprites((i) => ({ ...look(i), pants: pants[(i * 2) % 5] as string })),
    fleet: fleetSprites(),
    lumberCamp: lit(lumberCamp()),
    sawmill: lit(sawmill()),
    sawBlade: Array.from({ length: SAW_FRAMES }, (_, k) => sawBlade(k)),
    works: worksSprites().map(([id, s]) => [id, lit(s)]),
    services: servicesSprites().map(([id, s]) => [id, lit(s)]),
    plants: plantsSprites().map(([id, s]) => [id, lit(s)]),
    blimp: (['r', 'l'] as const).flatMap((d) =>
      Array.from({ length: BLIMP_FRAMES }, (_, k): [string, Sprite] => [
        `sky.blimp.${d}.f${k}`,
        lit(blimp(d === 'r' ? 1 : -1, k)),
      ]),
    ),
  };
}

/** The build-bar miniatures of the art that is new in this game, by name (`mini.<name>`). */
function newMinis(decor: readonly [string, Sprite][]): [string, Sprite][] {
  const list: [string, Pix][] = [
    ...villageMinis(),
    ...tierMinis(),
    ...chainMinis(),
    ...worksMinis(),
    ...servicesMinis(),
    ...plantsMinis(),
    ...decorMinis(decor),
    ['dirt', wayMini(dirtTrack)],
    ['gravel', wayMini(gravelPath)],
  ];
  return list.map(([k, p]) => [k, spr(p)]);
}

/** Ids are lowercase words joined by dots; a word may contain hyphens: 'home.glass-tower.v0'. */
export const SPRITE_ID = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)+$/;

function indexSprites(S: SpriteSet): { sprites: Map<string, Sprite>; glows: Map<string, Glow> } {
  const sprites = new Map<string, Sprite>();
  const glows = new Map<string, Glow>();
  const add = (id: string, s: Sprite): void => {
    if (!SPRITE_ID.test(id)) throw new Error(`Bad sprite id: ${id}`);
    if (sprites.has(id)) throw new Error(`Duplicate sprite id: ${id}`);
    sprites.set(id, s);
  };
  const each = (prefix: string, list: readonly Sprite[], pad = 1): void =>
    list.forEach((s, i) => {
      add(`${prefix}${String(i).padStart(pad, '0')}`, s);
    });

  for (const level of [1, 2, 3, 4] as const) each(`home.${HOME_IDS[level]}.v`, S.house[level]);
  S.farm.forEach((stages, c) => {
    each(`industry.farm-field.${(CROPS[c] as (typeof CROPS)[number]).id}.s`, stages);
  });
  add('industry.workshop', S.workshop);
  add('industry.workshop.broken', S.workshopBroken);
  add('industry.lumber-camp', S.lumberCamp);
  add('industry.sawmill', S.sawmill);
  each('industry.sawmill.blade.f', S.sawBlade);
  add('shop.market-stall', S.market);
  add('shop.bank', S.bank);
  add('civic.town-hall', S.hall);
  each('civic.town-hall.flag.f', S.flag);
  each('civic.fountain.f', S.fountain);
  add('power.wind-turbine', S.turbine);
  each('power.wind-turbine.rotor.f', S.rotor, 2);
  for (const [id, s] of [...S.works, ...S.services, ...S.plants]) add(id, s);

  S.trees.forEach((s, i) => {
    add(`nature.tree.${TREE_IDS[i]}`, s);
  });
  each('nature.bush.v', S.bush);
  add('nature.rock', S.rock);
  each('road.asphalt.m', S.road, 2);
  each('path.gravel.m', S.path, 2);
  each('road.dirt.m', S.dirt, 2);
  each('shop.lemonade-stand.v', S.lemonade);
  each('shop.bakery.v', S.bakery);
  each('shop.general-store.v', S.store);
  each('civic.well.v', S.well);
  for (const [id, s] of S.decor) add(id, s);
  add('decor.lamp-post', S.lamp);

  S.people.forEach((frames, i) => {
    each(`people.citizen.v${String(i).padStart(2, '0')}.f`, frames);
  });
  S.cars.forEach((car, i) => {
    for (const dir of ['r', 'l', 'd', 'u'] as const) add(`vehicle.car.${CAR_COLOURS[i]}.${dir}`, car[dir]);
  });

  for (const [k, s] of Object.entries(S.bubble)) add(`bubble.${k}`, s);
  for (const [k, s] of Object.entries(S.bubbleNew)) add(`bubble.${k}`, s);
  for (const [k, s] of Object.entries(S.icon)) add(`icon.${k}`, s);
  for (const [k, s] of Object.entries(S.glyph)) add(`icon.${k}`, s);
  for (const [k, s] of Object.entries(S.face)) add(`icon.${k}`, s);
  for (const [k, s] of Object.entries(S.mini)) add(`mini.${k}`, s);
  for (const [k, s] of S.minis) add(`mini.${k}`, s);
  each('fx.wave.f', S.wave);
  each('sky.cloud-shadow.v', S.cloud);
  each('sky.gull.f', S.bird);
  for (const [k, g] of Object.entries(S.glow)) glows.set(`fx.glow.${k}`, g);
  for (const [id, s] of S.boats) add(id, s);
  for (const [id, s] of S.blimp) add(id, s);
  for (const [id, frames] of S.folk) each(`${id}.f`, frames);
  for (const [id, set] of S.fleet) for (const dir of ['r', 'l', 'd', 'u'] as const) add(`${id}.${dir}`, set[dir]);

  add('ui.panel', S.ui.panel);
  add('ui.panel.gold', S.ui.panelGold);
  for (const [k, b] of Object.entries(S.ui.button)) {
    add(`ui.button.${k}`, b.up);
    add(`ui.button.${k}.pressed`, b.down);
  }
  for (const [k, s] of Object.entries(S.ui.bar)) add(`ui.bar.${k}`, s);
  add('ui.slot', S.ui.slot.up);
  add('ui.slot.hover', S.ui.slot.hover);
  add('ui.slot.selected', S.ui.slot.selected);
  add('ui.thought.big', S.ui.thought.big);
  add('ui.thought.small', S.ui.thought.small);
  for (const [k, b] of Object.entries(S.ui.tall)) {
    add(`ui.tall.${k}`, b.up);
    add(`ui.tall.${k}.pressed`, b.down);
  }
  for (const [k, s] of Object.entries(S.ui.ribbon)) add(`ui.ribbon.${k}`, s);
  add('ui.medal', S.ui.medal);
  add('ui.plinth', S.ui.plinth);
  for (const [k, s] of Object.entries(S.ui.badge)) add(`ui.badge.${k}`, s);
  add('ui.pill', S.ui.pill);

  return { sprites, glows };
}

let art: Art | undefined;

/** Draw every sprite. Runs once; later calls return the same registry. Needs no DOM. */
export function buildArt(): Art {
  if (!art) {
    const SPR = buildSprites();
    art = { SPR, ...indexSprites(SPR) };
  }
  return art;
}
