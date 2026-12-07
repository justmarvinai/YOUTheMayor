// What the HUD shows, worked out from the city a few times a second. It only reads the city and the tool in hand
// and returns plain data, so the components just lay it out and tests can check it without a browser. Nothing
// here goes through all buildings: it reads the economy's totals, the list of building types and one building.
import type { Face } from '../../art/sprites/glyphs';
import { type Decimal, ZERO } from '../../core/decimal';
import {
  BUILDINGS,
  type BuildingDef,
  buildingIndex,
  type DecorGroup,
  EVOLVES_TO,
  FAMILIES,
  type Family,
  mainOutput,
} from '../../data/buildings';
import { COVERS, type CoverDef, coverCode } from '../../data/covers';
import { ECONOMY } from '../../data/economy';
import { MATERIAL_DEFS, MATERIALS, type MaterialId } from '../../data/materials';
import { coverBit, meets, NEEDS, type NeedDef, needDef } from '../../data/needs';
import { rankDef } from '../../data/ranks';
import { hasText, t } from '../../data/strings';
import { upgradeDef } from '../../data/upgrades';
import { canBuild, canDemolish, evolveProblem, opened } from '../../sim/actions';
import type { City } from '../../sim/city';
import {
  type AwayEarnings,
  BEAUTY_RADIUS,
  coinBase,
  type Economy,
  type HomeMood,
  type LocalTerms,
  type Mood,
  milestonesAt,
  nextMilestone,
  type SpotPreview,
  synergyBonus,
} from '../../sim/economy';
import { fmt, listOf, materialNamed, named, pct, perSecond, price, small } from '../fmt';
import type { GhostSpot, Tool } from '../tools';
import { buildingsNamed, powerHint, shortHint } from './ledger';

/** The build bar's tabs: roads and paths, then one per family of buildings. */
export type Tab = 'roads' | Family;
export const TABS: readonly Tab[] = ['roads', ...FAMILIES];

/** A name for a tool, the same for equal tools: the build bar marks the slot of the tool in hand with it. */
export function toolKey(tool: Tool): string {
  if (tool.kind === 'build') return `build:${tool.def}`;
  if (tool.kind === 'cover') return `cover:${tool.code}`;
  return tool.kind;
}

export interface Slot {
  /** The key of its tool (toolKey). */
  readonly key: string;
  readonly tab: Tab;
  readonly tool: Tool;
  readonly name: string;
  /** The `mini.*` sprite to show, if the item has one. */
  readonly mini: string | null;
  /** The price of the next one, rounded up. */
  readonly price: string;
  /** The materials it costs too, each with its icon and whether the stockpile has enough. */
  readonly materials: readonly MaterialPrice[];
  /** A road or path: the price is per tile. */
  readonly perTile: boolean;
  /** How many the city has (buildings only). */
  readonly count: number;
  readonly affordable: boolean;
  /** Lines for the hover card. */
  readonly about: readonly string[];
  /** A decoration's sub-category of the Decor tab. */
  readonly group: DecorGroup | null;
}

/** An amount of one material that something costs. */
export interface MaterialPrice {
  readonly id: MaterialId;
  readonly icon: string;
  readonly amount: string;
  /** The stockpile does not hold that much. */
  readonly short: boolean;
}

export interface Goal {
  /** The next rank's name. */
  readonly name: string;
  readonly citizens: { readonly have: string; readonly need: string; readonly done: boolean };
  readonly needs: readonly { readonly text: string; readonly done: boolean }[];
  /** What else the rank opens, as one sentence part. */
  readonly opens: string;
  /** The same as a short line: the first few by name and how many more. */
  readonly opensShort: string;
  /** 0 to 1. */
  readonly progress: number;
  readonly ready: boolean;
}

/** An upgrade on offer in the upgrades panel. */
export interface UpgradeOffer {
  readonly id: string;
  readonly name: string;
  /** What it does, as a sentence. */
  readonly effect: string;
  readonly price: string;
  readonly affordable: boolean;
  /** The miniature of the type it improves. */
  readonly mini: string | null;
}

export interface HudModel {
  /** "Maplebrook, a Hamlet". */
  readonly title: string;
  /** The city's name, for its ribbon. */
  readonly city: string;
  /** The City Rank, counted from 1, for the medal, and its name. */
  readonly rank: number;
  readonly rankName: string;
  readonly coins: string;
  /** Coins per second, as a bare number. */
  readonly income: string;
  readonly population: string;
  /** The materials of the stockpile that the city has, makes or uses, in their order. */
  readonly materials: readonly MaterialModel[];
  /** The city's power, from Town; null before the grid opens. */
  readonly power: PowerModel | null;
  /** The citizens' happiness, from the rank where homes have needs; null before. */
  readonly mood: MoodModel | null;
  readonly goal: Goal | null;
  readonly tabs: readonly { readonly tab: Tab; readonly slots: readonly Slot[] }[];
  /** Whether the Land tool is open yet. */
  readonly land: boolean;
  /** Whether the overlays' buttons show yet: from Town. */
  readonly overlays: boolean;
  /** The key of the tool in hand (toolKey). */
  readonly active: string;
  readonly canUndo: boolean;
  /** The upgrades on offer, cheapest first. */
  readonly upgrades: readonly UpgradeOffer[];
  /** The Upgrades button shows once anything has been on offer. */
  readonly upgradesShown: boolean;
  /** How many on offer the city can pay for now: the button's badge. */
  readonly upgradesReady: number;
  /** Whether the City Ledger is open in this city yet, and how many of its lines are short: its badge. */
  readonly ledgerShown: boolean;
  readonly ledgerShort: number;
}

/** The city's power in the top bar: what the plants supply against what the buildings that use power want. */
export interface PowerModel {
  readonly supply: string;
  readonly demand: string;
  /** The supply covers less than the demand. */
  readonly short: boolean;
  readonly brownout: boolean;
  readonly tip: string;
}

