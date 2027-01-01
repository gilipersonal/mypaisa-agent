// What the page of picks needs when it is published: node kit/gather.cjs <list.json>   (from MA-501, after kit/options.py)
// Opens every live page the options show, in 3D and flat, on every device, writes down each file it asks for, and fails on a missing file or an error.
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '../../..'), REPO = path.resolve(ROOT, '../..'), MAIN = REPO.split('/.claude/worktrees/')[0];
const { chromium } = require(path.join(fs.existsSync(path.join(REPO, 'web/node_modules')) ? REPO : MAIN, 'web/node_modules/@playwright/test'));
const TYPE = new Map([['.html', 'text/html'], ['.css', 'text/css'], ['.js', 'text/javascript'], ['.json', 'application/json'], ['.svg', 'image/svg+xml'], ['.woff2', 'font/woff2'], ['.png', 'image/png']]);
const html = fs.readFileSync(path.join(ROOT, 'reviews/MA-501/options.html'), 'utf8');
const files = new Set(), faults = [], outside = new Set();
const views = [...new Set([...html.matchAll(/"file":\s*"([^"]+)"/g)].map((m) => m[1]))];
(async () => {
  const server = http.createServer((q, r) => {
    const name = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1), file = path.join(ROOT, name);
    if (name === 'favicon.ico') { r.writeHead(204); return r.end(); }
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { faults.push('missing ' + name + ' for ' + (q.headers.referer || '').replace(/^.*reviews\//, '')); r.writeHead(404); return r.end(); }
    files.add(name); r.writeHead(200, { 'content-type': (TYPE.get(path.extname(file)) || 'application/octet-stream') + ';charset=utf-8' }); r.end(fs.readFileSync(file));
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const cache = path.join(process.env.HOME, 'Library/Caches/ms-playwright'), shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
  const browser = await chromium.launch({ executablePath: path.join(cache, shell, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const size = { desk: [1440, 900], phone: [390, 844], iphone: [402, 874] }, jobs = [];
  views.forEach((v) => Object.keys(size).forEach((d) => ['#light', '#light-flat'].forEach((h) => jobs.push([v + '-' + d + '.html' + h, size[d]]))));
  const one = async ([at, [width, height]]) => {
    const p = await browser.newPage({ viewport: { width, height } });
    p.on('pageerror', (e) => faults.push('error ' + at + ': ' + e.message));
    p.on('request', (q) => { const u = new URL(q.url()); if (/^http/.test(u.protocol) && u.hostname !== '127.0.0.1') outside.add(u.origin); });
    await p.goto('http://127.0.0.1:' + server.address().port + '/reviews/' + at); await p.waitForTimeout(2200);
    const links = await p.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href.split('#')[0]).filter((h) => /\.html$/.test(h)));
    links.forEach((h) => { const f = decodeURIComponent(new URL(h).pathname).slice(1); if (!fs.existsSync(path.join(ROOT, f))) faults.push('link to nothing ' + f + ' on ' + at); else more.add(f); });
    await p.close();
  };
  const more = new Set();
  for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map(one));
  await browser.close(); server.close();
  const list = [...files].sort(), bytes = list.reduce((n, f) => n + fs.statSync(path.join(ROOT, f)).size, 0);
  fs.writeFileSync(process.argv[2], JSON.stringify({ files: list, links: [...more].filter((f) => !files.has(f)).sort() }, null, 1));
  console.log(views.length + ' pages on 3 devices; ' + list.length + ' files, ' + (bytes / 1e6).toFixed(1) + ' MB; other sites: ' + ([...outside].join(' ') || 'none') + '; links to pages not shown: ' + [...more].filter((f) => !files.has(f)).length);
  [...new Set(faults)].forEach((f) => console.log(f)); process.exit(faults.length ? 1 : 0);
})();
