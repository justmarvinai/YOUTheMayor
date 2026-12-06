// Boot sequence: draw every sprite, hand the interface art to CSS, then show the world.
// `?view=art` shows the art page of milestone M1 instead (sprite sheets and the interface kit).
import './ui/style.css';
import { buildArt } from './art/registry';
import { applyTheme } from './ui/theme';

async function boot(): Promise<void> {
  const started = performance.now();
  const art = buildArt();
  const artMs = performance.now() - started;
  applyTheme(art);
  // Text must not flash in a fallback face, so wait for the pixel font. Never hang on it, though.
  await Promise.race([
    document.fonts.load('18.667px "Jersey 10"'),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
  const app = document.getElementById('app') as HTMLElement;
  if (new URLSearchParams(location.search).get('view') === 'art') {
    const { mountDevPage } = await import('./ui/devpage');
    mountDevPage(app, art, { artMs });
    // Lets screenshot tools and tests know the first frame is on screen.
    document.documentElement.dataset.ready = '1';
  } else {
    // The world page sets the ready flag itself, once its first view is complete.
    const { mountWorldPage } = await import('./ui/worldpage');
    await mountWorldPage(app, art);
  }
}

void boot();
