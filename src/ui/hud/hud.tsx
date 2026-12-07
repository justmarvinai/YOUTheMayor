// The HUD (docs/UI_UX.md section 3) in its game look of milestone M6: the city's plate at the top left (the medal
// of its rank, its name on a ribbon, the next City Rank under them), the numbers on their plates at the top, the
// build bar with its tabs, tools and picture cards at the bottom, the panel buttons with their badges at the bottom
// right, the status line, the card of the selected building, the plate beside the ghost, the upgrades panel, the
// City Ledger, the banner of a new rank and the "Welcome back" panel. Preact lays out the plain data that ./model.ts
// works out a few times a second; the frame loop only moves the card and the plate.
import { signal } from '@preact/signals';
import { type ComponentChildren, render } from 'preact';
import type { Art } from '../../art/registry';
import type { Decimal } from '../../core/decimal';
import { BUILDINGS, DECOR_GROUPS, type DecorGroup } from '../../data/buildings';
import { ECONOMY } from '../../data/economy';
import { COVER_NEEDS, needDef } from '../../data/needs';
import { hasText, type StringKey, t } from '../../data/strings';
import type { City } from '../../sim/city';
import type { AwayEarnings, EconomyEvent } from '../../sim/economy';
import { fmt, materialNamed, named } from '../fmt';
import { OVERLAYS } from '../lenses';
import { UI_SCALE } from '../theme';
import { logo } from '../title';
import type { GhostSpot, Tone, Tools } from '../tools';
import { type LedgerModel, ledgerModel, powerHint, shortHint } from './ledger';
import { type LegendModel, legendModel, OVERLAY_ICONS, type Swatch } from './legend';
import {
  type CardModel,
  cardModel,
  type EvolveModel,
  type Goal,
  type HudModel,
  hudModel,
  type NeedsModel,
  type PreviewModel,
  previewModel,
  type RankBanner,
  rankBanner,
  rankName,
  type Slot,
  type Tab,
  upgradeName,
  type WelcomeBack,
  welcomeBack,
} from './model';
import { swatch, swatchKey } from './swatch';

/** How long news of something done, or of a problem, stays before the hint comes back, in milliseconds. */
const NEWS_MS = 3500;
/** Width of one progress-bar segment in CSS pixels: 6 art pixels. */
const SEGMENT = 6 * UI_SCALE;
/** Segments in the rank bar. */
const RANK_SEGMENTS = 20;
/** Space kept free around the card, in CSS pixels. */
const MARGIN = 8;
const CARD_GAP = 12;
/** How long a slot shines when its item becomes affordable, and how long the banner of a new rank stays. */
const SHINE_MS = 900;
const BANNER_MS = 12_000;
/** How long the "Welcome back" panel stays, unless it is closed sooner. */
const WELCOME_MS = 30_000;

/** The icon of each tab of the build bar. */
const TAB_ICONS: Record<Tab, string> = {
  roads: 'road',
  home: 'home',
  shop: 'shop',
  industry: 'industry',
  civic: 'civic',
  power: 'bolt',
  decor: 'decor',
};
/** The icon of the status line for each kind of message. */
const TONE_ICONS: Record<Tone, string> = { hint: 'info', done: 'check', problem: 'alert' };

/** A rectangle on screen in CSS pixels. */
export interface ScreenBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface HudHost {
  city(): City;
  readonly tools: Tools;
  readonly art: Art;
  /** Coins on their way to the counter, which it does not show yet. */
  held(): Decimal;
  /** A panel of the HUD opens: others close. */
  opening(): void;
}

/** The panels the HUD opens over the city. */
export type HudPanel = 'upgrades' | 'ledger';

export class Hud {
  /** Lies over the city; only its panels take the pointer. */
  readonly element: HTMLElement;
  private readonly host: HudHost;
  private readonly model = signal<HudModel | null>(null);
  private readonly card = signal<CardModel | null>(null);
  /** The plate beside the ghost: what the building in hand would do where the ghost is. */
  private readonly preview = signal<PreviewModel | null>(null);
  private readonly status = signal<{ text: string; tone: Tone }>({ text: '', tone: 'hint' });
  private readonly tab = signal<Tab>('home');
  /** The sub-category shown on the Decor tab. */
  private readonly group = signal<DecorGroup | 'all'>('all');
  private readonly panel = signal<HudPanel | null>(null);
  /** What the City Ledger shows, worked out while it is open. */
  private readonly ledger = signal<LedgerModel | null>(null);
  /** The legend of the overlay that is on, or null. */
  private readonly legend = signal<LegendModel | null>(null);
  private readonly banner = signal<RankBanner | null>(null);
  private readonly welcome = signal<WelcomeBack | null>(null);
  private readonly urls = new Map<string, string>();
  /** The city's name in gold letters, for its ribbon, made once per name. */
  private nameArt: { name: string; url: string; w: number; h: number } | null = null;
  /** Whether each slot's item was affordable at the last refresh, and until when a slot shines. */
  private readonly afford = new Map<string, boolean>();
  private readonly shine = new Map<string, number>();
  private bannerTimer = 0;
  private welcomeTimer = 0;
  private coinEl: HTMLElement | null = null;
  private hint = '';
  private timer = 0;
  private cardEl: HTMLElement | null = null;
  /** Where the card was put last, so that a still card costs no style changes. */
  private cardAt = '';
  /** The spot the plate beside the ghost speaks of, and its key: the plate is worked out again when it changes. */
  private spot: GhostSpot | null = null;
  private spotKey = '';
  private previewEl: HTMLElement | null = null;
  private previewAt = '';
  private plateEl: HTMLElement | null = null;
  private topEl: HTMLElement | null = null;
  private bottomEl: HTMLElement | null = null;
  private lensesEl: HTMLElement | null = null;
  /**
   * The free band between the top of the HUD and the build bar, and what hangs from the top right into it (the
   * overlays' buttons and legend): its left edge and its bottom. Measured when the HUD is refreshed.
   */
  private band = { top: MARGIN, bottom: 10_000, hang: { left: 10_000, bottom: -10_000 } };
  /** Where the city's plate ends, in CSS pixels, as last handed to the style sheet. */
  private plateLow = -1;

