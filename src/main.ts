// Boot sequence. For now: draw every sprite, hand the interface art to CSS, and show the development page.
import './ui/style.css';
import { buildArt } from './art/registry';
import { mountDevPage } from './ui/devpage';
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
  mountDevPage(document.getElementById('app') as HTMLElement, art, { artMs });
  // Lets screenshot tools and tests know the first frame is on screen.
  document.documentElement.dataset.ready = '1';
}

void boot();
