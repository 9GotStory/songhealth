// PROTOTYPE (throwaway): one browser for a round. node round7.cjs <node_modules>
// <file.html[:shotWidth,shotWidth]>... Per file: overflow at ten widths, axe at 375 and 1440, and a
// full-page screenshot at the widths named.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const axeSrc = fs.readFileSync(path.join(process.argv[2], 'axe-core/axe.min.js'), 'utf8');
const jobs = process.argv.slice(3).map((a) => { const [f, s] = a.split(':'); return { f, shots: s ? s.split(',').map(Number) : [] }; });
(async () => {
  const b = await chromium.launch();
  const one = async ({ f, shots }) => {
    const lines = [];
    for (const w of [320, 375, 560, 640, 768, 1000, 1024, 1100, 1240, 1440]) {
      const shot = shots.includes(w);
      const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: shot && w < 500 ? 2 : 1, reducedMotion: 'reduce' });
      const p = await ctx.newPage();
      await p.goto('file://' + path.join(__dirname, 'out', f));
      const o = await p.evaluate(() => {
        const cw = document.documentElement.clientWidth;
        const out = [...document.querySelectorAll('body *')].filter((e) => !e.closest('.pbar, .vh, svg') && e.getBoundingClientRect().right > cw + 1 && getComputedStyle(e).position !== 'fixed').slice(0, 4).map((e) => (e.closest('.crumbs') ? 'crumb:' : '') + (e.className || e.tagName));
        return { sw: document.documentElement.scrollWidth, cw, out };
      });
      let ax = '';
      if (w === 375 || w === 1440) {
        await p.addScriptTag({ content: axeSrc });
        const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
        ax = ' axe ' + r.violations.length + (r.violations.length ? ' ' + JSON.stringify(r.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' | ' + (n.any[0]?.message ?? '').slice(0, 110))])) : '');
      }
      if (w === 375) {
        const small = await p.evaluate(() => [...document.querySelectorAll('a,button,summary')].filter((e) => e.getClientRects().length && !e.closest('.pbar')).map((e) => [e.textContent.trim().slice(0, 20), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]).filter((x) => x[1] < 44 || x[2] < 44));
        const heads = await p.evaluate(() => [...document.querySelectorAll('main h1,main h2,main h3')].map((h) => h.tagName).join(' ').slice(0, 70));
        ax += ' | small ' + JSON.stringify(small.slice(0, 6)) + ' | ' + heads;
      }
      if (shot) {
        await p.addStyleTag({ content: '.pbar{display:none}' });
        await p.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
        await p.screenshot({ path: path.join(__dirname, 'out', `shot-${f.replace('.html', '')}-${w}.png`), fullPage: true, timeout: 0 });
      }
      lines.push(`${f} ${w} ${o.sw > o.cw ? 'OVERFLOW ' + JSON.stringify(o) : 'ok'} ${o.out.length && o.sw <= o.cw ? 'clipped:' + o.out.join(',') : ''}${ax}`);
      await ctx.close();
    }
    console.log(lines.join('\n'));
  };
  const queue = [...jobs];
  await Promise.all(Array.from({ length: Number(process.env.R7_PAGES || 3) }, (_, i) => i).map(async () => { while (queue.length) await one(queue.shift()); }));
  await b.close();
})();