/** The citizens' happiness in the top bar: their average, as a number and a face. */
export interface MoodModel {
  /** 0 to 100, rounded: "72". */
  readonly value: string;
  readonly face: Face;
  readonly tip: string;
}

/** One material of the stockpile in the top bar. */
export interface MaterialModel {
  readonly id: MaterialId;
  /** The name of its `icon.*` sprite. */
  readonly icon: string;
  readonly amount: string;
  /** How full its room in the stockpile is, 0 to 1; null before the stockpile has room. */
  readonly fill: number | null;
  /** Its room is full: what is made beyond it is sold. */
  readonly full: boolean;
  /** The buildings that use it want more than there is. */
  readonly short: boolean;
  readonly tip: string;
}

const BUILDING_NAMES = BUILDINGS.map((d) => named(`building.${d.id}`));
const COVER_NAMES = COVERS.map((d) => named(`cover.${d.id}`));

/**
 * Everything the HUD shows. `held` is coins already earned that are still flying to the counter: the counter
 * shows them when they land.
 */
export function hudModel(city: City, tool: Tool, canUndo: boolean, held: Decimal = ZERO): HudModel {
  const eco = city.economy;
  const tabs = TABS.map((tab) => ({ tab, slots: slotsOf(city, tab) })).filter((g) => g.slots.length > 0);
  const upgrades = offersOf(eco);
  const materials = materialsOf(eco);
  const power = opened(city, 'power') ? powerOf(eco) : null;
  const mood = eco.happiness();
  return {
    title: t('hud.city', { city: city.name, rank: rankName(eco.rank) }),
    city: city.name,
    rank: eco.rank,
    rankName: rankName(eco.rank),
    coins: fmt(eco.coins.minus(held).max(0)),
    income: small(eco.income()),
    population: fmt(eco.population),
    materials,
    power,
    mood: mood.open ? moodOf(mood) : null,
    goal: goalOf(eco),
    tabs,
    land: opened(city, 'land'),
    overlays: opened(city, 'overlays'),
    active: toolKey(tool),
    canUndo,
    upgrades,
    upgradesShown: upgrades.length > 0 || eco.upgrades.size > 0,
    upgradesReady: upgrades.filter((u) => u.affordable).length,
    ledgerShown: opened(city, 'ledger'),
    ledgerShort: materials.filter((m) => m.short).length + (power?.short ? 1 : 0),
  };
}

function powerOf(eco: Economy): PowerModel {
  const p = eco.power();
  const short = p.demand > 0 && p.share < 1;
  const tip = [t('hud.power', { supply: fmt(p.supply), demand: fmt(p.demand) })];
  if (p.supply <= 0) tip.push(t('hud.power.none'));
  else if (p.demand > 0) tip.push(t('hud.power.bonus', { value: pct(p.share) }));
  if (p.brownout > 0) tip.push(t('hud.power.brownout'));
  if (short) tip.push(powerHint(eco));
  return { supply: fmt(p.supply), demand: fmt(p.demand), short, brownout: p.brownout > 0, tip: tip.join(' ') };
}

/**
 * Happiness from which the face smiles (more than half of the needs met), and below which it frowns (a hungry home
 * with almost nothing met); between them it is content. Only the face: happiness itself counts in every point.
 */
const HAPPY_AT = 75;
const UNHAPPY_BELOW = 40;

/** The face for a happiness of 0 to 100. */
export const faceOf = (h: number): Face => (h >= HAPPY_AT ? 'happy' : h < UNHAPPY_BELOW ? 'unhappy' : 'content');

/** Where a happiness comes from, from neutral: "needs met +33, hunger −20". */
function moodParts(m: Pick<Mood, 'needs' | 'hunger' | 'brownout'>): string {
  const parts = [t('mood.needs', { value: Math.round(m.needs) })];
  if (Math.round(m.hunger) > 0) parts.push(t('mood.hunger', { value: Math.round(m.hunger) }));
  if (Math.round(m.brownout) > 0) parts.push(t('mood.brownout', { value: Math.round(m.brownout) }));
  return parts.join(t('list.comma'));
}

function moodOf(m: Mood): MoodModel {
  const tip = [
    t('hud.mood', { value: Math.round(m.value), factor: small(m.factor) }),
    t('hud.mood.parts', { neutral: ECONOMY.happiness.neutral, list: moodParts(m) }),
  ];
  if (m.needs < ECONOMY.happiness.needs) tip.push(t('hud.mood.hint'));
  return { value: String(Math.round(m.value)), face: faceOf(m.value), tip: tip.join(' ') };
}

/** The materials the city has, makes or uses, with their room and what flows through them (docs/UI_UX.md). */
function materialsOf(eco: Economy): MaterialModel[] {
  const out: MaterialModel[] = [];
  const flows = eco.stockpile.flows;
  MATERIALS.forEach((id, i) => {
    const have = eco.stockpile.get(id);
    if (!have.gt(0) && !eco.touches(id)) return;
    const flow = flows[i] as (typeof flows)[number];
    const room = eco.roomFor(id);
    const supplied = eco.supplied(id);
    const full = flow.sold.gt(0);
    const name = named(`material.${id}`);
    const lines = [
      room
        ? t('hud.material.room', {
            name,
            amount: fmt(have),
            room: fmt(room),
            made: small(flow.made),
            used: small(flow.used),
          })
        : t('hud.material', { name, made: small(flow.made), used: small(flow.used) }),
    ];
    if (supplied < 1) lines.push(t('hud.material.short', { share: pct(supplied) }));
    if (full)
      lines.push(
        t('hud.material.sold', {
          share: pct(eco.salePrice(id).div(MATERIAL_DEFS[id].value).toNumber()),
          coins: small(flow.sold.times(eco.salePrice(id))),
        }),
      );
    out.push({
      id,
      icon: MATERIAL_DEFS[id].icon,
      amount: fmt(have),
      fill: room ? Math.min(1, have.div(room).toNumber()) : null,
      full,
      short: supplied < 1,
      tip: lines.join(' '),
    });
  });
  return out;
}