  constructor(host: HudHost) {
    this.host = host;
    this.element = document.createElement('div');
    this.element.className = 'hud';
    render(<this.View />, this.element);
  }

  /** Work out everything shown again. */
  refresh(): void {
    const city = this.host.city();
    const tools = this.host.tools;
    const m = hudModel(city, tools.tool, tools.history.size > 0, this.host.held());
    // An item the city could not pay for before shines once when it can (docs/UI_UX.md section 6).
    const now = performance.now();
    for (const g of m.tabs)
      for (const s of g.slots) {
        if (this.afford.get(s.key) === false && s.affordable) this.shine.set(s.key, now + SHINE_MS);
        this.afford.set(s.key, s.affordable);
      }
    this.model.value = m;
    this.ledger.value = this.panel.value === 'ledger' ? ledgerModel(city.economy, m.power !== null) : null;
    const id = tools.selected;
    this.card.value = id >= 0 && tools.holding < 0 ? cardModel(city, id) : null;
    this.preview.value = this.spot ? previewModel(city, this.spot) : null;
    this.legend.value = m.overlays && tools.overlay ? legendModel(city, tools.overlay, tools.shownNeed) : null;
    const vh = this.element.clientHeight;
    const below = (e: HTMLElement | null): number => (e ? e.getBoundingClientRect().bottom + MARGIN : MARGIN);
    const hang = this.lensesEl?.getBoundingClientRect();
    this.band = {
      top: Math.max(below(this.plateEl), below(this.topEl)),
      bottom: this.bottomEl ? this.bottomEl.getBoundingClientRect().top - MARGIN : vh - MARGIN,
      hang: hang?.width
        ? { left: hang.left - MARGIN, bottom: hang.bottom + MARGIN }
        : { left: 10_000, bottom: -10_000 },
    };
    // The banner of a new rank and the Welcome back panel come in under the plate, which they would cover on a
    // narrow screen. The style sheet reads where it ends; it is set only when it moves, to cost no style changes.
    const low = Math.round(below(this.plateEl));
    if (low !== this.plateLow) {
      this.plateLow = low;
      this.element.style.setProperty('--plate-low', `${low}px`);
    }
  }

  /** A line for the status bar. A hint stays; news and problems give way to the hint again after a while. */
  say(text: string, tone: Tone): void {
    window.clearTimeout(this.timer);
    if (tone === 'hint') this.hint = text;
    else this.timer = window.setTimeout(() => (this.status.value = { text: this.hint, tone: 'hint' }), NEWS_MS);
    this.status.value = { text, tone };
  }

  /**
   * Put the card beside the selected building, whose footprint is `box` on screen, or hide it when the building
   * is not on screen. Runs every frame, so it only moves the card and never lays out the HUD again.
   */
  placeCard(box: ScreenBox | null): void {
    this.cardAt = this.beside(this.cardEl, box, this.cardAt);
  }

  /**
   * Put the plate beside the ghost: what the building in hand would do at `spot`, whose footprint is `box` on
   * screen. Runs every frame; the plate is worked out again only when the ghost goes to another tile (or becomes
   * placeable there, or not), and with the rest of the HUD.
   */
  placePreview(spot: GhostSpot | null, box: ScreenBox | null): void {
    const key = spot ? `${spot.def},${spot.tx},${spot.ty},${spot.moving},${spot.problem}` : '';
    if (key !== this.spotKey) {
      this.spotKey = key;
      this.spot = spot;
      this.preview.value = spot ? previewModel(this.host.city(), spot) : null;
    }
    this.previewAt = this.beside(this.previewEl, box, this.previewAt);
  }

  /**
   * Put `el` beside `box`: to its right, else to its left, else as far to the side as the screen allows, and in
   * the band between the top of the HUD and the build bar; hidden when `box` is not on screen. `at` is where it was
   * put last, so that a still element costs no style changes; returns where it is now.
   */
  private beside(el: HTMLElement | null, box: ScreenBox | null, at: string): string {
    if (!el) return at;
    const vw = this.element.clientWidth;
    const vh = this.element.clientHeight;
    if (!box || box.x1 < 0 || box.y1 < 0 || box.x0 > vw || box.y0 > vh) {
      if (at !== 'hidden') el.style.visibility = 'hidden';
      return 'hidden';
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const y = Math.max(this.band.top, Math.min(this.band.bottom - h, (box.y0 + box.y1) / 2 - h / 2));
    // Beside the overlays' buttons and legend, the band ends at their left.
    const right = y < this.band.hang.bottom ? Math.min(vw - MARGIN, this.band.hang.left) : vw - MARGIN;
    let x = box.x1 + CARD_GAP;
    if (x + w > right) x = box.x0 - CARD_GAP - w;
    x = Math.max(MARGIN, Math.min(right - w, x));
    const now = `${Math.round(x)},${Math.round(y)}`;
    if (now === at) return at;
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    el.style.visibility = 'visible';
    return now;
  }

  /** Tell in the status line what the economy did. */
  news(city: City, e: EconomyEvent): void {
    if (e.kind === 'harvest') {
      const amount = fmt(e.amount, 'rate');
      this.say(t('done.harvest', { amount, material: materialNamed(e.material, amount) }), 'done');
    } else if (e.kind === 'milestone') {
      const def = BUILDINGS[e.def] as (typeof BUILDINGS)[number];
      const name = named(`building.${def.id}`);
      this.say(t(def.recipe ? 'news.milestone.makes' : 'news.milestone', { name, count: e.count }), 'done');
    } else if (e.kind === 'rank') this.say(t('news.rank', { city: city.name, rank: rankName(e.rank) }), 'done');
    else if (e.kind === 'upgrade') this.say(t('news.upgrade', { name: upgradeName(e.upgrade) }), 'done');
    else if (e.kind === 'reached') {
      const need = COVER_NEEDS.find((_, k) => e.needs & (1 << k));
      const count = e.homes.length;
      if (need)
        this.say(
          t(count === 1 ? 'news.reached.one' : 'news.reached', { need: named(`need.${need.id}`), count: fmt(count) }),
          'done',
        );
    } else if (e.kind === 'evolve') {
      const to = BUILDINGS[e.to] as (typeof BUILDINGS)[number];
      const gain = (to.home?.citizens ?? 0) - ((BUILDINGS[e.from] as (typeof BUILDINGS)[number]).home?.citizens ?? 0);
      this.say(t('done.evolve', { name: named(`building.${to.id}`), citizens: fmt(gain) }), 'done');
    } else if (e.kind === 'brownout')
      this.say(
        e.on ? t('news.brownout', { hint: powerHint(city.economy) }) : t('news.brownout.over'),
        e.on ? 'problem' : 'done',
      );
    else if (e.kind === 'short') {
      // The citizens went short of a need that hurts (Food), or have enough again.
      const m = needDef(e.need)?.eats?.material;
      const key = `news.short.${e.need}`;
      if (!m || !hasText(key)) return;
      this.say(
        e.on ? t(key as StringKey, { hint: shortHint(city.economy, m) }) : t(`${key}.over` as StringKey),
        e.on ? 'problem' : 'done',
      );
    }
  }

  /** Show the banner of a new City Rank for a while. */
  celebrate(rank: number): void {
    this.banner.value = rankBanner(this.host.city(), rank);
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => (this.banner.value = null), BANNER_MS);
  }

