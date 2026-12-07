// The HUD of milestone M4 (docs/UI_UX.md section 3): the top bar with coins, citizens and Food, the next City
// Rank, the build bar with its tabs and slots, the status line, the card of the selected building, the upgrades
// panel, the banner of a new rank and the "Welcome back" panel. Preact lays out the plain data that ./model.ts works out a few times a
// second; the frame loop only moves the card.
import { signal } from '@preact/signals';
import { type ComponentChildren, render } from 'preact';
import type { Art } from '../../art/registry';
import type { Decimal } from '../../core/decimal';
import { BUILDINGS, DECOR_GROUPS, type DecorGroup } from '../../data/buildings';
import { type StringKey, t } from '../../data/strings';
import type { City } from '../../sim/city';
import type { AwayEarnings, EconomyEvent } from '../../sim/economy';
import { fmt, named } from '../fmt';
import { UI_SCALE } from '../theme';
import type { Tone, Tools } from '../tools';
import {
  type CardModel,
  cardModel,
  type Goal,
  type HudModel,
  hudModel,
  type RankBanner,
  rankBanner,
  rankName,
  type Slot,
  type Tab,
  upgradeName,
  type WelcomeBack,
  welcomeBack,
} from './model';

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
export type HudPanel = 'upgrades';

export class Hud {
  /** Lies over the city; only its panels take the pointer. */
  readonly element: HTMLElement;
  private readonly host: HudHost;
  private readonly model = signal<HudModel | null>(null);
  private readonly card = signal<CardModel | null>(null);
  private readonly status = signal<{ text: string; tone: Tone }>({ text: '', tone: 'hint' });
  private readonly tab = signal<Tab>('home');
  /** The sub-category shown on the Decor tab. */
  private readonly group = signal<DecorGroup | 'all'>('all');
  private readonly panel = signal<HudPanel | null>(null);
  private readonly banner = signal<RankBanner | null>(null);
  private readonly welcome = signal<WelcomeBack | null>(null);
  private readonly urls = new Map<string, string>();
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
  private topEl: HTMLElement | null = null;
  private bottomEl: HTMLElement | null = null;
  /** The free band between the top bar and the build bar, measured when the HUD is refreshed. */
  private band = { top: MARGIN, bottom: 10_000 };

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
    const id = tools.selected;
    this.card.value = id >= 0 && tools.holding < 0 ? cardModel(city, id) : null;
    const vh = this.element.clientHeight;
    this.band = {
      top: this.topEl ? this.topEl.getBoundingClientRect().bottom + MARGIN : MARGIN,
      bottom: this.bottomEl ? this.bottomEl.getBoundingClientRect().top - MARGIN : vh - MARGIN,
    };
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
    const el = this.cardEl;
    if (!el) return;
    const vw = this.element.clientWidth;
    const vh = this.element.clientHeight;
    if (!box || box.x1 < 0 || box.y1 < 0 || box.x0 > vw || box.y0 > vh) {
      if (this.cardAt !== 'hidden') el.style.visibility = 'hidden';
      this.cardAt = 'hidden';
      return;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    // To the right of the building, else to its left, else as far to the side as the screen allows.
    let x = box.x1 + CARD_GAP;
    if (x + w > vw - MARGIN) x = box.x0 - CARD_GAP - w;
    x = Math.max(MARGIN, Math.min(vw - MARGIN - w, x));
    const y = Math.max(this.band.top, Math.min(this.band.bottom - h, (box.y0 + box.y1) / 2 - h / 2));
    const at = `${Math.round(x)},${Math.round(y)}`;
    if (at === this.cardAt) return;
    this.cardAt = at;
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    el.style.visibility = 'visible';
  }

  /** Tell in the status line what the economy did. */
  news(city: City, e: EconomyEvent): void {
    if (e.kind === 'harvest') this.say(t('done.harvest', { food: fmt(e.food, 'rate') }), 'done');
    else if (e.kind === 'milestone') {
      const def = BUILDINGS[e.def] as (typeof BUILDINGS)[number];
      const name = named(`building.${def.id}`);
      this.say(t(def.makes ? 'news.milestone.makes' : 'news.milestone', { name, count: e.count }), 'done');
    } else if (e.kind === 'rank') this.say(t('news.rank', { city: city.name, rank: rankName(e.rank) }), 'done');
    else if (e.kind === 'upgrade') this.say(t('news.upgrade', { name: upgradeName(e.upgrade) }), 'done');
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
    this.host.opening();
    this.panel.value = panel;
  }