function offersOf(eco: Economy): UpgradeOffer[] {
  return eco
    .offered()
    .sort((a, b) => a.cost - b.cost)
    .map((u) => {
      const d = buildingIndex(u.building);
      const def = BUILDINGS[d] as BuildingDef;
      const effect = def.recipe ? 'upgrades.effect.makes' : 'upgrades.effect.coins';
      return {
        id: u.id,
        name: named(`upgrade.${u.id}`),
        effect: t(effect, { name: BUILDING_NAMES[d] as string, factor: u.factor }),
        price: price(u.cost),
        affordable: eco.coins.gte(u.cost),
        mini: def.mini ?? null,
      };
    });
}

/** An upgrade's name, from its id. */
export const upgradeName = (id: string): string => (upgradeDef(id) ? named(`upgrade.${id}`) : id);

/** The name of a City Rank, counted from 1. */
export const rankName = (rank: number): string => named(`rank.${rankDef(rank)?.id ?? 'hamlet'}`);

/** What a City Rank opens: the buildings and roads of that rank, then the rest by name. */
function opensAt(rank: number): string[] {
  return [...builtAt(rank), ...(rankDef(rank)?.opens ?? []).map((k) => named(`unlock.${k}`))];
}

/** The buildings and roads a City Rank opens, by name, with its decorations counted. */
function builtAt(rank: number): string[] {
  const fresh = BUILDINGS.filter((d) => d.rank === rank && d.cost);
  // Decorations come by the dozen: they are counted, not named.
  const decor = fresh.filter((d) => d.family === 'decor').length;
  return [
    ...fresh.filter((d) => d.family !== 'decor').map((d) => named(`building.${d.id}`)),
    ...(decor ? [decor === 1 ? t('hud.rank.decor.one') : t('hud.rank.decor', { count: decor })] : []),
    ...COVERS.filter((d) => d.rank === rank).map((d) => named(`cover.${d.id}`)),
  ];
}

/**
 * What a City Rank opens, for the plate's short line: what is new besides buildings first, by its short name where
 * it has one, since that is what a mayor gets ready for (Borough's needs), then the buildings.
 */
function opensFirst(rank: number): string[] {
  const ideas = (rankDef(rank)?.opens ?? []).map((k) => {
    const short = `unlock.${k}.short`;
    return hasText(short) ? t(short) : named(`unlock.${k}`);
  });
  return [...ideas, ...builtAt(rank)];
}

/** The banner of a new City Rank. */
export interface RankBanner {
  /** "Maplebrook is now a Village!" */
  readonly title: string;
  /** What the rank multiplies. */
  readonly boost: string;
  /** What it opens, or '' when nothing new opens. */
  readonly opens: string;
}

export function rankBanner(city: City, rank: number): RankBanner {
  const opens = opensAt(rank);
  return {
    title: t('banner.rank', { city: city.name, rank: rankName(rank) }),
    boost: t('banner.rank.boost', { factor: ECONOMY.rankFactor }),
    opens: opens.length ? t('banner.rank.opens', { list: listOf(opens) }) : '',
  };
}

/** The "Welcome back" panel: how long the player was away, and what the city earned meanwhile. */
export interface WelcomeBack {
  readonly away: string;
  readonly earned: string;
  /** How idle income works, in one sentence. */
  readonly rule: string;
  /** A line of Dindelflute's. */
  readonly say: string;
}

const SAYINGS = ['welcome.say.0', 'welcome.say.1', 'welcome.say.2', 'welcome.say.3'] as const;

/** A length of time in words, to the minute, in its two largest units: "3 hours and 12 minutes", "2 days". */
export function duration(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const part = (n: number, unit: 'days' | 'hours' | 'minutes'): string =>
    n === 1 ? t(`time.${unit}.one`) : t(`time.${unit}`, { n: n.toLocaleString('en') });
  const both = (a: string, b: string): string => t('time.and', { a, b });
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  const rest = minutes % 60;
  if (days > 0) return hours > 0 ? both(part(days, 'days'), part(hours, 'hours')) : part(days, 'days');
  if (hours > 0) return rest > 0 ? both(part(hours, 'hours'), part(rest, 'minutes')) : part(hours, 'hours');
  return part(rest, 'minutes');
}

export function welcomeBack(city: City, away: AwayEarnings): WelcomeBack {
  const coins = fmt(away.coins);
  // The line changes from one return to the next, but stays the same for the same time away.
  const say = SAYINGS[Math.floor(away.awayMs / 3_600_000) % SAYINGS.length] as (typeof SAYINGS)[number];
  return {
    away: t('welcome.away', { time: duration(away.awayMs) }),
    earned: away.food.gte(1)
      ? t('welcome.earned.food', { city: city.name, coins, food: fmt(away.food) })
      : t('welcome.earned', { city: city.name, coins }),
    rule: t('welcome.rule', { rate: pct(ECONOMY.idle.rate) }),
    say: t(say),
  };
}

/** How many of what a rank opens the plate names; the rest are counted, and all are in its tip. */
const OPENS_SHOWN = 3;

function goalOf(eco: Economy): Goal | null {
  const next = eco.nextRank();
  if (!next) return null;
  const def = next.def;
  const needs = next.needs.map((n) => ({
    text: t('hud.rank.building', {
      name: BUILDING_NAMES[BUILDINGS.findIndex((d) => d.id === n.building)] ?? n.building,
      have: Math.min(n.have, n.count),
      need: n.count,
    }),
    done: n.have >= n.count,
  }));
  const parts = [Math.min(1, next.population / Math.max(1, def.population))];
  for (const n of next.needs) parts.push(Math.min(1, n.have / n.count));
  const opens = opensAt(next.rank);
  const shown = opensFirst(next.rank).slice(0, OPENS_SHOWN);
  return {
    name: named(`rank.${def.id}`),
    citizens: {
      have: fmt(Math.min(next.population, def.population)),
      need: fmt(def.population),
      done: next.population >= def.population,
    },
    needs,
    opens: opens.length ? t('hud.rank.opens', { list: listOf(opens) }) : '',
    opensShort:
      opens.length > OPENS_SHOWN
        ? t('hud.rank.opens.more', { list: shown.join(t('list.comma')), more: opens.length - OPENS_SHOWN })
        : opens.length
          ? t('hud.rank.opens', { list: listOf(opens) })
          : '',
    progress: parts.reduce((a, b) => a + b, 0) / parts.length,
    ready: next.ready,
  };
}