  /** Open a panel, or close it if it is open. A panel that is not on offer yet does not open. */
  togglePanel(panel: HudPanel): void {
    if (this.panel.value === panel) {
      this.panel.value = null;
      return;
    }
    if (panel === 'upgrades' && !this.model.value?.upgradesShown) return;
    if (panel === 'ledger' && !this.model.value?.ledgerShown) return;
    this.host.opening();
    // One panel at a time (docs/UI_UX.md section 1): an overlay's legend is one too, so it goes with its overlay.
    this.host.tools.setOverlay(null);
    this.panel.value = panel;
    if (panel === 'ledger') this.ledger.value = ledgerModel(this.host.city().economy, !!this.model.value?.power);
  }

  /** Show what time away brought, for a while. */
  welcomeBack(city: City, away: AwayEarnings): void {
    this.welcome.value = welcomeBack(city, away);
    window.clearTimeout(this.welcomeTimer);
    this.welcomeTimer = window.setTimeout(() => (this.welcome.value = null), WELCOME_MS);
  }

  /** Close the open panel, else the "Welcome back" panel, else the banner of a new rank. False if none is open. */
  closePanel(): boolean {
    if (this.panel.value) this.panel.value = null;
    else if (this.welcome.value) this.welcome.value = null;
    else if (this.banner.value) this.banner.value = null;
    else return false;
    return true;
  }

  get openPanel(): HudPanel | null {
    return this.panel.value;
  }

  /** The band of the window between the top of the HUD and the build bar, in CSS pixels, as at the last refresh. */
  get free(): { readonly top: number; readonly bottom: number } {
    return this.band;
  }

  /** The overlay legend's swatch as a data URL at the interface's pixel size, made once. */
  private swatchUrl(s: Swatch): string {
    const key = `swatch:${swatchKey(s)}`;
    let u = this.urls.get(key);
    if (u === undefined) {
      u = swatch(s).url(UI_SCALE);
      this.urls.set(key, u);
    }
    return u;
  }

  /** The middle of the coin counter in CSS pixels, or null when it is not on screen. */
  counterAt(): [number, number] | null {
    const r = this.coinEl?.getBoundingClientRect();
    return r?.width ? [r.left + r.width / 2, r.top + r.height / 2] : null;
  }

  /** A coin landed: the counter's coin hops one pixel. */
  bump(): void {
    this.coinEl?.animate([{ transform: `translateY(-${UI_SCALE + 1}px)` }, { transform: 'none' }], {
      duration: 120,
      easing: 'steps(1, end)',
    });
  }

  /** A data URL for a sprite by id, at the interface's pixel size or `scale`, made once. */
  private url(id: string, scale = UI_SCALE): string {
    const key = `${id}@${scale}`;
    let u = this.urls.get(key);
    if (u === undefined) {
      u = this.host.art.sprites.get(id)?.p.url(scale) ?? '';
      this.urls.set(key, u);
    }
    return u;
  }

  /** The city's name in the gold letters of the title, one font pixel to a CSS pixel. */
  private cityName(name: string): { url: string; w: number; h: number } {
    if (this.nameArt?.name !== name) {
      const c = logo(name);
      this.nameArt = { name, url: c.toDataURL(), w: c.width, h: c.height };
    }
    return this.nameArt;
  }

  private Icon = ({ name, scale = UI_SCALE, cls }: { name: string; scale?: number; cls?: string }) => {
    const s = this.host.art.sprites.get(`icon.${name}`);
    if (!s) return null;
    return (
      <img
        class={cls ? `icon ${cls}` : 'icon'}
        src={this.url(`icon.${name}`, scale)}
        width={s.p.w * scale}
        height={s.p.h * scale}
        alt=""
      />
    );
  };

  /** A building's miniature at the interface's pixel size, or nothing for an item without one. */
  private Mini = ({ mini, cls }: { mini: string | null; cls: string }) => {
    const s = mini ? this.host.art.sprites.get(`mini.${mini}`) : undefined;
    if (!s) return null;
    return <img class={cls} src={this.url(`mini.${mini}`)} width={s.p.w * UI_SCALE} height={s.p.h * UI_SCALE} alt="" />;
  };

