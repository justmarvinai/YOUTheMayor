// The City Ledger (docs/GDD.md section 6.11, docs/UI_UX.md section 3): one line for each material the city has,
// makes or uses, with what flows through it a second, in green while there is enough and in amber while there is
// not. An amber line says what to build: it follows the chain down while the buildings that make the material are
// short of what they take themselves, so it names the first thing that is missing ("Short of Wood to make it: build
// 2 more Lumber Camps"), and works out how many would cover the gap. It reads the economy's totals per material and
// per building type, never the buildings themselves.
import { BUILDINGS, type BuildingDef } from '../../data/buildings';
import { MATERIAL_DEFS, MATERIALS, type MaterialId } from '../../data/materials';
import { EATEN_NEEDS } from '../../data/needs';
import { hasText, t } from '../../data/strings';
import type { Economy } from '../../sim/economy';
import { fmt, named, pct, perSecond, small } from '../fmt';
import { duration, rankName } from './model';

export interface LedgerLine {
  readonly id: MaterialId;
  /** The name of its `icon.*` sprite. */
  readonly icon: string;
  readonly name: string;
  readonly amount: string;
  /** Its room in the stockpile, or '' while the stockpile has no limit. */
  readonly room: string;
  /** How full its room is, 0 to 1, or null. */
  readonly fill: number | null;
  /** A second: made, used, and made less used with its sign. */
  readonly made: string;
  readonly used: string;
  readonly net: string;
  /** Whether more is made than used (or as much), for the colour of the net. */
  readonly gaining: boolean;
  /** Amber: the buildings that use it want more than there is. */
  readonly short: boolean;
  /** One line under it: what to build when it is short, else how it stands. */
  readonly hint: string;
  /** What the citizens want of it a second, as a sentence, or '' while they want none. */
  readonly eaten: string;
}

/** The city's power in the Ledger, from Town: one number for the whole city, not a material. */
export interface LedgerPower {
  readonly supply: string;
  readonly demand: string;
  /** How much of the demand the supply covers, as "60% covered". */
  readonly amount: string;
  /** Supply less demand, with its sign. */
  readonly net: string;
  readonly short: boolean;
  readonly hint: string;
}

export interface LedgerModel {
  /** The city's power, or null before the grid opens. */
  readonly power: LedgerPower | null;
  readonly lines: readonly LedgerLine[];
  /** Coins a second from the surplus that is sold, or '' while nothing is sold. */
  readonly sales: string;
  /** How many lines are amber: the badge on the Ledger's button. */
  readonly short: number;
}

/** For each material, the types whose recipe gives it, in the order of BUILDINGS. */
const MAKERS = Object.fromEntries(
  MATERIALS.map((m) => [m, BUILDINGS.flatMap((d, i) => ((d.recipe?.gives[m] ?? 0) > 0 ? [i] : []))]),
) as Record<MaterialId, number[]>;

/** The name of a building type for a count: "1 more Sawmill", "2 more Sawmills". */
export function buildingsNamed(def: BuildingDef, count: number): string {
  const many = `building.${def.id}.many`;
  return count !== 1 && hasText(many) ? t(many) : named(`building.${def.id}`);
}

/** `grid`: whether the power grid is open in this city (from Town). */
export function ledgerModel(eco: Economy, grid = false): LedgerModel {
  const lines: LedgerLine[] = [];
  const flows = eco.stockpile.flows;
  MATERIALS.forEach((id, i) => {
    const have = eco.stockpile.get(id);
    if (!have.gt(0) && !eco.touches(id)) return;
    const flow = flows[i] as (typeof flows)[number];
    const room = eco.roomFor(id);
    const short = eco.supplied(id) < 1;
    const net = flow.made.minus(flow.used);
    // The citizens' meals: how much, and whether going short of it makes them hungry.
    const need = EATEN_NEEDS.find((n) => n.eats?.material === id && eco.needOpen(n));
    const eats = need ? eco.eaten(need) : null;
    let hint = short ? shortHint(eco, id) : standing(eco, id, i);
    if (short && need?.eats?.hurts && eco.supplyShare(need) < 1) hint = t('ledger.hungry', { hint });
    lines.push({
      id,
      icon: MATERIAL_DEFS[id].icon,
      name: named(`material.${id}`),
      amount: fmt(have),
      room: room ? fmt(room) : '',
      fill: room ? Math.min(1, have.div(room).toNumber()) : null,
      made: perSecond(flow.made),
      used: perSecond(flow.used),
      net: net.lt(0) ? t('number.loss', { value: perSecond(net.neg()) }) : t('number.gain', { value: perSecond(net) }),
      gaining: !net.lt(0),
      short,
      hint,
      eaten: eats?.gt(0) ? t('ledger.eaten', { amount: perSecond(eats) }) : '',
    });
  });
  const sales = eco.stockpile.sales;
  const power = grid ? powerLine(eco) : null;
  return {
    power,
    lines,
    sales: sales.gt(0) ? t('ledger.sales', { coins: small(sales) }) : '',
    short: lines.filter((l) => l.short).length + (power?.short ? 1 : 0),
  };
}