function slotsOf(city: City, tab: Tab): Slot[] {
  const eco = city.economy;
  if (tab === 'roads') return COVERS.flatMap((d, i) => (d.rank <= eco.rank ? [coverSlot(city, d, i)] : []));
  const out: Slot[] = [];
  BUILDINGS.forEach((d, i) => {
    if (d.family === tab && canBuild(city, d)) out.push(buildingSlot(city, d, i));
  });
  return out;
}

function coverSlot(city: City, d: CoverDef, i: number): Slot {
  return {
    key: `cover:${coverCode(d.id)}`,
    tab: 'roads',
    tool: { kind: 'cover', code: coverCode(d.id) },
    name: COVER_NAMES[i] as string,
    mini: d.mini ?? null,
    price: price(d.price),
    materials: [],
    perTile: true,
    count: 0,
    affordable: city.economy.coins.gte(d.price),
    about: [d.road > 0 ? t('desc.road', { bonus: pct(d.road) }) : t('desc.path'), t('slot.tile', { price: d.price })],
    group: null,
  };
}

function buildingSlot(city: City, d: BuildingDef, i: number): Slot {
  const eco = city.economy;
  const cost = eco.price(i);
  const count = eco.count[i] as number;
  const about = describe(eco, d, i);
  const bill = eco.materialPrice(i);
  const materials = bill.map(([m, a]) => ({
    id: m,
    icon: MATERIAL_DEFS[m].icon,
    amount: price(a),
    short: eco.stockpile.get(m).lt(a),
  }));
  if (bill.length) about.push(t('desc.materials', { list: listOf(bill.map(([m, a]) => amountOf(m, price(a)))) }));
  if (d.power?.supply) about.push(t('desc.power.supply', { supply: fmt(eco.typeFactor(i).times(d.power.supply)) }));
  else if (d.power?.use && opened(city, 'power')) about.push(t('desc.power.use', { use: d.power.use }));
  const next = nextMilestone(count);
  if (d.cost && d.cost.growth > 1) about.push(t('slot.milestone', { count: next }));
  return {
    key: `build:${i}`,
    tab: d.family,
    tool: { kind: 'build', def: i },
    name: BUILDING_NAMES[i] as string,
    mini: d.mini ?? null,
    price: price(cost),
    materials,
    perTile: false,
    count,
    affordable: eco.canAfford(cost) && eco.hasMaterials(bill),
    about,
    group: d.group ?? null,
  };
}

/** "20 Wood", "1 Plank". */
const amountOf = (m: MaterialId, amount: string): string =>
  t('amount.material', { amount, material: materialNamed(m, amount) });

/** "12 trees", "1 tree": things of a synergy's tag. */
function thingsOf(tag: string, count: number): string {
  const key = count === 1 ? `tag.${tag}.one` : `tag.${tag}.count`;
  return hasText(key) ? t(key, { count: fmt(count) }) : `${fmt(count)} ${tag}`;
}

/** What a building does, with the city's multipliers as they are now, for one standing on a plain spot. */
function describe(eco: Economy, d: BuildingDef, i: number): string[] {
  const out: string[] = [];
  const factor = eco.typeFactor(i).times(eco.globalFactor());
  if (d.home) out.push(t('desc.home', { citizens: d.home.citizens, rent: small(factor.times(d.home.rent)) }));
  else if (d.coins) out.push(t('desc.coins', { coins: small(factor.times(d.coins)) }));
  if (d.customers) out.push(t('desc.customers', { cap: pct(d.customers.cap), radius: d.customers.radius }));
  if (d.stock) out.push(t('desc.stock', { material: named(`material.${d.stock.material}`) }));
  const made = mainOutput(d);
  if (made && d.recipe) {
    const amounts = (a: Readonly<Partial<Record<MaterialId, number>>> | undefined): string =>
      listOf(
        Object.entries(a ?? {})
          .filter(([, v]) => v)
          .map(([m, v]) => amountOf(m as MaterialId, small(factor.times(v as number)))),
      );
    const amount = small(factor.times(made.perSecond));
    const material = materialNamed(made.material, amount);
    if (d.recipe.takes) out.push(t('desc.turns', { takes: amounts(d.recipe.takes), gives: amounts(d.recipe.gives) }));
    else out.push(t(d.grow ? 'desc.grows' : 'desc.makes', { amount, material }));
  }
  for (const syn of d.synergies ?? [])
    out.push(t('desc.synergy', { cap: pct(syn.cap), things: named(`tag.${syn.from}`), radius: syn.radius }));
  // What it does for the open buildings that count it: one Windmill for the fields around it.
  for (const user of BUILDINGS)
    for (const syn of user.synergies ?? [])
      if (user.rank <= eco.rank && user.cost && d.tags?.includes(syn.from))
        out.push(
          t('desc.helps', { names: buildingsNamed(user, 2), radius: syn.radius, value: pct(synergyBonus(syn, 1)) }),
        );
  const serving = servedNeeds(eco, d);
  const radius = d.serves?.radius ?? 0;
  if (serving.length) out.push(t('desc.serves', { needs: listOf(serving), radius }));
  // Once homes have needs, a building that serves one they do not want yet says from when they will: a School.
  const later = (d.serves?.needs ?? []).flatMap((id) => {
    const n = needDef(id);
    return n && !eco.needOpen(n) ? [n] : [];
  });
  const first = later[0];
  if (first && NEEDS.some((n) => eco.needOpen(n))) {
    const needs = listOf(later.map((n) => named(`need.${n.id}`)));
    out.push(t('desc.serves.later', { needs, radius, rank: rankName(first.rank) }));
  }
  if (d.beauty) out.push(t('desc.beauty', { points: d.beauty.points, radius: BEAUTY_RADIUS }));
  if (d.storage) out.push(t('desc.storage', { value: pct(d.storage) }));
  for (const c of d.owned ?? []) {
    const key = `desc.owned.${c.stat}`;
    if (hasText(key)) out.push(t(key, { factor: c.value }));
  }
  return out;
}