  // ── the layout ─────────────────────────────────────────────────────────────────────────────

  private plateRef = (el: HTMLDivElement | null): void => {
    this.plateEl = el;
  };

  private topRef = (el: HTMLDivElement | null): void => {
    this.topEl = el;
  };

  private bottomRef = (el: HTMLDivElement | null): void => {
    this.bottomEl = el;
  };

  private lensesRef = (el: HTMLDivElement | null): void => {
    this.lensesEl = el;
  };

  private coinRef = (el: HTMLSpanElement | null): void => {
    this.coinEl = el;
  };

  private View = () => {
    const m = this.model.value;
    if (!m) return null;
    return (
      <>
        <div class="hud-plate" ref={this.plateRef}>
          <this.Plate m={m} />
        </div>
        <div class="hud-top" ref={this.topRef}>
          <this.Counters m={m} />
          {this.banner.value ? <this.Banner /> : this.welcome.value ? <this.Welcome /> : null}
        </div>
        <div class="hud-bottom" ref={this.bottomRef}>
          <this.Panels m={m} />
          <this.Status />
          <this.BuildBar m={m} />
        </div>
        <this.Lenses m={m} />
        <this.Card />
        <this.Preview />
      </>
    );
  };

  private Tip = ({
    tip,
    cls = 'stat',
    children,
  }: {
    tip: ComponentChildren;
    cls?: string;
    children: ComponentChildren;
  }) => (
    <div class={`${cls} has-tip`}>
      {children}
      <div class="panel tip">{tip}</div>
    </div>
  );

  /** The medal with the rank's number, the city's name on its ribbon, and the next City Rank under them. */
  private Plate = ({ m }: { m: HudModel }) => {
    const Tip = this.Tip;
    const name = this.cityName(m.city);
    return (
      <>
        <div class="plate-head">
          <Tip cls="medal" tip={t('hud.medal', { rank: m.rank, name: m.rankName, factor: ECONOMY.rankFactor })}>
            <span class="medal-rank">{m.rank}</span>
          </Tip>
          <div class="ribbon" title={m.title}>
            <img class="ribbon-name" src={name.url} width={name.w} height={name.h} alt={m.city} />
          </div>
        </div>
        <this.Goal m={m} />
      </>
    );
  };

  private Goal = ({ m }: { m: HudModel }) => {
    const goal: Goal | null = m.goal;
    const Icon = this.Icon;
    if (!goal)
      return (
        <div class="panel rank">
          <span class="title">{t('hud.rank.now', { rank: m.rankName })}</span>
          <span class="dim">{t('hud.rank.top')}</span>
        </div>
      );
    const filled = Math.floor(goal.progress * RANK_SEGMENTS + 1e-9);
    const claim = (): void => {
      this.host.city().economy.claimRank();
      this.refresh();
    };
    return (
      <div class={`panel rank${goal.ready ? ' gold' : ''}`}>
        <div class="rank-row">
          <span class="title">{t('hud.rank.now', { rank: m.rankName })}</span>
          <span class="dim">{t('hud.rank.goal', { rank: goal.name })}</span>
        </div>
        <span class="bar" style={{ width: `${RANK_SEGMENTS * SEGMENT + 4}px` }}>
          <i style={{ width: `${filled * SEGMENT}px` }} />
        </span>
        <div class="rank-row">
          <span class={`need${goal.citizens.done ? ' good' : ''}`}>
            <Icon name={goal.citizens.done ? 'check' : 'pop'} />
            {t('hud.rank.citizens', { have: goal.citizens.have, need: goal.citizens.need })}
          </span>
          {goal.needs.map((n) => (
            <span key={n.text} class={`need${n.done ? ' good' : ''}`}>
              <Icon name={n.done ? 'check' : 'star'} />
              {n.text}
            </span>
          ))}
        </div>
        {goal.opensShort && (
          <div class="dim rank-opens has-tip">
            {goal.opensShort}
            <div class="panel tip">{goal.opens}</div>
          </div>
        )}
        {goal.ready && (
          <button type="button" class="btn tall gold rank-claim" onClick={claim}>
            <Icon name="star" />
            <span>{t('hud.rank.claim', { rank: goal.name })}</span>
          </button>
        )}
      </div>
    );
  };

  /** Coins with the income, citizens, their happiness, power and the materials, each on its plate. */
  private Counters = ({ m }: { m: HudModel }) => {
    const Icon = this.Icon;
    const Tip = this.Tip;
    return (
      <div class="counters">
        <Tip cls="pill pill-coins" tip={t('hud.coins', { income: m.income })}>
          <span class="pill-coin" ref={this.coinRef}>
            <Icon name="coin" scale={3} />
          </span>
          <span class="display topbar-coins">{m.coins}</span>
          <span class="good topbar-income">{t('number.gain', { value: t('number.rate', { value: m.income }) })}</span>
        </Tip>
        <Tip cls="pill" tip={t('hud.population')}>
          <Icon name="pop" />
          <span class="topbar-count">{m.population}</span>
        </Tip>
        {m.mood && (
          <Tip cls={`pill pill-mood is-${m.mood.face}`} tip={m.mood.tip}>
            <Icon name={m.mood.face} />
            <span class="topbar-count topbar-mood">{m.mood.value}</span>
          </Tip>
        )}
        {m.power && (
          <Tip cls={`pill pill-power${m.ledgerShown ? ' opens' : ''}`} tip={m.power.tip}>
            <button
              type="button"
              class="pill-open"
              aria-label={t('panel.ledger')}
              disabled={!m.ledgerShown}
              onClick={() => this.togglePanel('ledger')}
            >
              <Icon name="bolt" />
              <span class={`topbar-count${m.power.brownout ? ' bad' : m.power.short ? ' accent' : ''}`}>
                {t('hud.power.count', { supply: m.power.supply, demand: m.power.demand })}
              </span>
            </button>
          </Tip>
        )}
        {m.materials.map((x) => (
          <Tip key={x.id} cls={`pill pill-material is-${x.id}${m.ledgerShown ? ' opens' : ''}`} tip={x.tip}>
            <button
              type="button"
              class="pill-open"
              aria-label={t('panel.ledger')}
              disabled={!m.ledgerShown}
              onClick={() => this.togglePanel('ledger')}
            >
              <Icon name={x.icon} />
              <span class={`topbar-count${x.short ? ' accent' : ''}`}>{x.amount}</span>
            </button>
            {x.fill !== null && (
              <span class="pill-fill">
                <i class={x.full ? 'is-full' : ''} style={{ width: `${Math.round(x.fill * 100)}%` }} />
              </span>
            )}
          </Tip>
        ))}
      </div>
    );
  };