function powerLine(eco: Economy): LedgerPower {
  const p = eco.power();
  const short = p.demand > 0 && p.share < 1;
  const net = p.supply - p.demand;
  let hint = t('ledger.power.idle');
  if (p.brownout > 0) hint = t('ledger.power.brownout', { hint: powerHint(eco) });
  else if (short) hint = powerHint(eco);
  else if (p.demand > 0) hint = t('ledger.power.good');
  return {
    supply: fmt(p.supply),
    demand: fmt(p.demand),
    amount: t('ledger.power.amount', { share: pct(p.share) }),
    net: net < 0 ? t('number.loss', { value: fmt(-net) }) : t('number.gain', { value: fmt(net) }),
    short,
    hint,
  };
}

/** The power plants a city could build now, in the order of BUILDINGS. */
const PLANTS = BUILDINGS.flatMap((d, i) => (d.power?.supply && d.cost ? [i] : []));

/** What to build while the power is short: the open plant the city owns most of, and how many would cover the gap. */
export function powerHint(eco: Economy): string {
  const open = PLANTS.filter((d) => (BUILDINGS[d] as BuildingDef).rank <= eco.rank);
  if (!open.length) return t('ledger.hint.none');
  const pick = open.reduce((a, b) => ((eco.count[b] as number) > (eco.count[a] as number) ? b : a));
  const def = BUILDINGS[pick] as BuildingDef;
  const p = eco.power();
  const each = eco.typeFactor(pick).toNumber() * (def.power?.supply ?? 0);
  const count = each > 0 ? Math.max(1, Math.ceil((p.demand - p.supply) / each)) : 1;
  return t(eco.count[pick] ? 'ledger.hint.build' : 'ledger.hint.first', { count, name: buildingsNamed(def, count) });
}

/** How a material that is not short stands: sold because it is full, running down, or simply enough. */
function standing(eco: Economy, id: MaterialId, i: number): string {
  const flow = eco.stockpile.flows[i] as (typeof eco.stockpile.flows)[number];
  if (flow.sold.gt(0)) return t('ledger.note.full', { coins: small(flow.sold.times(eco.salePrice(id))) });
  const drain = flow.used.minus(flow.made);
  if (drain.gt(0)) {
    const seconds = eco.stockpile.get(id).div(drain).toNumber();
    return seconds < 60
      ? t('ledger.note.soon')
      : t('ledger.note.lasts', { time: duration(Math.min(seconds, 1e9) * 1000) });
  }
  if (flow.used.gt(0)) return t('ledger.note.good');
  return t('ledger.note.idle');
}

/** What to build for a material that is short. */
export function shortHint(eco: Economy, id: MaterialId): string {
  // Go down the chain while the buildings that make it run slow for want of what they take.
  let root = id;
  const seen = new Set<MaterialId>([id]);
  for (;;) {
    let next: MaterialId | null = null;
    let worst = 1;
    for (const d of MAKERS[root]) {
      if (!eco.count[d] || eco.paceOf(d) >= 1) continue;
      for (const k of Object.keys(BUILDINGS[d]?.recipe?.takes ?? {}) as MaterialId[]) {
        const s = eco.supplied(k);
        if (s < worst) {
          worst = s;
          next = k;
        }
      }
    }
    if (!next || seen.has(next)) break;
    seen.add(next);
    root = next;
  }
  const makers = MAKERS[root].filter((d) => (BUILDINGS[d] as BuildingDef).cost);
  if (!makers.length) return t('ledger.hint.none');
  const open = makers.filter((d) => (BUILDINGS[d] as BuildingDef).rank <= eco.rank);
  if (!open.length) {
    const first = BUILDINGS[
      makers.reduce((a, b) => ((BUILDINGS[b] as BuildingDef).rank < (BUILDINGS[a] as BuildingDef).rank ? b : a))
    ] as BuildingDef;
    return t('ledger.hint.opens', { names: buildingsNamed(first, 2), rank: rankName(first.rank) });
  }
  // The type the city has most of: the player knows it, and its spots tell what one more is likely to make.
  const pick = open.reduce((a, b) => ((eco.count[b] as number) > (eco.count[a] as number) ? b : a));
  const def = BUILDINGS[pick] as BuildingDef;
  const n = eco.count[pick] as number;
  const local = n > 0 ? (eco.sumLocal[pick] as number) / n : 1;
  const each = eco
    .typeFactor(pick)
    .times(eco.globalFactor())
    .times(local * eco.powerFactor(pick) * (def.recipe?.gives[root] ?? 0));
  const made = eco.stockpile.flows[MATERIALS.indexOf(root)]?.made;
  const gap = made ? eco.demand(root).minus(made) : eco.demand(root);
  const count = each.gt(0) ? Math.max(1, Math.ceil(gap.div(each).toNumber())) : 1;
  const name = buildingsNamed(def, count);
  // "More" only where the city has some already.
  if (root === id) return t(n > 0 ? 'ledger.hint.build' : 'ledger.hint.first', { count, name });
  return t(n > 0 ? 'ledger.hint.input' : 'ledger.hint.input.first', { input: named(`material.${root}`), count, name });
}