/** The names of the needs a building serves that homes want already: none before Village. */
function servedNeeds(eco: Economy, d: BuildingDef): string[] {
  return (d.serves?.needs ?? []).flatMap((id) => {
    const n = needDef(id);
    return n && eco.needOpen(n) ? [named(`need.${id}`)] : [];
  });
}

// ── the selection card ─────────────────────────────────────────────────────────────────────

export interface CardLine {
  readonly label: string;
  readonly value: string;
  readonly note: string;
  /** The number behind the value: the base per second, then each factor. Multiplied, they give the headline. */
  readonly factor: number;
}

/** One need of a home, on its card. */
export interface NeedChip {
  readonly id: string;
  /** The name of its `icon.*` sprite. */
  readonly icon: string;
  readonly name: string;
  /** 1 when it is met, 0 when not, and between for a supply need the city meets in part. */
  readonly met: number;
  /** Its tip: met, or what would bring it. */
  readonly tip: string;
}

/** A home's needs on its card: every need homes want at the city's rank. */
export interface NeedsModel {
  readonly chips: readonly NeedChip[];
  /** "2 of 3 met". */
  readonly count: string;
  /** How happy the home is, as a face, and its tip. */
  readonly face: Face;
  readonly mood: string;
}

/**
 * A home's next tier on its card (docs/GDD.md section 6.6): what it would become, how many of its needs that takes,
 * the fee, and what is missing. A tier of a later rank shows only when it comes.
 */
export interface EvolveModel {
  /** The next tier's name and miniature. */
  readonly name: string;
  readonly mini: string | null;
  /** "Evolves into a Townhouse", or when it comes: "Becomes a Townhouse at Village". */
  readonly title: string;
  /** What it gains: "12 citizens instead of 4". */
  readonly gain: string;
  /** The rank that opens the tier is still to come: the card shows the title and the gain, and no button. */
  readonly locked: boolean;
  /** Its needs met in full, of those the tier takes: "1 of 2 needs met in full". */
  readonly needs: string;
  readonly needsDone: boolean;
  /** The fee in coins, rounded up, and the materials it takes. */
  readonly price: string;
  readonly coinsShort: boolean;
  readonly materials: readonly MaterialPrice[];
  /** It can evolve now. */
  readonly ready: boolean;
  /** Why not, in words; '' when it can. */
  readonly why: string;
}

export interface CardModel {
  readonly id: number;
  readonly name: string;
  /** The `mini.*` sprite of its type, if it has one. */
  readonly mini: string | null;
  /** What it earns, grows or brings now, as a sentence. */
  readonly headline: string;
  /** The `icon.*` sprite beside the headline: the coin, the material it makes, the need it serves. */
  readonly icon: string;
  /** Whether it does something now, so that the headline shows its icon and the colour of a good thing. */
  readonly lit: boolean;
  /** Lines of text under the headline: how far a building that serves needs reaches, and its Beauty. */
  readonly notes: readonly string[];
  /** A home's needs, from Village on; null for other buildings and before. */
  readonly needs: NeedsModel | null;
  /** A home's next tier, once homes evolve; null for the top tier, other buildings and before. */
  readonly evolve: EvolveModel | null;
  /** Where that number comes from: the base, then each multiplier layer. */
  readonly lines: readonly CardLine[];
  /** For a field: how far it has grown. */
  readonly field: { readonly ripe: boolean; readonly text: string } | null;
  readonly looks: boolean;
  readonly demolish: string | null;
}