  private Status = () => {
    const Icon = this.Icon;
    const status = this.status.value;
    if (!status.text) return null;
    return (
      <div class={`pill status is-${status.tone}`}>
        <Icon name={TONE_ICONS[status.tone]} />
        <span class={`status-text ${status.tone === 'problem' ? 'bad' : status.tone === 'done' ? 'good' : ''}`}>
          {status.text}
        </span>
      </div>
    );
  };

  private BuildBar = ({ m }: { m: HudModel }) => {
    const Icon = this.Icon;
    const tools = this.host.tools;
    const current = m.tabs.find((g) => g.tab === this.tab.value) ?? m.tabs[0];
    // The Decor tab lists its items by sub-category once there is more than one (docs/UI_UX.md section 3).
    const all = current?.slots ?? [];
    const groups = current?.tab === 'decor' ? DECOR_GROUPS.filter((g) => all.some((s) => s.group === g)) : [];
    const group = groups.includes(this.group.value as DecorGroup) ? this.group.value : 'all';
    const slots = group === 'all' ? all : all.filter((s) => s.group === group);
    const tool = (
      label: StringKey,
      icon: string,
      key: string,
      pick: () => void,
      keyName?: StringKey,
      disabled = false,
    ) => (
      <button
        type="button"
        class={`btn tool${m.active === key ? ' gold is-down' : ''}`}
        title={keyName ? t('tool.key', { name: t(label), key: t(keyName) }) : t(label)}
        aria-label={t(label)}
        disabled={disabled}
        onClick={pick}
      >
        <Icon name={icon} />
      </button>
    );
    return (
      <div class="panel buildbar">
        <div class="bar-tabs">
          {m.tabs.map((g) => (
            <button
              type="button"
              key={g.tab}
              class={`btn tab${g.tab === current?.tab ? ' gold is-down' : ''}`}
              onClick={() => (this.tab.value = g.tab)}
            >
              <Icon name={TAB_ICONS[g.tab]} />
              <span>{t(`tab.${g.tab}`)}</span>
            </button>
          ))}
          <span class="bar-tools">
            {tool('tool.bulldoze', 'dozer', 'bulldoze', () => tools.toggle({ kind: 'bulldoze' }), 'key.bulldoze')}
            {tool('tool.move', 'move', 'move', () => tools.toggle({ kind: 'move' }), 'key.move')}
            {m.land && tool('tool.land', 'land', 'land', () => tools.toggle({ kind: 'land' }))}
            {tool('tool.undo', 'undo', '', () => tools.undo(), 'key.undo', !m.canUndo)}
          </span>
        </div>
        {groups.length > 1 && (
          <div class="bar-groups">
            {(['all', ...groups] as const).map((g) => (
              <button
                type="button"
                key={g}
                class={`btn${g === group ? ' gold is-down' : ''}`}
                onClick={() => (this.group.value = g)}
              >
                <span>{t(`decor.group.${g}`)}</span>
              </button>
            ))}
          </div>
        )}
        <div class="bar-slots">
          {slots.map((s) => (
            <this.SlotView key={s.key} s={s} active={m.active === s.key} />
          ))}
        </div>
      </div>
    );
  };

  /** A picture card: the miniature on its patch of turf, how many the city has, the price on a plate under it. */
  private SlotView = ({ s, active }: { s: Slot; active: boolean }) => {
    const Icon = this.Icon;
    const shining = (this.shine.get(s.key) ?? 0) > performance.now();
    return (
      <div class="slot-wrap has-tip">
        <button
          type="button"
          class={`slot${active ? ' is-active' : ''}${shining ? ' shine' : ''}${s.affordable ? '' : ' is-dear'}`}
          aria-label={s.name}
          onClick={() => this.host.tools.toggle(s.tool)}
        >
          {s.mini ? <this.Mini mini={s.mini} cls="slot-art" /> : <span class="slot-art slot-name">{s.name}</span>}
          {s.count > 0 && <span class="slot-count">{fmt(s.count)}</span>}
        </button>
        <span class={`pill slot-price${s.affordable ? '' : ' bad'}`}>
          <Icon name="coin" />
          {s.price}
          {s.materials.map((x) => (
            <span key={x.id} class={`slot-material${x.short ? ' bad' : ''}`}>
              <Icon name={x.icon} />
              {x.amount}
            </span>
          ))}
        </span>
        <div class="panel tip slot-tip">
          <h3>{s.name}</h3>
          {s.about.map((line) => (
            <div key={line}>{line}</div>
          ))}
          {s.count > 0 && <div class="dim">{t('slot.owned', { count: fmt(s.count) })}</div>}
        </div>
      </div>
    );
  };

