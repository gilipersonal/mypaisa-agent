// MA-477: look at a board. node kit/shoot.js "app-v1/Web v5 · Home 1a.dc.html" <out dir> <column id> [<column id> ...] [flags]
//   --motion         draw with motion (without it the page is asked for Reduce Motion)
//   --drag=<css>@<0..1>   press the first match inside each column, slide to that part of its width and hold (a finger)
//   --hover=<css>@<0..1>  the same with a mouse          --tap=<css>   tap the first match inside each column (repeatable, in order)
//   --scroll=<px>    scroll each iPhone's page first
// Prints page errors and, for each column, anything drawn wider than its frame. Each run has its own port and browser.
const { chromium } = require(process.env.PLAYWRIGHT || '@playwright/test')  // PLAYWRIGHT=<repo>/web/node_modules/@playwright/test;
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../../..'), args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--')), [file, out, ...ids] = args.filter((a) => !a.startsWith('--'));
const flag = (n) => flags.filter((f) => f.startsWith('--' + n)).map((f) => f.slice(n.length + 3));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const shells = path.join(process.env.HOME, 'Library/Caches/ms-playwright'), shell = fs.readdirSync(shells).filter((d) => d.startsWith('chromium_headless_shell-')).sort().map((d) => path.join(shells, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')).filter((f) => fs.existsSync(f)).pop();
  const browser = await chromium.launch({ executablePath: shell }), page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: flags.includes('--motion') ? 'no-preference' : 'reduce' });
  page.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 300)));
  await page.goto(`http://127.0.0.1:${server.address().port}/${file.split('/').map(encodeURIComponent).join('/')}`, { waitUntil: 'load' });
  await page.waitForTimeout(3600);
  fs.mkdirSync(out, { recursive: true });
  for (const id of ids) {
    const col = page.locator(`[id="${id}"]`).first();
    await col.scrollIntoViewIfNeeded();
    for (const y of flag('scroll')) await col.evaluate((e, px) => { const s = e.querySelector('.scroll'); if (s) s.scrollTop = px; }, +y);
    for (const css of flag('tap')) { await col.locator(css).first().click(); await page.waitForTimeout(500); }
    for (const kind of ['hover', 'drag']) for (const f of flag(kind)) {
      const [css, at] = [f.slice(0, f.lastIndexOf('@')), +f.slice(f.lastIndexOf('@') + 1)], el = col.locator(css).first();
      await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox();
      await page.mouse.move(b.x + b.width * 0.1, b.y + b.height / 2); if (kind === 'drag') await page.mouse.down();
      await page.mouse.move(b.x + b.width * at, b.y + b.height / 2, { steps: 8 }); await page.waitForTimeout(500);
    }
    const wide = await col.evaluate((e) => { const f = e.querySelector('.bf, .dev'); if (!f) return []; const r = f.getBoundingClientRect(); return [...f.querySelectorAll('.hm *')].filter((x) => { const q = x.getBoundingClientRect(); return q.width && (q.right > r.right + 1 || q.left < r.left - 1) && !x.closest('[data-pager]'); }).slice(0, 5).map((x) => x.tagName + '.' + x.getAttribute('class')); });
    if (wide.length) console.log(id, 'WIDER THAN ITS FRAME:', wide.join(' | '));
    await col.screenshot({ path: path.join(out, id + '.png') }); console.log(path.join(out, id + '.png'));
    await page.mouse.up();
  }
  await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