  /** Close the open panel. True if one was open. */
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

  /** The band of the window between the top bar and the build bar, in CSS pixels, as at the last refresh. */
  get free(): { readonly top: number; readonly bottom: number } {
    return this.band;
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

  private Icon = ({ name, scale = UI_SCALE }: { name: string; scale?: number }) => {
    const s = this.host.art.sprites.get(`icon.${name}`);
    if (!s) return null;
    return (
      <img class="icon" src={this.url(`icon.${name}`, scale)} width={s.p.w * scale} height={s.p.h * scale} alt="" />
    );
  };

  // ── the layout ─────────────────────────────────────────────────────────────────────────────

  private topRef = (el: HTMLDivElement | null): void => {
    this.topEl = el;
  };

  private bottomRef = (el: HTMLDivElement | null): void => {
    this.bottomEl = el;
  };

  private coinRef = (el: HTMLSpanElement | null): void => {
    this.coinEl = el;
  };

  private View = () => {
    const m = this.model.value;
    if (!m) return null;
    const status = this.status.value;
    return (
      <>
        <div class="hud-top" ref={this.topRef}>
          <this.TopBar m={m} />
          {this.banner.value ? (
            <this.Banner />
          ) : this.welcome.value ? (
            <this.Welcome />
          ) : (
            <this.RankPlate goal={m.goal} />
          )}
        </div>
        <div class="hud-bottom" ref={this.bottomRef}>
          <this.Panels m={m} />
          <div class="panel status">
            <span class={`status-text ${status.tone === 'problem' ? 'bad' : status.tone === 'done' ? 'good' : ''}`}>
              {status.text}
            </span>
          </div>
          <this.BuildBar m={m} />
        </div>
        <this.Card />
      </>
    );
  };

  private Tip = ({ tip, children }: { tip: string; children: ComponentChildren }) => (
    <div class="stat has-tip">
      {children}
      <div class="panel tip">{tip}</div>
    </div>
  );

  private TopBar = ({ m }: { m: HudModel }) => {
    const Icon = this.Icon;
    const Tip = this.Tip;
    return (
      <div class="panel topbar">
        <span class="topbar-title title">{m.title}</span>
        <Tip tip={t('hud.coins', { income: m.income })}>
          <span class="topbar-coin" ref={this.coinRef}>
            <Icon name="coin" scale={3} />
          </span>
          <span class="display topbar-coins">{m.coins}</span>
          <span class="good topbar-income">{t('number.gain', { value: t('number.rate', { value: m.income }) })}</span>
        </Tip>
        <Tip tip={t('hud.population')}>
          <Icon name="pop" />
          <span class="topbar-count">{m.population}</span>
        </Tip>
        {m.showFood && (
          <Tip tip={t('hud.food', { made: m.foodMade, used: m.foodUsed })}>
            <Icon name="wheat" />
            <span class={`topbar-count${m.foodShort ? ' bad' : ''}`}>{m.food}</span>
          </Tip>
        )}
      </div>
    );
  };

  private RankPlate = ({ goal }: { goal: Goal | null }) => {
    if (!goal)
      return (
        <div class="panel rank">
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
          <span>{t('hud.rank.next', { rank: goal.name })}</span>
          <span class="bar" style={{ width: `${RANK_SEGMENTS * SEGMENT + 4}px` }}>
            <i style={{ width: `${filled * SEGMENT}px` }} />
          </span>
        </div>
        <div class="rank-row">
          <span class={goal.citizens.done ? 'good' : ''}>
            {t('hud.rank.citizens', { have: goal.citizens.have, need: goal.citizens.need })}
          </span>
          {goal.needs.map((n) => (
            <span key={n.text} class={n.done ? 'good' : ''}>
              {n.text}
            </span>
          ))}
        </div>
        {goal.opens && <div class="dim">{goal.opens}</div>}
        {goal.ready && (
          <button type="button" class="btn gold rank-claim" onClick={claim}>
            <span>{t('hud.rank.claim', { rank: goal.name })}</span>
          </button>
        )}
      </div>
    );
  };

  private BuildBar = ({ m }: { m: HudModel }) => {
    const tools = this.host.tools;
    const current = m.tabs.find((g) => g.tab === this.tab.value) ?? m.tabs[0];
    // The Decor tab lists its items by sub-category once there is more than one (docs/UI_UX.md section 3).
    const all = current?.slots ?? [];
    const groups = current?.tab === 'decor' ? DECOR_GROUPS.filter((g) => all.some((s) => s.group === g)) : [];
    const group = groups.includes(this.group.value as DecorGroup) ? this.group.value : 'all';
    const slots = group === 'all' ? all : all.filter((s) => s.group === group);
    const tool = (label: StringKey, key: string, pick: () => void, keyName?: StringKey, disabled = false) => (
      <button
        type="button"
        class={`btn${m.active === key ? ' is-down' : ''}`}
        title={keyName ? t('tool.key', { name: t(label), key: t(keyName) }) : undefined}
        disabled={disabled}
        onClick={pick}
      >
        <span>{t(label)}</span>
      </button>
    );
    return (
      <div class="panel buildbar">
        <div class="bar-tabs">
          {m.tabs.map((g) => (
            <button
              type="button"
              key={g.tab}
              class={`btn${g.tab === current?.tab ? ' is-down' : ''}`}
              onClick={() => (this.tab.value = g.tab)}
            >
              <span>{t(`tab.${g.tab}`)}</span>
            </button>
          ))}
          <span class="bar-tools">
            {tool('tool.bulldoze', 'bulldoze', () => tools.toggle({ kind: 'bulldoze' }), 'key.bulldoze')}
            {tool('tool.move', 'move', () => tools.toggle({ kind: 'move' }), 'key.move')}
            {m.land && tool('tool.land', 'land', () => tools.toggle({ kind: 'land' }))}
            {tool('tool.undo', '', () => tools.undo(), 'key.undo', !m.canUndo)}
          </span>
        </div>
        {groups.length > 1 && (
          <div class="bar-groups">
            {(['all', ...groups] as const).map((g) => (
              <button
                type="button"
                key={g}
                class={`btn${g === group ? ' is-down' : ''}`}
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

  private SlotView = ({ s, active }: { s: Slot; active: boolean }) => {
    const Icon = this.Icon;
    const mini = s.mini ? this.host.art.sprites.get(`mini.${s.mini}`) : undefined;
    const shining = (this.shine.get(s.key) ?? 0) > performance.now();
    return (
      <div class="slot-wrap has-tip">
        <button
          type="button"
          class={`slot${active ? ' is-active' : ''}${shining ? ' shine' : ''}`}
          aria-label={s.name}
          onClick={() => this.host.tools.toggle(s.tool)}
        >
          {mini ? (
            <img
              class="slot-art"
              src={this.url(`mini.${s.mini}`)}
              width={mini.p.w * UI_SCALE}
              height={mini.p.h * UI_SCALE}
              alt=""
            />
          ) : (
            <span class="slot-art slot-name">{s.name}</span>
          )}
          {s.count > 0 && <span class="slot-count">{fmt(s.count)}</span>}
        </button>
        <span class={`slot-price ${s.affordable ? '' : 'bad'}`}>
          <Icon name="coin" />
          {s.price}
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
    if (!m.upgradesShown) return null;
    const open = this.panel.value;
    return (
      <div class="hud-panels">
        {open === 'upgrades' && <this.Upgrades m={m} />}
        <button
          type="button"
          class={`btn panel-btn${open === 'upgrades' ? ' is-down' : ''}`}
          title={t('tool.key', { name: t('panel.upgrades'), key: t('panel.upgrades.key') })}
          onClick={() => this.togglePanel('upgrades')}
        >
          <span>{t('panel.upgrades')}</span>
          {m.upgradesReady > 0 && <mark class="badge">{m.upgradesReady}</mark>}
        </button>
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
          <h3>{t('upgrades.title')}</h3>
          <button type="button" class="btn card-close" title={t('card.close')} onClick={() => this.closePanel()}>
            <span>{t('card.close.mark')}</span>
          </button>
        </div>
        <div class="dim">{t('upgrades.note')}</div>
        {m.upgrades.length === 0 && <div class="dim">{t('upgrades.empty')}</div>}
        {m.upgrades.map((u) => {
          const mini = u.mini ? this.host.art.sprites.get(`mini.${u.mini}`) : undefined;
          return (
            <div class="upgrade" key={u.id}>
              {mini ? (
                <img
                  class="upgrade-art"
                  src={this.url(`mini.${u.mini}`)}
                  width={mini.p.w * UI_SCALE}
                  height={mini.p.h * UI_SCALE}
                  alt=""
                />
              ) : (
                <span class="upgrade-art" />
              )}
              <div class="upgrade-text">
                <span class="title">{u.name}</span>
                <span class="dim">{u.effect}</span>
              </div>
              <span class={`slot-price ${u.affordable ? '' : 'bad'}`}>
                <Icon name="coin" />
                {u.price}
              </span>
              <button
                type="button"
                class={`btn${u.affordable ? ' gold' : ''}`}
                disabled={!u.affordable}
                aria-label={`${t('upgrades.buy')} ${u.name}`}
                onClick={() => buy(u.id)}
              >
                <span>{t('upgrades.buy')}</span>
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  /**
   * The banner of a new City Rank, in the place of the rank plate for a while. The camera brings the Town Hall to
   * a little below the middle of the screen; the sky between them is for the fireworks.
   */
  private Banner = () => {
    const b = this.banner.value;
    if (!b) return null;
    return (
      <div class="panel gold banner" role="status">
        <h1>{b.title}</h1>
        <div>{b.boost}</div>
        {b.opens && <div>{b.opens}</div>}
        <button type="button" class="btn teal banner-ok" onClick={() => (this.banner.value = null)}>
          <span>{t('banner.ok')}</span>
        </button>
      </div>
    );
  };

  /** What the city earned while the player was away, in the place of the rank plate, with a word from Dindelflute. */
  private Welcome = () => {
    const w = this.welcome.value;
    if (!w) return null;
    return (
      <div class="panel welcome" role="status">
        <h1>{t('welcome.title')}</h1>
        <div>{w.away}</div>
        <div class="accent">{w.earned}</div>
        <div class="dim">{w.rule}</div>
        <div class="welcome-say">{w.say}</div>
        <div class="dim welcome-who">{t('welcome.who')}</div>
        <button type="button" class="btn teal banner-ok" onClick={() => (this.welcome.value = null)}>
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

  private Card = () => {
    const c = this.card.value;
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
    return (
      <div class="panel card" ref={this.cardRef} style={{ visibility: 'hidden' }}>
        <div class="card-head">
          <h3>{c.name}</h3>
          <button type="button" class="btn card-close" title={t('card.close')} onClick={close}>
            <span>{t('card.close.mark')}</span>
          </button>
        </div>
        <div class={c.lines.length ? 'good' : 'dim'}>{c.headline}</div>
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
        {c.field && <div class={c.field.ripe ? 'accent' : 'dim'}>{c.field.text}</div>}
        <div class="card-actions">
          {c.field?.ripe && (
            <button type="button" class="btn gold" onClick={harvest}>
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
              <span>{t('select.look')}</span>
            </button>
          )}
          <button
            type="button"
            class="btn"
            title={t('tool.key', { name: t('select.move'), key: t('key.move') })}
            onClick={() => tools.lift(c.id)}
          >
            <span>{t('select.move')}</span>
          </button>
          {c.demolish && (
            <button
              type="button"
              class="btn red"
              title={t('tool.key', { name: t('select.demolish'), key: t('key.demolish') })}
              onClick={() => tools.demolishSelected()}
            >
              <span>{c.demolish}</span>
            </button>
          )}
        </div>
      </div>
    );
  };
}