  /** The buttons of the panels, at the bottom right, and the panel that is open. */
  private Panels = ({ m }: { m: HudModel }) => {
    if (!m.upgradesShown && !m.ledgerShown) return null;
    const Icon = this.Icon;
    const open = this.panel.value;
    const ready = m.upgradesReady > 0;
    return (
      <div class={`hud-panels${m.overlays ? ' by-lenses' : ''}`}>
        {open === 'upgrades' && <this.Upgrades m={m} />}
        {open === 'ledger' && <this.Ledger />}
        {m.ledgerShown && (
          <button
            type="button"
            class={`btn tall panel-btn ledger-btn${open === 'ledger' ? ' is-down' : ''}`}
            title={t('tool.key', { name: t('panel.ledger'), key: t('panel.ledger.key') })}
            onClick={() => this.togglePanel('ledger')}
          >
            <Icon name="ledger" />
            <span>{t('panel.ledger')}</span>
            {m.ledgerShort > 0 && <mark class="badge">{m.ledgerShort}</mark>}
          </button>
        )}
        {m.upgradesShown && (
          <button
            type="button"
            class={`btn tall panel-btn upgrades-btn${ready ? ' gold' : ''}${open === 'upgrades' ? ' is-down' : ''}`}
            title={t('tool.key', { name: t('panel.upgrades'), key: t('panel.upgrades.key') })}
            onClick={() => this.togglePanel('upgrades')}
          >
            <Icon name="up" />
            <span>{t('panel.upgrades')}</span>
            {ready && <mark class="badge">{m.upgradesReady}</mark>}
          </button>
        )}
      </div>
    );
  };

