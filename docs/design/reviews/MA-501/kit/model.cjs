/* MA-501 (from MA-496): a sheet of pictures of one thing, turned, by day and by night, in the world's own light.
   node kit/model.cjs <name> <out.png> [json options]      name is a key of window.Models; 3a's stuff, land, grown and kept and 1d's things are loaded, and EXTRA=MA-501/1b/thing.js,... your own */
const path = require('path'), fs = require('fs'), http = require('http');
const ROUND = path.resolve(__dirname, '../..'), REPO = path.resolve(ROUND, require('child_process').execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: ROUND }).toString().trim(), '..');
const { chromium } = require(REPO + '/web/node_modules/@playwright/test');
const [name, out, opts = '{}'] = process.argv.slice(2);
const T = { '.html': 'text/html', '.js': 'text/javascript' };
const page = `<!DOCTYPE html><body style="margin:0;display:grid;grid-template-columns:repeat(4,400px);width:1600px">
${['MA-497/3a/stuff.js','MA-497/3a/land.js','MA-497/3a/grown.js','MA-497/3a/kept.js','MA-496/1d/things.js',...(process.env.EXTRA||'').split(',').filter(Boolean)].map((f)=>`<script src="/${f}"></script>`).join('')}
<script type="module">import * as T from '/MA-497/kit/vendor/three.module.min.js';
const ren = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.setPixelRatio(1.5); ren.setSize(400, 400); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
try { let tris = 0; for (const night of [false, true]) { const S = Stuff(T, night);
 for (const a of [-0.45, 0.35, 1.3, 'above']) { const sc = new T.Scene(); sc.background = new T.Color(night ? '#1B2850' : '#A9BCEB'); const g = window.Models[${JSON.stringify(name)}](S, ${opts}); const node = g.node || g; sc.add(node);
  const box = new T.Box3().setFromObject(node), c = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 2; const L = S.light(sc, r * 1.3); L.set(0.1, c);
  const cam = new T.PerspectiveCamera(18, 1, 0.1, r * 40), d = r / Math.sin(9 * Math.PI / 180) * 0.92, up = a === 'above' ? 1.5 : 0.36, y = a === 'above' ? 0 : a; cam.position.set(c.x + Math.sin(y) * Math.cos(up) * d, c.y + Math.sin(up) * d, c.z + Math.cos(y) * Math.cos(up) * d); cam.lookAt(c);
  ren.render(sc, cam); tris = ren.info.render.triangles; const i = new Image(); i.src = ren.domElement.toDataURL(); i.width = 400; await i.decode(); document.body.append(i); } }
 window.done = 'triangles drawn, shadow included: ' + tris; } catch (e) { window.done = 'FAULT ' + e.stack; }</script>`;
(async () => {
	const s = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } const f = path.join(ROUND, u); if (!f.startsWith(ROUND) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
	await new Promise((r) => s.once('listening', r));
	const cache = process.env.HOME + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort((a, b) => +a.split('-')[1] - +b.split('-')[1]).pop(), sub = fs.readdirSync(cache + shell).find((d) => d.startsWith('chrome-'));
	const b = await chromium.launch({ executablePath: `${cache}${shell}/${sub}/chrome-headless-shell`, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
	const p = await b.newPage({ viewport: { width: 1600, height: 800 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
	await p.goto(`http://127.0.0.1:${s.address().port}/`); await p.waitForFunction(() => window.done, null, { timeout: 60000 }); console.log(await p.evaluate(() => window.done)); await p.waitForTimeout(150); await p.screenshot({ path: out });
	await b.close(); s.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