export function cardModel(city: City, id: number): CardModel | null {
  const e = city.world.entities;
  if (!e.alive(id)) return null;
  const eco = city.economy;
  const d = e.def[id] as number;
  const def = BUILDINGS[d] as BuildingDef;
  const name = BUILDING_NAMES[d] as string;
  const lines: CardLine[] = [];
  const mood = eco.happiness();
  const base = coinBase(def);
  const out = mainOutput(def);
  const grows = out?.perSecond ?? 0;
  let headline = def.beauty ? t('card.beauty', { points: def.beauty.points, radius: BEAUTY_RADIUS }) : t('card.idle');
  if (base > 0 || grows > 0) {
    const value = base > 0 ? base : grows;
    lines.push({
      label: t('card.base'),
      value: perSecond(value),
      note: def.home ? t('card.base.home', { citizens: def.home.citizens, rent: small(def.home.rent) }) : '',
      factor: value,
    });
    lines.push(typeLine(eco, def, d, name));
    lines.push(spotLine(city, def, id));
    if (def.power?.use && opened(city, 'power')) lines.push(powerLine(eco, d));
    if (base <= 0 && def.recipe?.takes) lines.push(suppliedLine(eco, def, d));
    const home = def.home ? eco.homeMood(id) : null;
    if (home && mood.open) lines.push(moodLine(home));
    if (def.stock) {
      const stocked = eco.supplied(def.stock.material);
      lines.push({
        label: named(`material.${def.stock.material}`),
        value: t('number.times', { value: small(1 + stocked) }),
        note: t('card.stock.value', { value: pct(stocked) }),
        factor: 1 + stocked,
      });
    }
    lines.push({
      label: t('card.city'),
      value: t('number.times', { value: fmt(eco.globalFactor(), 'rate') }),
      note:
        mood.open && mood.factor !== 1
          ? t('card.city.mood', { rank: rankName(eco.rank), value: small(mood.factor) })
          : rankName(eco.rank),
      factor: eco.globalFactor().toNumber(),
    });
    const made = small(eco.outputOf(id));
    headline =
      base > 0
        ? t('card.earns', { value: small(eco.incomeOf(id)) })
        : t(def.grow ? 'card.grows' : 'card.makes', {
            value: made,
            material: materialNamed(out?.material ?? 'food', made),
          });
  } else if (def.power?.supply) {
    // A power plant: what it supplies, and how the city's grid stands.
    const p = eco.power();
    lines.push({ label: t('card.base'), value: fmt(def.power.supply), note: '', factor: def.power.supply });
    lines.push(typeLine(eco, def, d, name));
    // The grid as the top bar shows it, supplied over wanted, and how much of it is covered.
    lines.push({
      label: t('card.grid'),
      value: t('hud.power.count', { supply: fmt(p.supply), demand: fmt(p.demand) }),
      note: t('ledger.power.amount', { share: pct(p.share) }),
      factor: 1,
    });
    headline = t('card.supplies', { value: fmt(eco.typeFactor(d).times(def.power.supply)) });
  }
  // A building that serves needs: whom it reaches now. It keeps the Beauty it has always given.
  let icon = def.power?.supply ? 'bolt' : base <= 0 && out ? MATERIAL_DEFS[out.material].icon : 'coin';
  const notes: string[] = [];
  const serving = servedNeeds(eco, def);
  if (serving.length && def.serves && !lines.length) {
    const reach = eco.reached(id);
    const needs = listOf(serving);
    headline = t(reach.homes === 1 ? 'card.serves.one' : 'card.serves', { needs, homes: fmt(reach.homes) });
    icon = needDef(def.serves.needs[0] as string)?.icon ?? icon;
    notes.push(t('card.serves.reach', { radius: def.serves.radius, citizens: fmt(reach.citizens) }));
    if (def.beauty) notes.push(t('card.beauty', { points: def.beauty.points, radius: BEAUTY_RADIUS }));
  }
  let field: CardModel['field'] = null;
  if (def.grow) {
    const { stage, ripe } = eco.stage(id);
    field = {
      ripe,
      text: ripe ? t('card.field.ripe') : t('card.field.growing', { stage: stage + 1, stages: def.grow.frames }),
    };
  }
  return {
    id,
    name,
    mini: def.mini ?? null,
    headline,
    icon,
    lit: lines.length > 0 || notes.length > 0,
    notes,
    needs: def.home ? needsOf(eco, id) : null,
    evolve: evolveOf(city, id, d),
    lines,
    field,
    looks: def.variants.length > 1,
    demolish: canDemolish(city, id) ? t('card.demolish', { coins: fmt(eco.refund(d)) }) : null,
  };
}

/** A home's needs: every need homes want at the city's rank, met or not; null before the first opens. */
function needsOf(eco: Economy, id: number): NeedsModel | null {
  return needsWith(eco, eco.coverOf(id), eco.homeMood(id)?.value ?? ECONOMY.happiness.neutral);
}

/** The needs of a home with the cover needs `bits` and the happiness `value`, standing or not yet. */
function needsWith(eco: Economy, bits: number, value: number): NeedsModel | null {
  const open = NEEDS.filter((n) => eco.needOpen(n));
  if (!open.length) return null;
  const chips = open.map((n) => needChip(eco, n, bits));
  return {
    chips,
    count: t('card.needs.count', { met: chips.filter((c) => c.met >= 1).length, total: chips.length }),
    face: faceOf(value),
    mood: t('card.mood.tip', { value: Math.round(value) }),
  };
}

/** How the home's happiness changes its rent. */
function moodLine(home: HomeMood): CardLine {
  return {
    label: t('card.mood'),
    value: t('number.times', { value: small(home.factor) }),
    note: t('card.mood.note', { value: Math.round(home.value), list: moodParts(home) }),
    factor: home.factor,
  };
}

/** The lowest rank at which any home evolves: before it, cards say nothing of evolution. */
const EVOLVE_RANK = Math.min(...BUILDINGS.flatMap((d) => (d.evolve ? [d.rank] : [])));

function evolveOf(city: City, id: number, d: number): EvolveModel | null {
  const eco = city.economy;
  const to = EVOLVES_TO[d] as number;
  const next = BUILDINGS[to];
  if (!next?.evolve || eco.rank < EVOLVE_RANK) return null;
  const name = BUILDING_NAMES[to] as string;
  const gain = t('card.evolve.gain', {
    citizens: fmt(next.home?.citizens ?? 0),
    now: fmt((BUILDINGS[d] as BuildingDef).home?.citizens ?? 0),
  });
  const need = next.evolve.needs;
  const met = eco.needsMet(id);
  const fee = eco.evolveFee(to);
  const bill = eco.evolveBill(to);
  const materials = bill.map(([m, a]) => ({
    id: m,
    icon: MATERIAL_DEFS[m].icon,
    amount: price(a),
    short: eco.stockpile.get(m).lt(a),
  }));
  const locked = next.rank > eco.rank;
  const problem = locked ? 'locked' : evolveProblem(city, id);
  let why = '';
  if (problem === 'needs') why = t('card.evolve.why.needs', { need, met });
  else if (problem === 'materials')
    why = t('problem.materials.short', {
      list: listOf(materials.filter((x) => x.short).map((x) => amountOf(x.id, x.amount))),
    });
  else if (problem) why = t(`problem.${problem}`);
  return {
    name,
    mini: next.mini ?? null,
    title: locked ? t('card.evolve.later', { name, rank: rankName(next.rank) }) : t('card.evolve.title', { name }),
    gain,
    locked,
    needs: t('card.evolve.needs', { met: Math.min(met, need), need }),
    needsDone: met >= need,
    price: price(fee),
    coinsShort: !eco.canAfford(fee),
    materials,
    ready: problem === null,
    why,
  };
}

