/* MA-496, option 1d: Sky(o), the row of islands over the paper range. It holds the hand (one to one, a throw, a soft spring: the numbers are 3a's, ../MA-497/3a/world.js),
   the chains from each island to its flag on the ground, and the letting go. o = { host, ridge, isles, front, size, calm, night, pad }, isles in the order they end.
   Islands and the tag move by transform and opacity; a live island is drawn again only while it turns; every chain is on one canvas behind all the islands, so none can pass in front of one. The front one's is
   a chain of links that hangs free in the air before the paper; a neighbour's, seen from afar, is a thread that comes to be links as it comes to the front.
   More than kit/blend.md asks, all of it optional: o.tag true (the front island's name, tied beside its chain), o.at (where the front one stands, a share of the width), o.now, s.go(to, { quiet }) (says nothing),
   o.pad.front (the front one's own room at the top, when it is not the others'), s.say(id, words), s.pad(pad, ms), s.dark(on), s.sun(hour), s.arrive(), s.visible(id), s.at(id) also has top (the y of the thing's own top), hook {x, y} and lean (-1 when its chain goes off to the left, so a label is clear at the right), and 'front' and 'press' carry { hand: true | false } as a second value. */
(function () {
	'use strict';
	var TAU = Math.PI * 2, ALL = 900, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	/* how far each thing stands up from the middle of its square, as Isle draws it; an island is 0.86 of the square across, and its hook 0.42 below the middle */
	var TOP = { house: 0.42, flats: 0.5, frame: 0.5, tower: 0.5, car: 0.35, van: 0.39, door: 0.49, letter: 0.43, phone: 0.48, parcel: 0.39, raft: 0.3 }, WIDE = 0.86;
	var TONE = { c1: '--mp-chart-line', c2: '--mp-chart-2', c3: '--mp-chart-3', c4: '--mp-chart-4', c5: '--mp-chart-5' };
	var CSS = '.sky{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:clip;contain:layout style;border-radius:inherit}'
		+ '.sky>canvas{position:absolute;left:0;top:0;pointer-events:none}'
		+ '.sky-one{position:absolute;left:0;top:0;width:0;height:0;will-change:transform,opacity}'
		+ '.sky-one>*{position:absolute;pointer-events:none}'
		+ '.sky-lamp{border-radius:50%;opacity:0;background:radial-gradient(closest-side,color-mix(in oklab,var(--sky-lamp) 74%,transparent),color-mix(in oklab,var(--sky-lamp) 34%,transparent) 46%,transparent)}'
		+ '.sky{--sky-lamp:color-mix(in oklab,var(--mp-chart-4) 14%,white)}.t-dark .sky{--sky-lamp:color-mix(in oklab,var(--mp-chart-4) 82%,white)}'
		+ '.sky-tag{position:absolute;left:0;top:0;z-index:60;pointer-events:auto;box-sizing:border-box;min-height:44px;margin:0;padding:5px 14px 6px 15px;border:0;border-radius:3px 13px 13px 13px;background:linear-gradient(90deg,var(--tn) 5px,var(--sky-tag) 5px);color:var(--mp-ink);box-shadow:0 1px 2px color-mix(in srgb,var(--mp-hero) 18%,transparent),0 6px 16px color-mix(in srgb,var(--mp-hero) 18%,transparent);font:400 14px/18px var(--mp-font);text-align:left;cursor:pointer;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;will-change:transform,opacity}'
		+ '.sky-tag.l{border-radius:13px 3px 13px 13px;padding:5px 15px 6px 14px;background:linear-gradient(270deg,var(--tn) 5px,var(--sky-tag) 5px)}'
		+ '.sky-tag b{display:block;font:650 16px/20px var(--mp-font);letter-spacing:-0.01em}.sky-tag span{display:block;color:var(--mp-ink-2)}'
		+ '.sky{--sky-tag:var(--mp-surface)}.t-dark .sky{--sky-tag:var(--mp-raised)}.sky-tag:focus-visible{outline:3px solid var(--mp-focus);outline-offset:2px}'
		+ '@media (min-width:760px){.sky-tag b{font-size:15px}.sky-tag span{font-size:13.5px}}'
		+ '.sky-held,.sky-held *{cursor:grabbing!important}.sky-grab{cursor:grab}.sky-point{cursor:pointer}';

	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, f) { return a + (b - a) * f; }
	function soft(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
	function part(f, a, b) { return clamp((f - a) / (b - a), 0, 1); }
	function glide(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2; }
	/* the same soft spring as the hand's, as a curve from 0 to 1 */
	function sprung(x) { if (x <= 0) return 0; if (x >= 1) return 1; var z = 0.8, w = 8.4, d = w * 0.6; return 1 - Math.exp(-z * w * x) * (Math.cos(d * x) + z / 0.6 * Math.sin(d * x)); }
	function asinh(x) { return Math.log(x + Math.sqrt(x * x + 1)); }
	/* always the same for the same number, so a link falls the same way twice */
	function die(n) { var x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
	function el(name, cls) { var n = document.createElement(name); if (cls) n.className = cls; return n; }

	window.Sky = function (o) {
		var host = o.host, ridge = o.ridge, s = {}, ears = {}, dead = false, calmed = function () { return !!o.calm || !!(window.K && window.K.reduced && window.K.reduced()); };
		var box = el('div', 'sky'), cv = el('canvas'), cx = cv.getContext('2d'), tag = o.tag ? el('button', 'sky-tag') : null, W = 0, H = 0, Q = 1;
		var wheel = { x: 0, v: 0, to: 0, s: null }, swing = { q: 0, v: 0 }, wasV = 0, p = { near: 0, rise: 1, pt: 0, pr: 0, pb: 0, pl: 0, pf: 0 }, tw = {}, raf = 0, last = 0, dirty = false, seen = true, front = 0, hour = 0, hourSet = false, night = o.night == null ? document.documentElement.classList.contains('t-dark') : !!o.night;
		var L = (o.isles || []).map(function (q, i) { return { q: q, i: i, id: q.id, say: q.say, live: null, node: null, lamp: null, f: 0, to: 0, t: 0, from: 0, ms: 0, a: null, h: null, foot: { x: 0, y: 0 }, P: null, ramp: null, ink: {} }; }), N = L.length, idx = {}, now0 = o.now != null ? o.now : ridge ? ridge.t : 0;
		var end0 = L.reduce(function (m, r) { return r.q.end != null ? Math.max(m, r.q.end) : m; }, now0 + 1);
		L.forEach(function (r, i) { idx[r.id] = i; }); if (o.pad) { p.pt = o.pad.top || 0; p.pr = o.pad.right || 0; p.pb = o.pad.bottom || 0; p.pl = o.pad.left || 0; p.pf = o.pad.front == null ? p.pt : o.pad.front; }
		front = wheel.x = wheel.to = idx[o.front] || 0;
		function say(k, a, b) { (ears[k] || []).slice().forEach(function (f) { f(a, b); }); }

		if (!document.getElementById('sky-css')) { var st = el('style'); st.id = 'sky-css'; st.textContent = CSS; document.head.appendChild(st); }
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.style.touchAction = 'pan-y';
		cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv); if (tag) { tag.type = 'button'; box.appendChild(tag); } host.appendChild(box);

		/* ---- colours: the loan's own token, from its shade to its light, asked of the page itself so that day and night are both right ---- */
		var probe = el('i'); probe.hidden = true; box.appendChild(probe);
		function colour(c) { probe.style.color = ''; probe.style.color = c; return getComputedStyle(probe).color; }
		function ramps() {
			var made = {}; L.forEach(function (r) {
				var v = 'var(' + (TONE[r.q.tone] || '--mp-hero-2') + ')', k = r.q.tone; if (!made[k]) { made[k] = { deep: colour('color-mix(in oklab,' + v + ' ' + (night ? 34 : 48) + '%,var(--mp-hero))'), base: colour(v), pale: colour('color-mix(in oklab,' + v + ' 26%,white)'), step: [] }; for (var i = 0; i <= 8; i++) made[k].step.push(colour(i < 4 ? 'color-mix(in oklab,' + v + ' ' + (58 + i * 10) + '%,var(--mp-hero))' : 'color-mix(in oklab,' + v + ' ' + (100 - (i - 4) * 14) + '%,white)')); }
				r.ink = made[k]; if (r.node) r.node.style.setProperty('--tn', v);
			});
			dusk = null;
		}

		/* ---- the ground: how high the paper stands at every fourth pixel, and a smooth roof over it that an island keeps clear of ---- */
		var CELL = 4, land = [], roof = [], base = null;
		function survey(fresh) { if (fresh) base = null;
			var n = Math.ceil(W / CELL) + 2, i, m, pts = [], x, y, was, c = 0; land = new Array(n);
			if (!ridge || !ridge.x) { for (i = 0; i < n; i++) land[i] = H * 0.82; roof = land.slice(); return; }
			for (m = now0, was = 1e9, i = 0; i < 500; i++, m--) { x = ridge.x(m); if (!isFinite(x) || x >= was - 0.001) break; pts.push([x, ridge.y(m)]); was = x; if (x <= 0) break; } pts.reverse();
			for (m = now0 + 1, i = 0; i < 700; i++, m++) { x = ridge.x(m); if (!isFinite(x) || (pts.length && x <= pts[pts.length - 1][0] + 0.001)) break; pts.push([x, ridge.y(m)]); if (x >= W) break; }
			if (!pts.length) pts.push([0, H * 0.82]);
			for (i = 0; i < n; i++) { x = i * CELL; while (c < pts.length - 1 && pts[c + 1][0] < x) c++; var a = pts[c], b = pts[Math.min(c + 1, pts.length - 1)]; y = x <= a[0] || b[0] === a[0] ? a[1] : mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]), 0, 1)); land[i] = isFinite(y) ? y : H * 0.82; }
			var k = Math.round(size.V * 0.4 / CELL) || 14, low = land.map(function (_, j) { var q = 1e9; for (var z = Math.max(0, j - k); z <= Math.min(n - 1, j + k); z++) q = Math.min(q, land[z]); return q; }), sum = 0;
			roof = new Array(n); for (i = -k; i <= k; i++) sum += low[clamp(i, 0, n - 1)]; for (i = 0; i < n; i++) { roof[i] = sum / (2 * k + 1); sum += low[clamp(i + k + 1, 0, n - 1)] - low[clamp(i - k, 0, n - 1)]; }
			/* a sheet that folds leaves the islands where they are; a mountain that is lifted pushes them up */
			if (!base || base.length !== n) base = roof.slice(); else for (i = 0; i < n; i++) roof[i] = Math.min(roof[i], base[i]);
		}
		function over(list, x) { var f = clamp(x / CELL, 0, list.length - 1.001), i = Math.floor(f); return mix(list[i], list[i + 1] == null ? list[i] : list[i + 1], f - i); }
		function feet() { L.forEach(function (r) { if (r.q.end == null) { r.foot = { x: W + 90, y: H * 0.62, off: true }; return; } var f = ridge && ridge.foot ? ridge.foot(r.id) : null; r.foot = f && isFinite(f.x) ? { x: f.x, y: f.y } : { x: ridge ? ridge.x(r.q.end) : W * 0.8, y: ridge ? ridge.y(r.q.end) : H * 0.8 }; }); }

		/* ---- the size of things: the front one has room below it for its chain and above it to rise ---- */
		var size = { V: 180, S: 220, big: 220, fw: WIDE, top: 0.5, hook: 0.422, rise: 80, spare: 0, P1: 180, P2: 110, room: 70, slim: false };
		function measure() { size.top = L.reduce(function (m, r) { return Math.max(m, TOP[r.q.what] || 0.42); }, 0.35); var h = L.filter(function (r) { return r.live && r.live.hook && r.live.drawn !== false; })[0]; if (h && h.live.hook.y > 0.6 && h.live.hook.y <= 1) size.hook = clamp(h.live.hook.y - 0.5, 0.2, 0.5); }
		function home(w) { /* the front one's place: free sky to the right of the mountain; a little further on at each step, as the walk is */
			var a = p.pl, b = W - p.pr, fr = b - a; if (o.at != null) return a + fr * o.at;
			if (N === 1) return clamp(L[0].foot.x - size.V * 0.34, a + fr * 0.46, b - size.V * 0.6); return a + fr * (size.slim ? 0.53 : 0.66) + (w / (N - 1) - 0.5) * Math.min(fr * (size.slim ? 0.08 : 0.22), (N - 1) * size.P1 * 0.22);
		}
		/* how low the front one may hang: clear of the paper, whatever the page keeps at the foot when there is no paper */
		function deck(x) { return ridge && ridge.x ? over(roof, x) : Math.min(over(roof, x), H - p.pb - 8); }
		function layout() {
			var fr = W - p.pl - p.pr, slim = size.slim = W < 640, low = 0, least = 1e9, room, S, tall = size.top + size.hook, most = Math.max(80, o.size || (slim ? Math.min(200, fr * 0.5) : clamp(fr * 0.2, 170, 250))) / size.fw, i; size.room = slim ? 38 : 34;
			for (i = 0; i < N; i++) { var at = deck(home(i)); low += at / N; least = Math.min(least, at); } low = mix(low, least, 0.7); room = low - p.pf - size.room;
			S = clamp(room / (tall * 1.34), 96 / size.fw, most); size.S = S; size.V = S * size.fw; size.rise = tall * S * 0.8;
			var air = Math.max(0, room - tall * S); /* first the room to rise, then what is over is shared with the chain below */ size.spare = Math.max(0, air - tall * S * 0.42) * 0.5; size.z1 = slim ? 0.46 : 0.56; size.P1 = size.V * (slim ? 0.86 : 0.78) + (slim ? 12 : 24); size.P2 = size.V * 0.5 + (slim ? 12 : 24); size.far = slim ? 1.3 : 3.4;
			var big = Math.round(Math.min(S * 1.2, 340)); if (Math.abs(big - size.big) > size.big * 0.08 || !size.set) { size.big = big; size.set = true; L.forEach(function (r) { if (r.live) { r.live.px(big); seat(r); } }); }
		}
		function seat(r) { var b = size.big; r.live.node.style.left = r.live.node.style.top = -b / 2 + 'px'; r.lamp.style.width = r.lamp.style.height = b * 1.24 + 'px'; r.lamp.style.left = -b * 0.62 + 'px'; r.lamp.style.top = -b * 0.66 + 'px'; }

		/* ---- where each one is ---- */
		function reach(a) { var u = Math.min(a, 1.5) / 1.5; return size.P2 * a + (size.P1 - size.P2) * 1.12 * (1 - (1 - u) * (1 - u)); }
		function pose(r, w) {
			var d = r.i - w, a = Math.abs(d), e = p.near, S = size.S, z = a < 1 ? mix(size.z1, 1, soft(1 - a)) : size.z1 * Math.pow(0.88, a - 1), lone = soft(1 - a), x = home(w) + (d < 0 ? -1 : 1) * reach(a) * (1 + 0.34 * e), up = size.V * (size.slim ? 0.02 : 0.12) * Math.pow(a, 0.75), pt = mix(p.pt, p.pf, lone);
			var high = over(roof, x), top = TOP[r.q.what] || 0.42, lift = sprung(part(r.f, 0.12, 1)); z *= mix(1 - 0.14 * e, 1 + 0.2 * e, lone) * (1 - 0.05 * lift);
			/* never into the paper, never over the top */
			z = Math.min(z, Math.max(0.12, (high - pt - 20) / ((size.top + size.hook) * S * 1.06))); var rest = Math.min(deck(home(w)) - size.room - size.spare - size.hook * S - up, high - size.room * mix(0.6, 1, lone) * Math.min(1, z * 1.4) - size.hook * S * z); /* the page's words above come first */ rest = Math.max(rest, pt + top * S * z); var most = Math.max(10 * z, rest - top * S * z - pt + 8 * lone), y = rest - Math.min(size.rise * z, most) * lift;
			var o1 = (a < 1 ? mix(0.86, 1, soft(1 - a)) : 0.86 - 0.13 * (a - 1)) * clamp((size.far + 0.35 - a) / 0.6, 0, 1) * mix(1, lone, e * 0.72) * clamp((z - 0.16) / 0.12, 0, 1), half = size.V * z * 0.5;
			if (p.pl > 24) o1 *= clamp((x - p.pl + half * 0.2) / half, 0, 1); if (p.pr > 24) o1 *= clamp((W - p.pr - x + half * 0.2) / half, 0, 1); if (p.rise < 1) { var g = soft(part(p.rise, Math.min(0.4, a * 0.12), Math.min(1, 0.5 + a * 0.12))); o1 *= g; rest += (1 - g) * 26; y += (1 - g) * 26; }
			return { d: d, a: a, x: x, y: y, rest: rest, z: z * S / size.big, S: S * z, o: o1, half: half, lift: lift };
		}

		/* ---- the chain ---- */
		var AT = 40, px = new Float64Array(AT + 1), py = new Float64Array(AT + 1), ps = new Float64Array(AT + 1);
		/* a string that hangs: a catenary a little longer than it needs to be, from the foot (0) to the hook (AT). It is in the air, nearer to us than the paper is, so nothing holds it up between the two; it sways */
		function hang(fx, fy, hx, hy, q) {
			var dx = hx - fx, dy = fy - hy, far = Math.abs(dx), i, t, x, y, k = 1 + 0.2 / (1 + far * far / 3600), u = Math.sqrt(6 * (k - 1)) * (1 - 0.15 * (k - 1)), len = Math.hypot(dx, dy) || 1, sway = q * Math.min(len * 0.55, 130), nx = dy / len, ny = dx / len;
			var c = far / (2 * u), th = far > 2 ? asinh(dy / (2 * c * Math.sinh(u))) : 0, a0 = c * Math.sinh(th - u), a1 = c * Math.sinh(th + u), y0 = c * Math.cosh(th - u), sg = dx < 0 ? -1 : 1, bow = 0.075 * len * (1 - soft(far / (len * 0.55)));
			for (i = 0; i <= AT; i++) {
				t = i / AT; if (far > 2) { var g = asinh(mix(a0, a1, t) / c); x = fx + sg * (g - (th - u)) * c; y = fy - (c * Math.cosh(g) - y0); } else { x = fx + dx * t; y = fy - dy * t; }
				var b = Math.sin(Math.PI * t); x += sway * b * Math.abs(nx) - sg * bow * b * (1.3 - 0.6 * t); y += sway * b * ny * 0.8; px[i] = x; py[i] = y; ps[i] = i ? ps[i - 1] + Math.hypot(x - px[i - 1], y - py[i - 1]) : 0;
			}
			return ps[AT];
		}
		/* links from the foot up at an even pitch; what is over goes on up into the rock, so a chain pays out and never jumps */
		function links(pitch) {
			var out = [], tot = ps[AT], i = 0, j = 0, at; for (at = pitch * 0.5; at < tot + pitch * 0.6 && j < 260; at += pitch, j++) {
				while (i < AT - 1 && ps[i + 1] < at) i++; var g = ps[i + 1] - ps[i] || 1, f = (at - ps[i]) / g, tx = (px[i + 1] - px[i]) / g, ty = (py[i + 1] - py[i]) / g; out.push([mix(px[i], px[i + 1], f), mix(py[i], py[i + 1], f), Math.atan2(tx, -ty), 1]);
			}
			return out;
		}
		var LX = 0.78, LY = -0.62; /* where the light comes from: low, at the right */
		function put(l) { var c = Math.cos(l[2]) * Q, n = Math.sin(l[2]) * Q; cx.setTransform(c, n, -n, c, l[0] * Q, l[1] * Q); return LX * Math.cos(l[2]) + LY * Math.sin(l[2]); }
		function ring(w, h, side) { var r = w / 2, k = h / 2 - r; cx.beginPath(); if (side <= 0) { cx.moveTo(0, h / 2); cx.arc(0, k, r, Math.PI / 2, Math.PI); cx.lineTo(-r, -k); cx.arc(0, -k, r, Math.PI, Math.PI * 1.5); } else { cx.moveTo(0, -h / 2); cx.arc(0, -k, r, -Math.PI / 2, 0); cx.lineTo(r, k); cx.arc(0, k, r, 0, Math.PI / 2); } }
		/* every link: one seen from the front, one from its edge. whole 1 is the front chain, with a lit and a shaded side; 0 is a thin line of links */
		function forge(list, pitch, ink, al, whole) {
			var w = pitch * 0.98, h = pitch * 1.5, sw = w * 0.27, i, l, t; cx.lineCap = 'butt'; cx.lineJoin = 'round';
			for (var pass = 0; pass < 2; pass++) for (i = pass; i < list.length; i += 2) {
				l = list[i]; if (l[3] <= 0.01) continue; t = put(l); cx.globalAlpha = al * l[3];
				if (!pass) {
					cx.strokeStyle = ink.deep; cx.lineWidth = sw + mix(0.7, 2, whole); cx.beginPath(); cx.roundRect(-w / 2, -h / 2, w, h, w / 2); cx.stroke();
					cx.lineWidth = sw; cx.strokeStyle = ink.step[Math.round((1 - t) * 4)]; ring(w, h, -1); cx.stroke(); cx.strokeStyle = ink.step[Math.round((1 + t) * 4)]; ring(w, h, 1); cx.stroke();
				} else {
					var r = w * 0.17, k = h / 2 - r, sd = t < 0 ? -1 : 1; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(0, -k); cx.lineTo(0, k); cx.strokeStyle = ink.deep; cx.lineWidth = r * 2 + mix(0.7, 2, whole); cx.stroke(); cx.strokeStyle = ink.step[3]; cx.lineWidth = r * 2; cx.stroke();
					if (whole > 0.2) { cx.globalAlpha *= whole; cx.beginPath(); cx.moveTo(sd * r * 0.42, -k * 0.94); cx.lineTo(sd * r * 0.42, k * 0.94); cx.strokeStyle = ink.step[Math.round((1 + Math.abs(t)) * 4)]; cx.lineWidth = r * 0.95; cx.stroke(); } cx.lineCap = 'butt';
				}
			}
			cx.globalAlpha = 1;
		}
		/* the clasp under the rock: a ring with a gate that swings open. It shuts again once the chain has gone. At the other end the flag's own eye, which the ridge draws, holds the last link */
		function clasp(x, y, r, open, ink, al) {
			cx.setTransform(Q, 0, 0, Q, x * Q, y * Q); cx.globalAlpha = al; cx.lineCap = 'round'; var w = r * 0.42, g0 = 0.42 * Math.PI, g1 = 1.06 * Math.PI;
			function arc(a, b) { cx.beginPath(); cx.arc(0, 0, r, a, b); } function both(go) { cx.strokeStyle = ink.deep; cx.lineWidth = w + 2; go(); cx.stroke(); }
			both(function () { arc(g1, g0 + TAU); }); cx.strokeStyle = ink.step[2]; cx.lineWidth = w; arc(g1, g0 + TAU); cx.stroke(); cx.strokeStyle = ink.step[7]; arc(-0.42 * Math.PI, 0.2 * Math.PI); cx.stroke();
			cx.save(); cx.translate(r * Math.cos(g1), r * Math.sin(g1)); cx.rotate(open * 1.25); cx.translate(-r * Math.cos(g1), -r * Math.sin(g1)); both(function () { arc(g0 + 0.06, g1); }); cx.strokeStyle = ink.step[5]; cx.lineWidth = w; arc(g0 + 0.06, g1); cx.stroke(); cx.restore(); cx.lineCap = 'butt'; cx.globalAlpha = 1;
		}
		/* what the island keeps off the paper below it */
		var dusk = null;
		function shade() { if (dusk) return dusk; dusk = el('canvas'); dusk.width = dusk.height = 64; var g = dusk.getContext('2d'), c = g.createRadialGradient(32, 32, 0, 32, 32, 32), ink = colour(night ? 'var(--mp-bg)' : 'var(--mp-hero)'), clear = colour('color-mix(in srgb,' + (night ? 'var(--mp-bg)' : 'var(--mp-hero)') + ' 0%,transparent)'); c.addColorStop(0, ink); c.addColorStop(0.35, colour('color-mix(in srgb,' + (night ? 'var(--mp-bg)' : 'var(--mp-hero)') + ' 66%,transparent)')); c.addColorStop(1, clear); g.fillStyle = c; g.fillRect(0, 0, 64, 64); return dusk; }
		function chain(r, P) {
			var g = soft(1 - P.a), t = r.f * ALL, unit = clamp(size.V / 180, 0.8, 1.16), pitch = 9.4 * unit, hx = P.x, hy = P.rest + size.hook * P.S, F = r.foot, n, i, whole = soft(part(g, 0.3, 0.86)), thin = (1 - part(g, 0.5, 0.95)) * clamp(1.75 - P.a, 0, 1) * (1 - p.near) * (1 - part(r.f, 0, 0.12));
			if (P.o < 0.02) return; var fy = F.off ? F.y : F.y - pitch * 0.2; if (t < 820 && (whole > 0.01 || thin > 0.01)) hang(F.x, fy, hx, hy + pitch * 0.5 * g, swing.q * mix(0.6, 1, g));
			/* one seen from afar: a string of beads in its own colour, with a light edge so that it is seen on the paper too */
			if (thin > 0.01) { cx.setTransform(Q, 0, 0, Q, 0, 0); cx.lineCap = cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(px[0], py[0]); for (i = 1; i <= AT; i++) cx.lineTo(px[i], py[i]); cx.globalAlpha = P.o * thin * 0.5; cx.strokeStyle = night ? r.ink.deep : r.ink.pale; cx.lineWidth = 3.4; cx.stroke(); cx.globalAlpha = P.o * thin * 0.95; cx.strokeStyle = night ? r.ink.step[6] : r.ink.step[3]; cx.lineWidth = 2.5; cx.setLineDash([0.01, 4.4]); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; cx.lineCap = 'butt'; }
			var al = P.o * whole;
			if (t < 820 && al > 0.01) {
				var list = links(pitch); n = list.length;
				if (t > 70) for (i = 0; i < n; i++) { /* it comes down link by link, the topmost first, and is gone before it is anywhere: into the paper's edge, or a hand's breadth down in front of it */
					var l = list[i], k = n - 1 - i, d = (t - 70 - Math.min(k * 8, 170 + k * 1.6)) / 1000; if (d <= 0) continue; var gap = over(land, l[0]) - pitch * 0.3 - l[1], fall = gap > 40 ? gap : 96, drop = 1500 * d * d; l[3] = 1 - soft(part(drop / fall, 0.42, 1));
					l[1] += Math.min(fall, drop); l[0] += (die(i) - 0.5) * 60 * d; l[2] += (die(i + 50) - 0.5) * 9 * d;
				}
				forge(list, pitch, r.ink, al, whole);
			}
			if (P.a < 1) clasp(hx, P.y + size.hook * P.S + pitch * 0.3, pitch * 0.6, soft(part(r.f, 0, 0.09)) * (1 - soft(part(r.f, 0.32, 0.5))), r.ink, al);
		}

		/* ---- the islands themselves: made when they are first seen ---- */
		function make(r) {
			if (r.live) return; r.node = el('div', 'sky-one'); r.lamp = el('i', 'sky-lamp'); r.live = window.Isle.live({ what: r.q.what, tone: r.q.tone, night: night, size: size.big }); r.node.appendChild(r.lamp); r.node.appendChild(r.live.node); r.node.setAttribute('aria-hidden', 'true'); box.appendChild(r.node); seat(r); r.a = r.h = r.zi = null;
		}
		var later = 0;
		function rest() { clearTimeout(later); later = setTimeout(function () { if (dead || raf) return rest(); var r = L.filter(function (x) { return !x.live; })[0]; if (r) { make(r); place(r); rest(); } }, 60); }

		function place(r) {
			var P = r.P = pose(r, wheel.x); if (P.o < 0.02 && !r.live) return; make(r); var st = r.node.style, off = P.o < 0.02; if (off !== r.off) { r.off = off; st.visibility = off ? 'hidden' : ''; } if (off) return;
			var a = clamp(P.d, -1.4, 1.4) * 0.52 + glide(part(r.f, 0.1, 1)) * TAU; st.transform = 'translate3d(' + P.x.toFixed(2) + 'px,' + P.y.toFixed(2) + 'px,0) scale(' + P.z.toFixed(4) + ')'; st.opacity = P.o.toFixed(3); var zi = 40 - Math.round(P.a * 4); if (zi !== r.zi) st.zIndex = r.zi = zi;
			if (r.a === null || Math.abs(a - r.a) > 0.01 || (!raf && a !== r.a)) { r.a = a; r.live.turn(a); } var lamp = soft(part(r.f, 0.45, 1)); if (lamp !== r.lit) { r.lit = lamp; r.lamp.style.opacity = lamp.toFixed(3); if (r.live.lamps) r.live.lamps(lamp); }
		}
		/* the light goes over with the walk: a step at a time, one island a frame, the front one first */
		function warm() { var best = null; L.forEach(function (r) { if (r.live && !r.off && r.P && r.h !== step() && (!best || r.P.a < best.P.a)) best = r; }); if (best) { best.h = step(); best.live.sun(best.h); return true; } return false; }
		function step() { return Math.round(hour * 14) / 14; }

		/* ---- the tag: the front island's name and when it ends, tied beside its chain on the side the chain does not lean to ---- */
		var shown = -1, side = '', wide = 0, tall = 0;
		function sayEnd(m) { return m == null ? 'No end date on record' : 'Ends ' + MON[((m % 12) + 12) % 12] + ' ' + Math.floor(m / 12); }
		function name() {
			var i = clamp(Math.round(wheel.x), 0, N - 1), r = L[i], P = r.P; if (!tag || !P) return; var left = r.foot.x > P.x + 30 && !r.foot.off, sd = left ? 'l' : 'r', open = left ? P.x - p.pl - 26 : W - p.pr - P.x - 26;
			if (i !== shown || sd !== side || Math.abs(open - tag.open) > 24) { if (i !== shown) { tag.textContent = ''; var b = el('b'), n = el('span'); b.textContent = r.q.name; n.textContent = r.say || sayEnd(r.q.end); tag.appendChild(b); tag.appendChild(n); tag.style.setProperty('--tn', 'var(' + (TONE[r.q.tone] || '--mp-hero-2') + ')'); tag.setAttribute('aria-label', r.q.name + ', ' + n.textContent + '. ' + (i + 1) + ' of ' + N); } shown = i; side = sd; tag.open = open; tag.className = 'sky-tag ' + sd; tag.style.maxWidth = clamp(open, 118, 236) + 'px'; wide = tag.offsetWidth; tall = tag.offsetHeight; }
			var y = P.y + size.hook * P.S + 12, x = left ? P.x - 16 - wide : P.x + 16, c = clamp((0.44 - P.a) / 0.26, 0, 1) * Math.min(1, P.o * 1.2); x = clamp(x, p.pl + 8, Math.max(p.pl + 8, W - p.pr - wide - 8)); tag.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; tag.style.opacity = c.toFixed(3); tag.style.visibility = c < 0.02 ? 'hidden' : '';
		}

		/* ---- draw ---- */
		function draw() {
			dirty = false; if (!W || !H || !N) return; L.forEach(place); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); var vis = L.filter(function (r) { return r.P && r.P.o >= 0.02; }).sort(function (a, b) { return b.P.a - a.P.a; }), i;
			cx.save(); cx.setTransform(Q, 0, 0, Q, 0, 0); cx.beginPath(); var sea = Math.max.apply(null, land); cx.moveTo(-4, sea); for (i = 0; i < land.length; i++) cx.lineTo(i * CELL, land[i]); cx.lineTo(W + 4, sea); cx.closePath(); cx.clip(); vis.forEach(function (r) { var P = r.P, w = P.half * mix(1.9, 2.3, P.lift), h = w * 0.27, x = P.x - P.half * 0.18; cx.globalAlpha = P.o * mix(0.34, 0.2, P.lift); cx.drawImage(shade(), x - w / 2, over(land, x) + 5 - h * 0.28, w, h); }); cx.restore(); cx.globalAlpha = 1;
			vis.forEach(function (r) { chain(r, r.P); }); name(); say('frame');
		}

		/* ---- time ---- */
		function wake() { if (!raf && !dead && seen && !document.hidden) { last = last || performance.now(); raf = requestAnimationFrame(tick); } }
		function touch() { dirty = true; wake(); }
		function tick() {
			raf = 0; if (dead) return; var t = performance.now(), dt = clamp((t - last) / 1000, 0, 0.05), live = false, k, x, f, m = wheel, moved = false; last = t;
			for (k in tw) { x = tw[k]; f = clamp((t - x.t) / x.ms, 0, 1); p[k] = f >= 1 ? x.b : mix(x.a, x.b, k === 'rise' ? f : glide(f)); dirty = true; if (f >= 1) delete tw[k]; else live = true; if (k !== 'near' && k !== 'rise') layout(); }
			if (m.s) { var c = m.s, q = (t - c.t) / 1000, E = Math.exp(-c.z * c.w * q), wd = c.w * Math.sqrt(1 - c.z * c.z), co = Math.cos(wd * q), si = Math.sin(wd * q), d = E * (c.a * co + c.b * si); m.v = E * ((c.b * wd - c.z * c.w * c.a) * co - (c.a * wd + c.z * c.w * c.b) * si); m.x = m.to + d; dirty = moved = true; if (q > 0.25 && Math.abs(d) < 0.0009 && Math.abs(m.v) < 0.012) { m.x = m.to; m.v = 0; m.s = null; } else live = true; }
			if (held && held.on) { live = moved = true; if (t - held.t > 60) m.v *= 0.8; }
			L.forEach(function (r) { if (r.f === r.to) return; f = clamp((t - r.t) / r.ms, 0, 1); r.f = f >= 1 ? r.to : mix(r.from, r.to, f); dirty = true; if (r.f !== r.to) live = true; });
			/* what hangs lags behind, then comes to rest once */
			if (dt > 0) { var acc = clamp((m.v - wasV) / dt, -60, 60), n = Math.ceil(dt / 0.008), h = dt / n; wasV = m.v; if (calmed()) swing.q = swing.v = 0; else { for (x = 0; x < n; x++) { swing.v += (-52 * swing.q - 7.4 * swing.v + acc * 0.16) * h; swing.q = clamp(swing.q + swing.v * h, -0.5, 0.5); } if (Math.abs(swing.q) > 0.0012 || Math.abs(swing.v) > 0.01) live = dirty = true; else if (swing.q) { swing.q = swing.v = 0; dirty = true; } } }
			if (warm()) live = true; if (dirty) draw(); if (moved) say('slide', m.x); if (live || dirty) wake(); else { last = 0; settle(); }
		}
		/* at rest: every island at its true angle, the rest of them made while nobody is waiting */
		function settle() { L.forEach(function (r) { if (r.live && !r.off && r.P) { var a = clamp(r.P.d, -1.4, 1.4) * 0.52; if (Math.abs((r.a % TAU) - a) > 0.0005) { r.a = a; r.live.turn(a); } } }); rest(); }
		function move(to, ms) { Object.keys(to).forEach(function (k) { if (!ms || calmed()) { delete tw[k]; p[k] = to[k]; } else if (p[k] !== to[k] || tw[k]) tw[k] = { a: p[k], b: to[k], t: performance.now(), ms: ms }; }); touch(); }
		function spring(to, ms) { var m = wheel; m.to = to; if (calmed() || ms === 0) { m.x = to; m.v = 0; m.s = null; wasV = 0; touch(); return; } var z = 0.8, om = TAU / (clamp(ms || 640, 200, 2000) / 1000), a = m.x - to; m.s = { t: performance.now(), z: z, w: om, a: a, b: (m.v + z * om * a) / (om * Math.sqrt(1 - z * z)) }; touch(); }
		function face(hand, quiet) { var f = clamp(Math.round(held ? wheel.x : wheel.to), 0, N - 1); if (f !== front) { front = f; if (!quiet) say('front', L[f].id, { hand: !!hand }); } }

		/* ---- the hand: 3a's, for a row that has two ends ---- */
		var held = null, slop = 8, quiet = 0, roll = 0, rolled = null;
		function perStep() { var i = clamp(Math.round(wheel.x), 0, N - 1), a = pose(L[i], wheel.x - 0.03).x, b = pose(L[i], wheel.x + 0.03).x; return Math.max(90, Math.abs(b - a) / 0.06); }
		function give(x) { var n = N - 1; return x < 0 ? -0.22 * (1 - Math.exp(x * 1.4)) : x > n ? n + 0.22 * (1 - Math.exp((n - x) * 1.4)) : x; }
		function land1(v) {
			var m = wheel, from = Math.round(held ? held.from : m.to), to = Math.round(m.x + v * 0.09); if (Math.abs(v) > 0.55 && to === Math.round(m.x) && (v > 0 ? m.x - to : to - m.x) > (Math.abs(v) > 2.5 ? 0 : 0.1)) to += v > 0 ? 1 : -1;
			to = clamp(clamp(to, from - 3, from + 3), 0, N - 1); m.v = v; spring(to, 640);
		}
		function spot(e) { var b = host.getBoundingClientRect(), k = b.width / W || 1; return { x: (e.clientX - b.left) / k, y: (e.clientY - b.top) / k }; }
		function under(q) { var got = null; L.forEach(function (r) { var P = r.P; if (!P || P.o < 0.3 || (got && got.P.a < P.a)) return; if (Math.abs(q.x - P.x) < Math.max(24, P.half) && q.y > P.y - size.top * P.S - 4 && q.y < P.y + size.hook * P.S + 6) got = r; }); return got; }
		/* the sky is ours down to the paper; the walker, a slider, a sheet and any button that is not the tag keep their own */
		function ours(e, q) {
			var t = e.target; if (!N || !host.contains(t)) return false; if (tag && tag.contains(t)) return true; if (t.closest && t !== host && t.closest('button,a,label,summary,input,select,textarea,[role=slider],[data-still],.sht')) return false; var g = under(q); if (g && g.P.a < 0.5) return true;
			if (ridge && ridge.x) { var wx = ridge.x(ridge.t), wy = ridge.y(ridge.t); if (Math.abs(q.x - wx) < 28 && q.y > wy - 78) return false; } return q.y < over(land, q.x) - 26;
		}
		function down(e) {
			if (dead || held || e.cancelBubble || (e.pointerType === 'mouse' && e.button)) return; var q = spot(e); /* cancelBubble: the ridge has taken this finger */ if (!ours(e, q)) return; e.stopPropagation(); var m = wheel, was = !!m.s && Math.abs(m.v) > 0.25;
			held = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), on: false, from: m.to, was: was, log: [], last: 0, raw: m.x, tag: tag && tag.contains(e.target) }; if (was) { m.s = null; m.v = 0; }
		}
		function drag(e) {
			if (!held) { if (e.pointerType === 'mouse' && !e.buttons) { var q = spot(e), us = ours(e, q), g = us && under(q); host.classList.toggle('sky-point', !!g); host.classList.toggle('sky-grab', us && !g); } return; }
			if (e.pointerId !== held.id) return; var dx = e.clientX - held.x, m = wheel, t = performance.now();
			if (!held.on) { if (Math.abs(e.clientY - held.y) > slop && Math.abs(e.clientY - held.y) > Math.abs(dx)) held.far = true; if (Math.abs(dx) < slop) return; held.on = true; held.x += dx > 0 ? slop : -slop; dx = e.clientX - held.x; held.raw = m.x; m.s = null; host.classList.add('sky-held'); try { host.setPointerCapture(e.pointerId); } catch (x) {} }
			/* one to one: every px of the finger is a px of what is in front */
			var d = dx - held.last; held.last = dx; held.raw -= d / perStep(); var x0 = m.x; m.x = give(held.raw); held.log.push([t, m.x]); while (held.log.length > 2 && t - held.log[0][0] > 90) held.log.shift(); var a = held.log[0]; m.v = t > a[0] ? (m.x - a[1]) / Math.max(0.012, (t - a[0]) / 1000) : (m.x - x0) / 0.016; held.t = t; face(true); touch();
		}
		function up(e, gone) {
			if (!held || e.pointerId !== held.id) return; var h = held, m = wheel, v = performance.now() - h.t > 90 ? 0 : clamp(m.v, -12, 12); host.classList.remove('sky-held');
			if (h.on) { land1(v); held = null; quiet = performance.now(); face(true); return; } held = null; if (h.was) { spring(clamp(Math.round(m.x), 0, N - 1), 520); face(true); return; }
			if (gone || h.far || h.tag || Math.hypot(e.clientX - h.x, e.clientY - h.y) >= slop) return; var g = under(spot(e)); if (!g) return; if (g.i === front) say('press', g.id, { hand: true }); else go(g.id, null, true);
		}
		/* a wheel or two fingers sideways turn it as a finger would; it settles when they stop */
		function spin(e) {
			if (dead || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !ours(e, spot(e))) return; e.preventDefault(); var m = wheel, t = performance.now(), k = e.deltaMode ? 16 : 1; if (!rolled) { if (Math.abs(e.deltaX) < 3 || t - quiet < 420) { quiet = Math.max(quiet, t - 300); return; } rolled = { raw: m.x, from: m.to, peak: 0 }; }
			var d = Math.abs(e.deltaX * k); rolled.peak = Math.max(rolled.peak, d); m.s = null; var x0 = m.x; rolled.raw = clamp(rolled.raw + e.deltaX * k / perStep(), rolled.from - 1.2, rolled.from + 1.2); m.x = give(rolled.raw); m.v = clamp((m.x - x0) / 0.016, -5, 5); touch(); clearTimeout(roll);
			var end = function () { if (!rolled) return; var f = Math.round(rolled.from), to = f + Math.round(clamp((m.x - f) * 1.7, -1, 1)); rolled = null; quiet = performance.now(); m.v = clamp(m.v, -3, 3); spring(clamp(to, 0, N - 1), 640); face(true); }; if ((d < rolled.peak * 0.3 && Math.abs(m.x - rolled.from) > 0.25) || Math.abs(m.x - rolled.from) >= 1.1) end(); else roll = setTimeout(end, 90);
		}
		function key(e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); go(d, null, true); }
		function click(e) { e.stopPropagation(); if (performance.now() - quiet < 300 && e.detail) return; say('press', L[front].id, { hand: true }); }
		function go(to, more, hand) {
			if (!N) return s; var m = wheel, i = typeof to === 'number' && idx[to] == null ? clamp(Math.round(m.to) + to, 0, N - 1) : idx[to], ms = more && more.ms != null ? more.ms : typeof to === 'number' ? 760 : 800; if (i == null) return s;
			if (i === Math.round(m.to) && typeof to === 'number' && !m.s && ms) { m.v = to * 1.6; spring(i, 640); return s; } /* at an end it gives a little */
			if (held) { held = null; host.classList.remove('sky-held'); } /* a very far one: the last few steps of the way are shown */ if (Math.abs(i - m.x) > 9 && ms && !calmed()) { m.x = i + (i > m.x ? -4 : 4); p.rise = 0.3; tw.rise = { a: 0.3, b: 1, t: performance.now(), ms: 420 }; } spring(i, ms); face(hand, more && more.quiet); if (calmed() || ms === 0) draw(); return s;
		}

		/* ---- what the page may ask ---- */
		s.on = function (k, f) { (ears[k] = ears[k] || []).push(f); return s; };
		s.go = function (to, more) { return go(to, more, false); };
		s.near = function (id, ms) { if (id != null && idx[id] != null && idx[id] !== front) go(id, null, false); move({ near: id == null ? 0 : 1 }, ms == null ? 780 : ms); s.nearer = id == null ? null : id; return s; };
		s.free = function (id, on, ms) { var r = L[idx[id]]; if (!r) return s; on = on === false ? 0 : 1; if (r.to === on && r.f === on) return s; if (ms === 0 || calmed()) { r.f = r.to = on; r.a = null; if (seen && W) { draw(); } touch(); return s; } if (r.to === on) return s; r.from = r.f; r.to = on; r.t = performance.now(); r.ms = Math.max(1, (ms || ALL) * Math.abs(on - r.f)); touch(); return s; };
		s.is = function (id) { var r = L[idx[id]]; return !!r && r.to === 1; };
		s.at = function (id) { var r = L[idx[id]]; if (!r || !W) return null; var P = r.P || pose(r, wheel.x); return { x: P.x, y: P.y, r: P.half, front: r.i === front, seen: P.o > 0.3, top: P.y - (TOP[r.q.what] || 0.42) * P.S, hook: { x: P.x, y: P.y + size.hook * P.S }, lean: r.foot.x < P.x ? -1 : 1 }; };
		s.visible = function (id) { var a = s.at(id); return !!a && a.seen; };
		s.say = function (id, words) { var r = L[idx[id]]; if (r) { r.say = words; if (r.i === shown) { shown = -1; touch(); } } return s; };
		s.pad = function (q, ms) { move({ pt: q.top || 0, pr: q.right || 0, pb: q.bottom || 0, pl: q.left || 0, pf: q.front == null ? q.top || 0 : q.front }, ms || 0); if (!ms) s.fit(); return s; };
		s.sun = function (h) { hourSet = true; hour = clamp(h, 0, 1); touch(); return s; };
		s.dark = function (on) { night = !!on; ramps(); L.forEach(function (r) { if (r.live) r.live.night(night); }); touch(); return s; };
		s.fit = function () {
			W = host.clientWidth; H = host.clientHeight; if (!W || !H) return s; Q = Math.min(2, window.devicePixelRatio || 1); var w = Math.round(W * Q), h = Math.round(H * Q); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
			measure(); survey(true); feet(); layout(); survey(true); layout(); shown = -1; draw(); return s;
		};
		s.arrive = function () { if (calmed() || !N) return s; p.rise = 0; tw.rise = { a: 0, b: 1, t: performance.now(), ms: 760 }; wheel.x = wheel.to - (wheel.to ? 0.55 : -0.55); wheel.v = 0; spring(wheel.to, 1150); wasV = 0; return s; };
		s.stop = function () { L.forEach(function (r) { r.f = r.to; }); Object.keys(tw).forEach(function (k) { p[k] = tw[k].b; delete tw[k]; }); wheel.x = wheel.to; wheel.v = 0; wheel.s = null; swing.q = swing.v = 0; draw(); return s; };
		var ear = [['pointerdown', down, true], ['pointermove', drag, true], ['pointerup', function (e) { up(e); }, true], ['pointercancel', function (e) { up(e, true); }, true], ['wheel', spin, { passive: false }]];
		ear.forEach(function (x) { host.addEventListener(x[0], x[1], x[2]); }); if (tag) { tag.addEventListener('click', click); tag.addEventListener('keydown', key); tag.addEventListener('dragstart', function (e) { e.preventDefault(); }); }
		/* the ground moved (a sheet folds, a mountain is lifted, the walk goes on): the feet stay on their flags in the same frame */
		var busy = false; function ground() { if (dead || busy || !W) return; busy = true; if (!hourSet && ridge) hour = clamp((ridge.t - now0) / (end0 - now0), 0, 1); survey(); feet(); draw(); busy = false; wake(); }
		if (ridge && ridge.on) ridge.on('frame', ground);
		var io = new IntersectionObserver(function (a) { seen = a[a.length - 1].isIntersecting; if (seen) { last = 0; touch(); } }), ro = new ResizeObserver(function () { if (host.clientWidth !== W || host.clientHeight !== H) { s.fit(); requestAnimationFrame(function () { if (!dead) s.fit(); }); } }); io.observe(host); ro.observe(host); function back() { if (!document.hidden) { last = 0; touch(); } } document.addEventListener('visibilitychange', back);
		s.free_all = function () { dead = true; if (raf) cancelAnimationFrame(raf); clearTimeout(later); clearTimeout(roll); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', back); ear.forEach(function (x) { host.removeEventListener(x[0], x[1], x[2]); }); host.classList.remove('sky-held', 'sky-grab', 'sky-point'); L.forEach(function (r) { if (r.live && r.live.free) r.live.free(); r.live = null; }); box.remove(); };
		Object.defineProperty(s, 'front', { enumerable: true, get: function () { return N ? L[front].id : null; } });

		ramps(); s.fit();
		if (window.Isle && window.Isle.ready) window.Isle.ready.then(function () { if (!dead) touch(); });
		return s;
	};
})();
