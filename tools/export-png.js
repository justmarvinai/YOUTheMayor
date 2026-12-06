// The PNG export from appendix E of the art bible, for looking at sprites in an image editor or handing them to
// another tool. The game itself never loads image files.
//
//   node tools/export-png.js [outDir] [ids]
//
//   node tools/export-png.js                       every sprite into art-out/
//   node tools/export-png.js art-out "home.*"      only ids matching these patterns (* is a wildcard)
//
// Writes one PNG per sprite, named by its id, plus `<id>.lit0.png` and `<id>.lit1.png` (the two night-light
// variants), `<id>.light.png` (the sprite's own light), `<id>.shadow.png` (the ground shadow) and a
// `manifest.json` with sizes, anchors, footprints and attachment points.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openPage } from './lib/page.js';

const [, , outDir = 'art-out', ids = '*'] = process.argv;

const { page, errors, close } = await openPage(`tools/sheet.html?ids=${encodeURIComponent(ids)}#1`);
let count = 0;
try {
  const items = await page.evaluate((patterns) => {
    const art = window.mmArt;
    const tests = patterns.split(',').map(
      (p) =>
        new RegExp(
          `^${p
            .trim()
            .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
            .replace(/\*/g, '.*')}$`,
        ),
    );
    const wanted = (id) => tests.some((re) => re.test(id));
    const out = [];
    for (const [id, s] of art.sprites) {
      if (!wanted(id)) continue;
      out.push({
        id,
        w: s.w,
        h: s.h,
        ax: s.ax ?? 0,
        ay: s.ay ?? 0,
        fw: s.fw ?? 0,
        fh: s.fh ?? 0,
        shx: s.shx,
        shy: s.shy,
        smoke: s.smoke,
        hub: s.hub,
        flag: s.flag,
        png: s.c.toDataURL(),
        lit: s.emv ? s.emv.map((e) => ({ png: e.c.toDataURL(), pts: e.pts })) : [],
        light: s.em ? s.em.toDataURL() : null,
        shadow: s.shc ? s.shc.toDataURL() : null,
      });
    }
    for (const [id, g] of art.glows) if (wanted(id)) out.push({ id, w: g.w, h: g.h, glow: true, png: g.c.toDataURL() });
    return out;
  }, ids);

  if (!items.length) throw new Error(`No sprite id matches: ${ids}`);
  mkdirSync(outDir, { recursive: true });
  const save = (file, url) => {
    writeFileSync(join(outDir, file), Buffer.from(url.split(',')[1], 'base64'));
    count++;
  };
  const manifest = items.map(({ png, lit, light, shadow, ...it }) => {
    save(`${it.id}.png`, png);
    if (it.glow) return it;
    lit.forEach((v, i) => {
      save(`${it.id}.lit${i}.png`, v.png);
    });
    if (light) save(`${it.id}.light.png`, light);
    if (shadow) save(`${it.id}.shadow.png`, shadow);
    return { ...it, lit: lit.map((v) => v.pts), light: !!light, shadow: !!shadow };
  });
  writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
  console.log(`wrote ${count} images and manifest.json for ${items.length} sprites to ${outDir}/`);
} finally {
  await close();
}
process.exit(errors.length ? 1 : 0);