  /**
   * The overlays' buttons, a column at the top right under the Saves and Debug buttons, and the legend of the one
   * that is on to their left (docs/UI_UX.md section 5). One overlay is on at a time; its button is gold and pressed.
   */
  private Lenses = ({ m }: { m: HudModel }) => {
    if (!m.overlays) return null;
    const Icon = this.Icon;
    const tools = this.host.tools;
    const legend = this.legend.value;
    return (
      <div class="hud-lenses" ref={this.lensesRef}>
        {legend && <this.Legend l={legend} />}
        <div class="lens-buttons">
          {OVERLAYS.map((kind) => {
            const on = legend?.kind === kind;
            const name = t(`overlay.${kind}`);
            return (
              <button
                type="button"
                key={kind}
                class={`btn tall tool lens-btn is-${kind}${on ? ' gold is-down' : ''}`}
                title={on ? t('overlay.off', { name }) : t('overlay.tip', { name })}
                aria-label={name}
                aria-pressed={on}
                onClick={() => {
                  tools.toggleOverlay(kind);
                  if (tools.overlay) this.panel.value = null;
                }}
              >
                <Icon name={OVERLAY_ICONS[kind]} />
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  /** What the overlay that is on shows: a line for each colour, with its swatch and, where it is kept, a count. */
  private Legend = ({ l }: { l: LegendModel }) => {
    const Icon = this.Icon;
    const tools = this.host.tools;
    return (
      <div class={`panel legend is-${l.kind}`}>
        <div class="card-head">
          <h3 class="head-icon">
            <Icon name={l.icon} />
            {l.title}
          </h3>
          <this.Close onClick={() => tools.setOverlay(null)} />
        </div>
        <div class="dim">{l.about}</div>
        {l.needs.length > 1 && (
          <div class="legend-needs">
            {l.needs.map((n) => (
              <button
                type="button"
                key={n.id}
                class={`btn${n.on ? ' gold is-down' : ''}`}
                aria-pressed={n.on}
                onClick={() => tools.setOverlayNeed(n.id)}
              >
                <Icon name={n.icon} />
                <span>{n.name}</span>
              </button>
            ))}
          </div>
        )}
        <div class="legend-lines">
          {l.lines.map((x) => (
            <div key={x.text} class="legend-line">
              {x.swatch ? (
                <img
                  class="swatch"
                  src={this.swatchUrl(x.swatch)}
                  width={10 * UI_SCALE}
                  height={10 * UI_SCALE}
                  alt=""
                />
              ) : (
                x.icon && <Icon name={x.icon} />
              )}
              <span class="legend-text">{x.text}</span>
              {x.count && <span class="legend-count">{x.count}</span>}
            </div>
          ))}
        </div>
        {l.note && <div class="dim legend-note">{l.note}</div>}
      </div>
    );
  };

  /** The City Ledger: each material's flow a second, in green or amber, and for an amber line what to build. */
  private Ledger = () => {
    const l = this.ledger.value;
    const Icon = this.Icon;
    if (!l) return null;
    return (
      <div class="panel ledger">
        <div class="card-head">
          <h3 class="head-icon">
            <Icon name="ledger" />
            {t('ledger.title')}
          </h3>
          <this.Close onClick={() => this.closePanel()} />
        </div>
        <div class="dim">{t('ledger.note')}</div>
        {l.lines.length === 0 && !l.power ? (
          <div class="dim">{t('ledger.empty')}</div>
        ) : (
          <div class="ledger-grid">
            <span />
            <span />
            <span class="dim ledger-num">{t('ledger.made')}</span>
            <span class="dim ledger-num">{t('ledger.used')}</span>
            <span class="dim ledger-num">{t('ledger.net')}</span>
            {l.power && (
              <div class={`ledger-line is-power${l.power.short ? ' is-short' : ''}`}>
                <span class="ledger-name">
                  <Icon name="bolt" />
                  <span class="title">{t('ledger.power')}</span>
                </span>
                <span class="ledger-amount">{l.power.amount}</span>
                <span class="ledger-num">{l.power.supply}</span>
                <span class="ledger-num">{l.power.demand}</span>
                <span class={`ledger-num ${l.power.short ? 'accent' : 'good'}`}>{l.power.net}</span>
                <span class={`ledger-hint ${l.power.short ? 'accent' : 'dim'}`}>
                  {l.power.short && <Icon name="alert" />}
                  {l.power.hint}
                </span>
              </div>
            )}
            {l.lines.map((x) => (
              <div key={x.id} class={`ledger-line is-${x.id}${x.short ? ' is-short' : ''}`}>
                <span class="ledger-name">
                  <Icon name={x.icon} />
                  <span class="title">{x.name}</span>
                </span>
                <span class="ledger-amount">
                  {x.room ? t('ledger.room', { amount: x.amount, room: x.room }) : x.amount}
                  {x.fill !== null && (
                    <span class="ledger-fill">
                      <i style={{ width: `${Math.round(x.fill * 100)}%` }} />
                    </span>
                  )}
                </span>
                <span class="ledger-num">{x.made}</span>
                <span class="ledger-num">{x.used}</span>
                <span class={`ledger-num ${x.gaining ? 'good' : 'accent'}`}>{x.net}</span>
                <span class={`ledger-hint ${x.short ? 'accent' : 'dim'}`}>
                  {x.short && <Icon name="alert" />}
                  {x.hint}
                  {x.eaten && <span class="dim">{x.eaten}</span>}
                </span>
              </div>
            ))}
          </div>
        )}
        {l.sales && <div class="accent head-icon">{l.sales}</div>}
      </div>
    );
  };

  private Upgrades = ({ m }: { m: HudModel }) => {
    const Icon = this.Icon;
    const buy = (id: string): void => {
      this.host.city().economy.buyUpgrade(id);
      this.refresh();
    };
    return (
      <div class="panel upgrades">
        <div class="card-head">
          <h3 class="head-icon">
            <Icon name="up" />
            {t('upgrades.title')}
          </h3>
          <this.Close onClick={() => this.closePanel()} />
        </div>
        <div class="dim">{t('upgrades.note')}</div>
        {m.upgrades.length === 0 && <div class="dim">{t('upgrades.empty')}</div>}
        {m.upgrades.map((u) => (
          <div class="upgrade" key={u.id}>
            <span class="upgrade-art">
              <this.Mini mini={u.mini} cls="upgrade-mini" />
            </span>
            <div class="upgrade-text">
              <span class="title">{u.name}</span>
              <span class="dim">{u.effect}</span>
            </div>
            <button
              type="button"
              class={`btn buy${u.affordable ? ' gold' : ''}`}
              disabled={!u.affordable}
              aria-label={`${t('upgrades.buy')} ${u.name}`}
              onClick={() => buy(u.id)}
            >
              <Icon name="coin" />
              <span class={u.affordable ? '' : 'bad'}>{u.price}</span>
            </button>
          </div>
        ))}
      </div>
    );
  };

  private Close = ({ onClick }: { onClick: () => void }) => {
    const Icon = this.Icon;
    return (
      <button
        type="button"
        class="btn tool card-close"
        title={t('card.close')}
        aria-label={t('card.close')}
        onClick={onClick}
      >
        <Icon name="x" />
      </button>
    );
  };

  /**
   * The banner of a new City Rank, at the top under the numbers. The camera brings the Town Hall to a little below
   * the middle of the screen; the sky between them is for the fireworks.
   */
  private Banner = () => {
    const b = this.banner.value;
    const Icon = this.Icon;
    if (!b) return null;
    return (
      <div class="panel gold banner" role="status">
        <div class="ribbon big">
          <Icon name="star" />
          <h1>{b.title}</h1>
          <Icon name="star" />
        </div>
        <div>{b.boost}</div>
        {b.opens && <div class="accent">{b.opens}</div>}
        <button type="button" class="btn tall teal banner-ok" onClick={() => (this.banner.value = null)}>
          <span>{t('banner.ok')}</span>
        </button>
      </div>
    );
  };

  /** What the city earned while the player was away, with a word from Dindelflute. */
  private Welcome = () => {
    const w = this.welcome.value;
    const Icon = this.Icon;
    if (!w) return null;
    return (
      <div class="panel welcome" role="status">
        <h1>{t('welcome.title')}</h1>
        <div>{w.away}</div>
        <div class="accent head-icon">
          <Icon name="coin" />
          {w.earned}
        </div>
        <div class="dim">{w.rule}</div>
        <div class="welcome-say">{w.say}</div>
        <div class="dim welcome-who">{t('welcome.who')}</div>
        <button type="button" class="btn tall teal banner-ok" onClick={() => (this.welcome.value = null)}>
          <span>{t('welcome.ok')}</span>
        </button>
      </div>
    );
  };

  /** A new card starts hidden, until the frame loop has put it in place. */
  private cardRef = (el: HTMLDivElement | null): void => {
    this.cardEl = el;
    this.cardAt = '';
  };

  /** So does a new plate beside the ghost. */
  private previewRef = (el: HTMLDivElement | null): void => {
    this.previewEl = el;
    this.previewAt = '';
  };

  /**
   * A home's needs on its card: one plate for each need homes want, with its icon and a mark, a tick while it is met
   * and an alert while it is not; its tip says what would bring it. An unmet need's icon is faded as well, so the
   * mark is never the only sign.
   */
  private Needs = ({ needs }: { needs: NeedsModel }) => {
    const Icon = this.Icon;
    const Tip = this.Tip;
    return (
      <div class="card-needs">
        <span class="dim">{t('card.needs')}</span>
        <div class="needs">
          {needs.chips.map((n) => (
            <Tip key={n.id} cls={`need-chip ${n.met >= 1 ? 'is-met' : n.met > 0 ? 'is-part' : 'is-unmet'}`} tip={n.tip}>
              <Icon name={n.icon} cls="need-icon" />
              <span class="need-mark">
                <Icon name={n.met >= 1 ? 'check' : 'alert'} scale={2} />
              </span>
            </Tip>
          ))}
        </div>
        <span class="dim">{needs.count}</span>
        <Tip cls="card-face" tip={needs.mood}>
          <Icon name={needs.face} />
        </Tip>
      </div>
    );
  };

  /**
   * A home's next tier: its miniature, what it gains, and how many of its needs that takes, with a tick or an alert;
   * what else is missing (coins, materials) comes under it. A tier of a later rank only says when it comes.
   */
  private Evolve = ({ ev }: { ev: EvolveModel }) => {
    const Icon = this.Icon;
    return (
      <div class={`card-evolve${ev.ready ? ' is-ready' : ''}${ev.locked ? ' is-locked' : ''}`}>
        <span class="evolve-art">
          <this.Mini mini={ev.mini} cls="evolve-mini" />
        </span>
        <div class="evolve-text">
          <span class="title">{ev.title}</span>
          <span class="dim">{ev.gain}</span>
          {!ev.locked && (
            <span class={`head-icon ${ev.needsDone ? 'good' : 'bad'}`}>
              <Icon name={ev.needsDone ? 'check' : 'alert'} />
              {ev.needs}
            </span>
          )}
          {ev.why && ev.needsDone && <span class="bad">{ev.why}</span>}
        </div>
      </div>
    );
  };

  private Card = () => {
    const c = this.card.value;
    const Icon = this.Icon;
    if (!c) return null;
    const tools = this.host.tools;
    const close = (): void => {
      tools.cancel();
      this.refresh();
    };
    const harvest = (): void => {
      this.host.city().economy.harvest(c.id);
      this.refresh();
    };
    const evolve = (): void => {
      tools.evolve(c.id);
      this.refresh();
    };
    return (
      <div class="panel card" ref={this.cardRef} style={{ visibility: 'hidden' }}>
        <div class="card-head">
          <span class="card-art">
            <this.Mini mini={c.mini} cls="card-mini" />
          </span>
          <div class="card-title">
            <h3>{c.name}</h3>
            <div class={`head-icon ${c.lit ? 'good' : 'dim'}`}>
              {c.lit && <Icon name={c.icon} />}
              {c.headline}
            </div>
          </div>
          <this.Close onClick={close} />
        </div>
        {c.lines.length > 0 && (
          <div class="card-lines">
            {c.lines.map((l) => (
              <div class="card-line" key={l.label}>
                <span class="dim">{l.label}</span>
                <span class="title">{l.value}</span>
                <span class="dim">{l.note}</span>
              </div>
            ))}
          </div>
        )}
        {c.notes.map((n) => (
          <div class="dim" key={n}>
            {n}
          </div>
        ))}
        {c.needs && <this.Needs needs={c.needs} />}
        {c.evolve && <this.Evolve ev={c.evolve} />}
        {c.field && <div class={c.field.ripe ? 'accent' : 'dim'}>{c.field.text}</div>}
        <div class="card-actions">
          {c.evolve && !c.evolve.locked && (
            <button type="button" class="btn gold evolve-btn" disabled={!c.evolve.ready} onClick={evolve}>
              <Icon name="up" />
              <span>{t('card.evolve')}</span>
              <Icon name="coin" cls="evolve-price" />
              <span class={c.evolve.coinsShort ? 'short' : ''}>{c.evolve.price}</span>
              {c.evolve.materials.flatMap((x) => [
                <Icon key={`${x.id}-icon`} name={x.icon} cls="evolve-price" />,
                <span key={x.id} class={x.short ? 'short' : ''}>
                  {x.amount}
                </span>,
              ])}
            </button>
          )}
          {c.field?.ripe && (
            <button type="button" class="btn gold" onClick={harvest}>
              <Icon name="wheat" />
              <span>{t('card.harvest')}</span>
            </button>
          )}
          {c.looks && (
            <button
              type="button"
              class="btn"
              title={t('tool.key', { name: t('select.look'), key: t('key.look') })}
              onClick={() => tools.rotate()}
            >
              <Icon name="brush" />
              <span>{t('select.look')}</span>
            </button>
          )}
          <button
            type="button"
            class="btn"
            title={t('tool.key', { name: t('select.move'), key: t('key.move') })}
            onClick={() => tools.lift(c.id)}
          >
            <Icon name="move" />
            <span>{t('select.move')}</span>
          </button>
          {c.demolish && (
            <button
              type="button"
              class="btn red"
              title={t('tool.key', { name: t('select.demolish'), key: t('key.demolish') })}
              onClick={() => tools.demolishSelected()}
            >
              <Icon name="dozer" />
              <span>{c.demolish}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  /**
   * The plate beside the ghost: what the building in hand would do there, each bonus the spot gives with a tick and
   * those it could have, dim; a home's needs there with its face. It never takes the pointer: the click goes to the
   * city.
   */
  private Preview = () => {
    const p = this.preview.value;
    const Icon = this.Icon;
    if (!p) return null;
    return (
      <div class="panel preview" ref={this.previewRef} style={{ visibility: 'hidden' }}>
        {p.headline && (
          <div class={`head-icon ${p.problem ? 'bad' : 'title'}`}>
            <Icon name={p.icon} />
            {p.headline}
          </div>
        )}
        {p.now && <div class="dim preview-now">{p.now}</div>}
        {p.lines.map((l) => (
          <div class={`preview-line ${l.good ? 'good' : 'dim'}`} key={l.text}>
            <Icon name={l.good ? 'check' : 'up'} cls={l.good ? undefined : 'preview-hint'} />
            <span>{l.text}</span>
          </div>
        ))}
        {p.needs && (
          <div class="preview-needs">
            {p.needs.chips.map((n) => (
              <span key={n.id} class={`need-chip ${n.met >= 1 ? 'is-met' : n.met > 0 ? 'is-part' : 'is-unmet'}`}>
                <Icon name={n.icon} cls="need-icon" />
                <span class="need-mark">
                  <Icon name={n.met >= 1 ? 'check' : 'alert'} scale={2} />
                </span>
              </span>
            ))}
            <span class="dim">{p.needs.count}</span>
            <span class="preview-face">
              <Icon name={p.needs.face} />
              <span class="dim">{p.needs.mood}</span>
            </span>
          </div>
        )}
      </div>
    );
  };
}
