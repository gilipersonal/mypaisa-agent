// MA-501: puts an "As built" part at the foot of each board: pictures of the finished page on made-up figures, and what differs from what was drawn.
//   node built.cjs <folder of pictures>      built.json names each board's pictures (<board>-<n>.png), their captions and the notes. Run after build.cjs, which writes a board anew.
// The part stands between two comments, so running it again replaces it and changes nothing else of the board.
const path = require('path'), fs = require('fs'), os = require('os'), DESIGN = path.resolve(__dirname, '../../..'), { chromium } = require(path.resolve(DESIGN, '../..') + '/web/node_modules/@playwright/test');
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop(), from = process.argv[2], OPEN = '<!-- as built -->', SHUT = '<!-- /as built -->';
const safe = (t) => { if (/<(?!\/?b>)|\{\{|\}\}|\u2014/.test(t)) throw new Error('only <b> may be in the words, and no em dash: ' + t.slice(0, 90)); return t.replace(/&(?!\w+;)/g, '&amp;'); };
(async () => {
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` }), p = await b.newPage();
	try { for (const f of JSON.parse(fs.readFileSync(path.join(__dirname, 'built.json'), 'utf8'))) {
		const file = `${DESIGN}/app-v1/${f.name}.dc.html`, was = fs.readFileSync(file, 'utf8'), i = was.indexOf(OPEN), html = i < 0 ? was : was.slice(0, i) + was.slice(was.indexOf(SHUT) + SHUT.length);
		const caps = f.shots.map((s) => s.cap), bad = caps.filter((c, n) => c.length > 100 || c.includes('. ') || caps.indexOf(c) !== n || html.includes(`<div class="dv-cap">${c}</div>`)); if (bad.length) throw new Error('a caption is too long, twice, or two sentences: ' + bad[0]);
		let row = ''; for (const [n, s] of f.shots.entries()) {
			const got = await p.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const wide = i.naturalWidth > 1000, w = wide ? 1440 : 390, c = document.createElement('canvas'), by = wide ? 1 : 1.6; c.width = Math.round(w * by); c.height = Math.round((c.width * i.naturalHeight) / i.naturalWidth); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return { u: c.toDataURL('image/webp', 0.82), w, h: Math.round((w * i.naturalHeight) / i.naturalWidth) }; }, fs.readFileSync(path.join(from, `${f.key}-${n + 1}.png`)).toString('base64'));
			row += `<div class="dv-col" id="t-built-${n + 1}"><div class="dv-cap">${safe(s.cap)}</div><div class="fvw mp" style="width:${got.w}px;height:${got.h}px" data-screen-label="${safe(s.cap)}"><img src="${got.u}" width="${got.w}" height="${got.h}" alt="${safe(s.cap)}" style="display:block" /></div></div>`;
		}
		const part = `${OPEN}<section class="dv-turn" id="built" data-screen-label="As built"><div class="dv-opt" id="built-${f.key}"><div class="dv-olabel"><a class="dv-oid" href="#built">built</a><span class="dv-oname">As built</span><span class="dv-keys">${f.keys}</span></div><p class="dv-lead">${safe(f.lead)}</p><div class="dv-row">${row}</div><div class="bnotes">${f.notes.map((n) => `<p>${safe(n)}</p>`).join('')}</div></div></section>${SHUT}`;
		const at = html.lastIndexOf('\n    </x-dc>'); if (at < 0) throw new Error('no end of the canvas in ' + f.name);
		fs.writeFileSync(file, html.slice(0, at) + part + html.slice(at)); console.log(f.name, f.shots.length, 'pictures,', Math.round(part.length / 1024), 'KB');
	} } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