function needChip(eco: Economy, n: NeedDef, bits: number): NeedChip {
  const need = named(`need.${n.id}`);
  let met: number;
  let tip: string;
  if (n.kind === 'cover') {
    met = bits & (1 << coverBit(n.id)) ? 1 : 0;
    tip = met ? t('need.tip.met', { need }) : coverTip(eco, n, need);
  } else {
    met = eco.supplyShare(n);
    if (met >= 1) tip = t('need.tip.met', { need });
    else if (n.eats) tip = t('need.tip.supply', { need, share: pct(met), hint: shortHint(eco, n.eats.material) });
    else
      tip = t(eco.power().supply > 0 ? 'need.tip.power' : 'need.tip.power.none', {
        need,
        share: pct(met),
        hint: powerHint(eco),
      });
  }
  return { id: n.id, icon: n.icon, name: need, met, tip };
}

/** What would bring a cover need to a home: the types that serve it at the city's rank, and how far each reaches. */
function coverTip(eco: Economy, n: NeedDef, need: string): string {
  const servers = BUILDINGS.filter((d) => d.cost && d.rank <= eco.rank && meets(n, d));
  if (!servers.length) return t('need.tip.cover.none', { need });
  const list = servers.map((d) => t('need.tip.server', { names: buildingsNamed(d, 2), radius: d.serves?.radius ?? 0 }));
  return t('need.tip.cover', { need, list: list.join(t('list.or')) });
}

/** A building that uses power makes as much more as the supply covers of the city's demand. */
function powerLine(eco: Economy, d: number): CardLine {
  const p = eco.power();
  const factor = eco.powerFactor(d);
  return {
    label: t('card.power'),
    value: t('number.times', { value: small(factor) }),
    note: p.supply > 0 ? t('card.power.note', { value: pct(p.share) }) : t('card.power.none'),
    factor,
  };
}

/** A works that takes materials runs at the pace the scarcest of them allows. */
function suppliedLine(eco: Economy, def: BuildingDef, d: number): CardLine {
  const pace = eco.paceOf(d);
  const notes = Object.keys(def.recipe?.takes ?? {}).map((m) =>
    t('card.supplied.note', { material: named(`material.${m}`), value: pct(eco.supplied(m as MaterialId)) }),
  );
  return {
    label: t('card.supplied'),
    value: t('number.times', { value: small(pace) }),
    note: notes.join(t('list.comma')),
    factor: pace,
  };
}

function typeLine(eco: Economy, def: BuildingDef, d: number, name: string): CardLine {
  const notes: string[] = [];
  let upgrades = 1;
  for (const l of eco.mods.explain(`output.${def.id}`)) if (l.source.startsWith('upgrade:')) upgrades *= l.value;
  if (upgrades !== 1) notes.push(t('card.type.upgrades', { value: small(upgrades) }));
  const count = eco.count[d] as number;
  const k = milestonesAt(count);
  if (k > 0) notes.push(t('card.type.milestones', { count, value: fmt(ECONOMY.milestones.factor ** k) }));
  if (def.cost && def.cost.growth > 1) notes.push(t('card.type.next', { count: nextMilestone(count) }));
  return {
    label: t('card.type', { name }),
    value: t('number.times', { value: fmt(eco.typeFactor(d), 'rate') }),
    note: notes.length ? notes.join(t('list.comma')) : t('card.type.none'),
    factor: eco.typeFactor(d).toNumber(),
  };
}

function spotLine(city: City, def: BuildingDef, id: number): CardLine {
  const e = city.world.entities;
  const terms = city.economy.terms(def, e.x[id] as number, e.y[id] as number);
  const notes: string[] = [];
  for (const syn of terms.synergies)
    notes.push(t('card.spot.synergy', { things: thingsOf(syn.from, syn.count), value: pct(syn.bonus) }));
  if (terms.road > 0) notes.push(t('card.spot.road', { value: pct(terms.road) }));
  if (terms.beauty > 0) notes.push(t('card.spot.beauty', { value: pct(terms.beauty) }));
  if (def.customers) notes.push(t('card.spot.customers', { value: pct(terms.customers) }));
  if (capped(terms)) notes.push(t('card.spot.capped', { cap: pct(ECONOMY.synergy.cap) }));
  const local = (1 + terms.synergy) * (1 + terms.road) * (1 + terms.beauty) * (1 + terms.customers);
  return {
    label: t('card.spot'),
    value: t('number.times', { value: small(local) }),
    note: notes.length ? notes.join(t('list.comma')) : t('card.spot.none'),
    factor: local,
  };
}

/** Whether a building's synergies add up to more than the cap of them all, which then holds them. */
const capped = (terms: LocalTerms): boolean =>
  terms.synergies.reduce((sum, s) => sum + s.bonus, 0) > terms.synergy + 1e-9;

// ── the plate beside the ghost ─────────────────────────────────────────────────────────────

/** A line of the plate beside the ghost: a bonus the spot gives, with a tick, or one it could give, dim. */
export interface PreviewLine {
  readonly text: string;
  readonly good: boolean;
}

/**
 * What a building would do at the spot under the ghost, before the click (docs/GDD.md section 6.2, docs/UI_UX.md
 * principle 4): its yield there and each bonus the spot gives it, the bonuses it could have and has not, a home's
 * needs and happiness there, whom it would serve or make prettier, and whom it would help. For a building being
 * moved, also what it does where it stands now.
 */
export interface PreviewModel {
  /** "Earns 1.20 a second here", or why it cannot go there. */
  readonly headline: string;
  /** The `icon.*` sprite beside the headline. */
  readonly icon: string;
  /** It cannot go there: the headline says why, in the colour of a problem, and there is nothing else. */
  readonly problem: boolean;
  /** For a building being moved, the same number where it stands now: "1.10 where it stands now"; else ''. */
  readonly now: string;
  readonly lines: readonly PreviewLine[];
  /** A home's needs there and how happy it would be, from Village on. */
  readonly needs: NeedsModel | null;
}

