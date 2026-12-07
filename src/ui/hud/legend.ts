// The legend of the overlay that is on (docs/UI_UX.md section 5): its name, what it shows, and a line for each of its
// colours with a swatch of the colour as it lies over the city, and how many there are where the economy keeps the
// count. The Needs overlay's legend also chooses its need. Like the rest of the HUD it reads the economy's totals,
// never the buildings themselves.
import { BUILDINGS } from '../../data/buildings';
import { COVER_NEEDS, type NeedDef } from '../../data/needs';
import { t } from '../../data/strings';
import type { LensTint } from '../../render/lens';
import type { City } from '../../sim/city';
import { fmt, named, small } from '../fmt';
import {
  BEAUTY_STEPS,
  BEAUTY_TINTS,
  needTints,
  type OverlayKind,
  overlayNeeds,
  POWER_TINTS,
  PRODUCTIVITY_STEPS,
  PRODUCTIVITY_TINTS,
  SYNERGY_TINTS,
} from '../lenses';

/** The icon of each overlay's button. */
export const OVERLAY_ICONS: Readonly<Record<OverlayKind, string>> = {
  needs: 'heart',
  synergy: 'link',
  beauty: 'decor',
  power: 'bolt',
  productivity: 'chart',
};

/** A swatch: a tint of the overlay as it lies over a building, or over the ground with its edge, if it has one. */
export interface Swatch {
  readonly tint: LensTint;
  readonly ground: boolean;
  readonly edge?: LensTint;
}

export interface LegendLine {
  /** The colour's swatch, or null for a line with an icon: what the overlay shows in its own colours. */
  readonly swatch: Swatch | null;
  readonly icon: string | null;
  readonly text: string;
  /** How many, where the economy keeps the count; '' otherwise. */
  readonly count: string;
}

export interface LegendNeed {
  readonly id: string;
  readonly icon: string;
  readonly name: string;
  readonly on: boolean;
}

export interface LegendModel {
  readonly kind: OverlayKind;
  readonly icon: string;
  readonly title: string;
  readonly about: string;
  /** The needs the Needs overlay can show, the one it shows marked; empty for the other overlays. */
  readonly needs: readonly LegendNeed[];
  readonly lines: readonly LegendLine[];
  /** A sentence under the lines, or ''. */
  readonly note: string;
}

const HOMES = BUILDINGS.flatMap((d, i) => (d.home ? [i] : []));

const line = (tint: LensTint, text: string, count = '', ground = false, edge?: LensTint): LegendLine => ({
  swatch: { tint, ground, ...(edge ? { edge } : {}) },
  icon: null,
  text,
  count,
});

/** "+10%" for a Beauty bonus of 0.1. */
const plus = (v: number): string => t('legend.percent', { value: Math.round(v * 100) });
/** "×1.25". */
const times = (v: number): string => t('legend.times', { value: small(v) });

/** Lines for the steps of a scale, one per tint: "+2% to +10%" and so on, the last "+30% or more". */
function steps(
  tints: readonly LensTint[],
  bounds: readonly number[],
  label: (v: number) => string,
  ground: boolean,
): LegendLine[] {
  return bounds.map((b, i) => {
    const next = bounds[i + 1];
    const text =
      next === undefined
        ? t('legend.step.top', { from: label(b) })
        : t('legend.step', { from: label(b), to: label(next) });
    return line(tints[i] as LensTint, text, '', ground);
  });
}

/** The legend of an overlay, for the need `needId` if it is the Needs overlay. */
export function legendModel(city: City, kind: OverlayKind, needId: string): LegendModel {
  const eco = city.economy;
  const base = {
    kind,
    icon: OVERLAY_ICONS[kind],
    title: t(`overlay.${kind}`),
    needs: [] as LegendNeed[],
    note: '',
  };
  switch (kind) {
    case 'needs': {
      const open = overlayNeeds(city);
      const need = open.find((n) => n.id === needId) ?? (open[0] as NeedDef | undefined);
      if (!need) return { ...base, about: t('legend.needs.none'), lines: [] };
      const name = named(`need.${need.id}`);
      const k = COVER_NEEDS.indexOf(need);
      const homes = HOMES.reduce((sum, d) => sum + (eco.count[d] as number), 0);
      const covered = Math.min(homes, eco.coveredHomes[k] as number);
      const tints = needTints(need);
      return {
        ...base,
        about: t('overlay.needs.about', { need: name }),
        needs: open.map((n) => ({ id: n.id, icon: n.icon, name: named(`need.${n.id}`), on: n === need })),
        lines: [
          line(tints[0] as LensTint, t('legend.needs.with', { need: name }), fmt(covered)),
          line(tints[1] as LensTint, t('legend.needs.without'), fmt(homes - covered)),
          { swatch: null, icon: need.icon, text: t('legend.needs.brings', { need: name }), count: '' },
          line(tints[3] as LensTint, t('legend.needs.reach'), '', true, tints[4]),
        ],
      };
    }
    case 'synergy':
      return {
        ...base,
        about: t('overlay.synergy.about'),
        lines: [
          line(SYNERGY_TINTS[0] as LensTint, t('legend.synergy.gets')),
          line(SYNERGY_TINTS[1] as LensTint, t('legend.synergy.could')),
          line(SYNERGY_TINTS[2] as LensTint, t('legend.synergy.gives')),
        ],
        note: t('legend.synergy.lines'),
      };
    case 'beauty':
      return {
        ...base,
        about: t('overlay.beauty.about'),
        lines: [
          ...steps(BEAUTY_TINTS, BEAUTY_STEPS, plus, true),
          { swatch: null, icon: 'decor', text: t('legend.beauty.decor'), count: '' },
        ],
      };
    case 'power': {
      const p = eco.power();
      const short = p.share < 1;
      const users = BUILDINGS.reduce((sum, d, i) => sum + (d.power?.use ? (eco.count[i] as number) : 0), 0);
      const makers = BUILDINGS.reduce((sum, d, i) => sum + (d.power?.supply ? (eco.count[i] as number) : 0), 0);
      return {
        ...base,
        about: t('overlay.power.about'),
        lines: [
          line(
            POWER_TINTS[short ? 1 : 0] as LensTint,
            t(short ? 'legend.power.short' : 'legend.power.uses'),
            fmt(users),
          ),
          line(POWER_TINTS[2] as LensTint, t('legend.power.makes'), fmt(makers)),
        ],
        note:
          p.demand > 0
            ? t('legend.power.note', {
                supply: fmt(p.supply),
                demand: fmt(p.demand),
                factor: small(1 + p.share),
              })
            : t('legend.power.idle'),
      };
    }
    case 'productivity':
      return {
        ...base,
        about: t('overlay.productivity.about'),
        lines: [
          line(PRODUCTIVITY_TINTS[0] as LensTint, t('legend.productivity.none')),
          line(
            PRODUCTIVITY_TINTS[1] as LensTint,
            t('legend.step', { from: times(1), to: times(PRODUCTIVITY_STEPS[0]) }),
          ),
          ...steps(PRODUCTIVITY_TINTS.slice(2), PRODUCTIVITY_STEPS, times, false),
        ],
      };
  }
}
