// MA-503: the sheets of pictures. Each type's first picture (a), as the round's own gallery draws it, in the three forms it is used in: in 3D on its island, drawn
// without 3D, and small in a list. The gallery is opened once by day and once by night, and every card is read when its 3D picture is there.
const got = {};
async function read(b, base, theme) {
	const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), bad = []; p.on('pageerror', (e) => bad.push(e.message));
	try {
		await p.goto(`${base}MA-503/views/p-gallery-desk.html#${theme}-calm`, { waitUntil: 'load' }); await p.waitForTimeout(1500); const n = await p.locator('.g-card').count(), all = [];
		for (let i = 0; i < n; i++) {
			const c = p.locator('.g-card').nth(i); await c.scrollIntoViewIfNeeded(); await c.locator('.g-see.is-3d').waitFor({ state: 'attached', timeout: 20000 }); await p.waitForTimeout(450);
			all.push(await c.evaluate((c) => {
				const q = (s) => c.querySelector(s), look = (s) => getComputedStyle(q(s)), from = q('.g-see canvas'), k = document.createElement('canvas'), x = (k.width = k.height = 520, k.getContext('2d')); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, 520, 520);
				const on = c.querySelector('.g-pick[aria-pressed="true"] .ab'), name = c.querySelector('.g-pick[aria-pressed="true"] .nm'), sky = look('.g-sky');
				return { type: c.dataset.type, kind: c.closest('.g-kind').querySelector('h2').textContent, name: q('.g-name').textContent, say: q('.g-say').textContent, on: on ? on.textContent : 'A', what: name ? name.textContent : '', solid: k.toDataURL('image/webp', 0.76), flat: q('.g-flat svg').outerHTML, small: q('.g-row svg').outerHTML, sky: sky.backgroundImage.replace(/"/g, ''), ink: sky.color, field: getComputedStyle(c).backgroundColor, over: look('.g-name').color, tile: look('.g-row .tile').backgroundColor };
			}));
		}
		if (bad.length) throw new Error(bad.join('; ')); const b2 = all.filter((t) => t.on !== 'A'); if (b2.length) throw new Error('not the first picture: ' + b2.map((t) => t.type)); return all;
	} finally { await ctx.close(); }
}
async function sheetOf(b, base, c, pics) {
	const all = await (got[c.theme] = got[c.theme] || read(b, base, c.theme)), mine = all.filter((t) => t.kind === c.m.kind); if (!mine.length) throw new Error('no pictures of ' + c.m.kind);
	const cards = mine.map((t) => { const name = `pk-${t.type.replace(/_/g, '-')}-${c.theme}`; pics.set(name, t.solid); return `<article class="pk" style="background-color:${t.field};color:${t.over}"><div class="pk-sky" style="background-image:${t.sky.replace(/50% 45%/g, '156px 48%')}"><span class="pk-3d ${name}" role="img" aria-label="${t.name}. ${t.say}"></span><div class="pk-side"><figure><span class="pk-flat">${t.flat}</span><figcaption>Without 3D</figcaption></figure><figure><span class="pk-tile" style="background-color:${t.tile}">${t.small}</span><figcaption>In a list</figcaption></figure></div></div><div class="pk-say"><h3>${t.name}</h3><p>${t.say}</p></div></article>`; });
	return `<div class="pks mp t-${c.theme}" data-screen-label="${c.cap}">${cards.join('')}</div>`;
}
module.exports = { sheetOf };