/** The best road bonus of the roads open at the city's rank: what a spot beside one would add. */
function bestRoad(eco: Economy): number {
  return COVERS.reduce((best, c) => (c.rank <= eco.rank ? Math.max(best, c.road) : best), 0);
}

/** What a building does with the spot `p`, as the plate's headline with its icon, and the number in it alone. */
function doesAt(eco: Economy, def: BuildingDef, p: SpotPreview): { text: string; value: string; icon: string } | null {
  const out = mainOutput(def);
  if (p.terms && coinBase(def) > 0) {
    const value = small(p.coins);
    return { text: t('preview.earns', { value }), value, icon: 'coin' };
  }
  if (p.terms && out && p.makes) {
    const value = small(p.makes.amount);
    const key = def.grow ? 'preview.grows' : def.recipe?.takes ? 'preview.makes.up' : 'preview.makes';
    const material = materialNamed(out.material, value);
    return { text: t(key, { value, material }), value, icon: MATERIAL_DEFS[out.material].icon };
  }
  const serving = servedNeeds(eco, def);
  if (serving.length && p.reach) {
    const homes = fmt(p.reach.homes);
    const key = p.reach.homes === 1 ? 'preview.serves.one' : 'preview.serves';
    const icon = needDef(def.serves?.needs[0] ?? '')?.icon ?? 'civic';
    return { text: t(key, { needs: listOf(serving), homes }), value: homes, icon };
  }
  if (def.beauty) {
    const count = fmt(p.pretty);
    return {
      text: t(p.pretty === 1 ? 'preview.pretty.one' : 'preview.pretty', { count }),
      value: count,
      icon: 'decor',
    };
  }
  return null;
}

/**
 * The plate beside the ghost, or null when there is nothing to say: a building whose spot changes nothing (a Wind
 * Turbine), or a spot taken by something else, where the red ghost says it all. Off its land or on water, it says
 * why it cannot go there.
 */
export function previewModel(city: City, spot: GhostSpot): PreviewModel | null {
  if (spot.problem === 'blocked') return null;
  if (spot.problem)
    return { headline: t(`problem.${spot.problem}`), icon: 'alert', problem: true, now: '', lines: [], needs: null };
  const eco = city.economy;
  const def = BUILDINGS[spot.def] as BuildingDef;
  const p = eco.preview(spot.def, spot.tx, spot.ty, spot.moving);
  const does = doesAt(eco, def, p);
  const lines: PreviewLine[] = [];
  const terms = p.terms;
  if (terms) {
    terms.synergies.forEach((s, i) => {
      const syn = def.synergies?.[i];
      if (s.count > 0)
        lines.push({
          text: t('card.spot.synergy', { things: thingsOf(s.from, s.count), value: pct(s.bonus) }),
          good: true,
        });
      else if (syn)
        lines.push({
          text: t('preview.hint.synergy', { things: named(`tag.${syn.from}`), radius: syn.radius, cap: pct(syn.cap) }),
          good: false,
        });
    });
    if (capped(terms)) lines.push({ text: t('preview.capped', { cap: pct(ECONOMY.synergy.cap) }), good: false });
    const road = bestRoad(eco);
    if (terms.road > 0) lines.push({ text: t('preview.road', { value: pct(terms.road) }), good: true });
    else if (road > 0) lines.push({ text: t('preview.hint.road', { value: pct(road) }), good: false });
    const c = def.customers;
    if (c && terms.customers > 0)
      lines.push({ text: t('preview.customers', { value: pct(terms.customers) }), good: true });
    else if (c) lines.push({ text: t('preview.hint.customers', { radius: c.radius, cap: pct(c.cap) }), good: false });
    if (terms.beauty > 0) lines.push({ text: t('preview.beauty', { value: pct(terms.beauty) }), good: true });
  }
  // A building that serves needs reaches its citizens; one that earns as well keeps its Beauty as a line.
  if (p.reach && does && !terms && servedNeeds(eco, def).length)
    lines.push({
      text: t('preview.reach', { citizens: fmt(p.reach.citizens), radius: def.serves?.radius ?? 0 }),
      good: p.reach.citizens > 0,
    });
  if (def.beauty && does?.icon !== 'decor') {
    const key = p.pretty === 1 ? 'preview.pretty.one' : 'preview.pretty';
    lines.push({ text: t(key, { count: fmt(p.pretty) }), good: p.pretty > 0 });
  }
  if (p.boosts > 0)
    lines.push({
      text: t(p.boosts === 1 ? 'preview.boosts.one' : 'preview.boosts', { count: fmt(p.boosts) }),
      good: true,
    });
  else if (def.tags?.length) {
    // Those that would count it, if any are open, with how far they look.
    const users = BUILDINGS.filter(
      (b) => b.rank <= eco.rank && b.cost && b.synergies?.some((s) => def.tags?.includes(s.from)),
    );
    const first = users[0];
    if (first) {
      const radius = Math.max(
        ...(first.synergies ?? []).filter((s) => def.tags?.includes(s.from)).map((s) => s.radius),
      );
      lines.push({ text: t('preview.hint.boosts', { names: buildingsNamed(first, 2), radius }), good: false });
    }
  }
  const home = def.home && p.home ? needsWith(eco, p.home.bits, p.home.value) : null;
  if (!does && !lines.length && !home) return null;
  let now = '';
  const e = city.world.entities;
  if (does && spot.moving >= 0) {
    const was = doesAt(
      eco,
      def,
      eco.preview(spot.def, e.x[spot.moving] as number, e.y[spot.moving] as number, spot.moving),
    );
    if (was) now = t('preview.now', { value: was.value });
  }
  return {
    headline: does?.text ?? '',
    icon: does?.icon ?? 'info',
    problem: false,
    now,
    lines,
    needs: home,
  };
}
