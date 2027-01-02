/* MA-503: pictures of the pictures, to look at while drawing them. Needs the Mac's own graphics; about 6 s a sheet.
   node kit/look.cjs things out.png fixed_deposit:a,fixed_deposit:b,mis '{"full":0.6}'   a row for each: 3D from the left, the right, the side and above, at night, on its own island; then flat by day and night; then 48 px in 3D and flat, 32 px flat
   node kit/look.cjs blind  out.png fixed_deposit:a,mis,...                             the same things at 120 px and 48 px, numbered, with no name anywhere; out.png.key.json says which is which
   node kit/look.cjs isle   out.png deposits '{"n":30,"hidden":false}'                  a whole island of the made-up records (property, pensions, investments, deposits, cash): front, a little round each side, above, at night; n takes the first n, or repeats them to n
   ?file=things/x.js is not needed: every file in things/ and isles/ is loaded. */
const path = require('path'), fs = require('fs'), http = require('http');
const ROUND = path.resolve(__dirname, '../..'), ME = path.resolve(__dirname, '..'), REPO = path.resolve(ROUND, require('child_process').execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: ROUND }).toString().trim(), '..');
const { chromium } = require(REPO + '/web/node_modules/@playwright/test');
const [mode, out, list, opts = '{}'] = process.argv.slice(2), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const own = ['things', 'isles'].flatMap((d) => fs.existsSync(`${ME}/${d}`) ? fs.readdirSync(`${ME}/${d}`).filter((f) => f.endsWith('.js')).sort().map((f) => `MA-503/${d}/${f}`) : []);
const files = ['MA-497/3a/stuff.js', 'MA-497/3a/land.js', 'MA-497/3a/grown.js', 'MA-497/3a/kept.js', 'MA-496/1d/things.js', 'MA-503/kit/place.js', 'MA-503/kit/things.js', 'MA-503/kit/pen.js', 'MA-503/kit/types.js', ...own];
const page = `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#F6F4F1;font:600 13px system-ui;color:#14171F"><div id="all"></div>
<script>window.addEventListener('error', (e) => { (window.bad = window.bad || []).push(e.message + ' ' + (e.filename || '').split('/').slice(-2).join('/') + ':' + e.lineno); });</script>
${files.map((f) => `<script src="/${f.split('/').map(encodeURIComponent).join('/')}"></script>`).join('')}
<script type="module">import * as T from '/MA-497/kit/vendor/three.module.min.js';
const MODE = ${JSON.stringify(mode)}, LIST = ${JSON.stringify(list)}, O = ${opts}, all = document.getElementById('all');
const ren = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
const SKY = { day: '#A9BCEB', night: '#1B2850' }; const stuffs = { day: Stuff(T, false), night: Stuff(T, true) };
async function shot(make, when, view, px, ratio, bare) {
  const S = stuffs[when], sc = new T.Scene(); if (!bare) sc.background = new T.Color(SKY[when]); const g = make(S), node = g.node; sc.add(node); const box = new T.Box3().setFromObject(node), c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()), r = size.length() / 2; const L = S.light(sc, r * 1.3); L.set(0.1, c);
  const cam = new T.PerspectiveCamera(18, 1, 0.1, r * 60), up = view === 'above' ? 1.45 : bare ? 0.16 : 0.3, y = view === 'above' ? 0 : view, d = (bare ? Math.max(size.x, size.y) * 0.56 : r * 0.94) / Math.tan(9 * Math.PI / 180); cam.position.set(c.x + Math.sin(y) * Math.cos(up) * d, c.y + Math.sin(up) * d, c.z + Math.cos(y) * Math.cos(up) * d); cam.lookAt(c);
  ren.setPixelRatio(ratio || 1.5); ren.setSize(px, px); ren.setClearColor(0, 0); ren.render(sc, cam); const i = new Image(); i.src = ren.domElement.toDataURL(); i.width = px; i.height = px; i.style.display = 'block'; await i.decode(); i.tris = ren.info.render.triangles; return i;
}
function cell(n, w, bg) { const d = document.createElement('div'); d.style.cssText = 'width:' + w + 'px;height:' + w + 'px;display:grid;place-items:center;background:' + (bg || 'transparent'); d.append(n); return d; }
const key = {};
try {
  if (MODE === 'isle') {
    const A = await (await fetch('/MA-497/kit/docs/assets.json')).json(), g = A.groups.find((x) => x.id === LIST); const POUNDS = (f) => f.amount / (f.currency === 'INR' ? 110.18 : 1); let rows = g.rows.slice().sort((a, b) => POUNDS(b.fig) - POUNDS(a.fig)); const n = O.n || rows.length, src = rows; rows = []; for (let i = 0; i < n; i++) rows.push(Object.assign({}, src[i % src.length], i < src.length ? null : { id: src[i % src.length].id + '_' + i }));
    const TAG = (r) => (r.tags || {}).liquidity, most = POUNDS(rows[0].fig); const recs = rows.map((r) => { const p = r.pic || {}, worth = POUNDS(r.fig), way = (w) => { const m = (r.moved || []).find((x) => x.way === w); return m ? POUNDS(m.fig) : 0; }, known = !!(r.change || r.gain || way('up') || way('down')); return { id: r.id, type: (window.TYPES.get(r.id.replace(/_\\d+$/, (m) => window.TYPES.has(r.id) ? m : '')) || window.TYPES.get(r.id) || {}).type, country: (window.TYPES.get(r.id) || {}).country, name: r.name, size: O.hidden ? 1 : Math.sqrt(worth / most), up: O.hidden || !known ? null : Math.min(1, way('up') / worth), down: O.hidden || !known ? null : Math.min(1, way('down') / worth), built: p.kind !== 'floors', when: r.when || null, full: (p.kind === 'steps' || p.kind === 'months') && p.share != null ? p.share : null, lock: TAG(r) === 'locked_in', pic: p }; });
    const tone = { property: 'c1', pensions: 'c2', investments: 'c4', deposits: 'c5', cash: 'c3' }[LIST], make = (S) => window.Models[LIST](S, { recs, r: 5, tone, seed: 'home', now: '2026-12-02', hidden: !!O.hidden });
    all.style.cssText = 'display:grid;grid-template-columns:repeat(2,800px)'; let tris = 0; for (const [w, v] of [['day', -0.3], ['day', 0.35], ['day', 'above'], ['night', -0.1]]) { const i = await shot(make, w, v, 800, 1.5); tris = i.tris; all.append(i); }
    const m = make(stuffs.day); let meshes = 0; m.node.traverse((x) => { if (x.isMesh) meshes++; }); window.done = LIST + ': ' + recs.length + ' records, ' + Object.keys(m.things).length + ' things, ' + tris + ' triangles drawn with the shadow, ' + meshes + ' meshes';
  } else {
    const what = LIST.split(',').map((q) => q.split(':')), say = [];
    all.style.cssText = MODE === 'blind' ? 'display:grid;grid-template-columns:repeat(6,190px);gap:10px;padding:10px' : 'display:grid;gap:6px;padding:6px';
    for (let n = 0; n < what.length; n++) {
      const [type, variant] = what[n], o = Object.assign({ variant }, O), thing = (S) => Things.draw(S, type, o), isle = (S) => Things.isle(S, type, o);
      if (MODE === 'blind') { const d = document.createElement('div'); d.style.cssText = 'background:#fff;border-radius:12px;padding:8px;display:grid;justify-items:center;gap:6px'; d.append(String(n + 1)); d.append(await shot(thing, 'day', -0.42, 120, 2, true)); const two = document.createElement('div'); two.style.cssText = 'display:flex;gap:10px;align-items:center'; two.append(await shot(thing, 'day', -0.42, 48, 3, true), Flat.draw(type, Object.assign({}, o, { size: 48 }))); d.append(two); all.append(d); key[n + 1] = what[n].join(':'); continue; }
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:4px;align-items:flex-end'; const name = document.createElement('div'); name.style.cssText = 'width:120px;white-space:normal'; const m = Things.size(stuffs.day, type, o); name.textContent = what[n].join(' ') + ' · ' + m.w.toFixed(2) + ' × ' + m.h.toFixed(2) + ' × ' + m.d.toFixed(2) + ' · ' + Math.round(m.tris) + ' triangles'; row.append(name);
      for (const [w, v, make] of [['day', -0.42, thing], ['day', 0.42, thing], ['day', 1.4, thing], ['day', 'above', thing], ['night', -0.42, thing], ['day', -0.3, isle]]) row.append(await shot(make, w, v, 210, 1.5));
      for (const night of [false, true]) row.append(cell(Flat.draw(type, Object.assign({}, o, { size: 180, night })), 210, night ? SKY.night : SKY.day));
      const small = document.createElement('div'); small.style.cssText = 'display:grid;gap:8px;justify-items:center;background:#fff;padding:8px'; small.append(await shot(thing, 'day', -0.42, 48, 3, true), Flat.draw(type, Object.assign({}, o, { size: 48 })), Flat.draw(type, Object.assign({}, o, { size: 32 }))); row.append(small); all.append(row); say.push(what[n].join(':') + ' ' + m.w.toFixed(2) + 'x' + m.h.toFixed(2) + 'x' + m.d.toFixed(2) + ' front ' + m.face.toFixed(2) + ' triangles ' + Math.round(m.tris));
    }
    window.done = say.join('\\n') || 'drawn';
  }
  window.key = key;
} catch (e) { window.done = 'FAULT ' + e.stack; }</script>`;
(async () => {
	const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } const f = path.join(ROUND, u); if (!f.startsWith(ROUND) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
	await new Promise((r) => s.once('listening', r));
	const cache = process.env.HOME + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort((a, b) => +a.split('-')[1] - +b.split('-')[1]).pop(), sub = fs.readdirSync(cache + shell).find((d) => d.startsWith('chrome-'));
	const b = await chromium.launch({ executablePath: `${cache}${shell}/${sub}/chrome-headless-shell`, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
	const p = await b.newPage({ viewport: { width: mode === 'things' ? 2000 : mode === 'blind' ? 1210 : 1600, height: 800 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
	await p.goto(`http://127.0.0.1:${s.address().port}/`); await p.waitForFunction(() => window.done, null, { timeout: 90000 }); console.log(await p.evaluate(() => (window.bad ? 'BROKEN FILE ' + window.bad.join(' | ') + '\n' : '') + window.done)); await p.waitForTimeout(150);
	const key = await p.evaluate(() => window.key); if (mode === 'blind') fs.writeFileSync(out + '.key.json', JSON.stringify(key)); await p.locator('#all').screenshot({ path: out }); await b.close(); s.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
