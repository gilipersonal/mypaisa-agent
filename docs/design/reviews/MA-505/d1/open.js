/* MA-505, option d1: a loan with one balance and nothing else. One hill, as high as what was left, before the sun is up and with mist all round it. The walker stands on top with a lantern; the finger moves its light,
   and the light finds three blank signposts, the payment, the rate and the end, each a way to add it. Nothing is drawn that is not known: the hill has no steps and the ground no years. A payment may be tried:
   its steps are drawn down the hill in a broken line, and they go when it is let go of. */
(function () {
	'use strict';
	var K = window.K, D = window.D, P = window.Paper, el = D.el, sv = P.sv, pt = P.pt, r1 = P.r1, clamp = P.clamp, mix = P.mix, R = K.data, st = {}, KEYS = ['balance', 'payment', 'rate', 'ends'], SIGNS = ['payment', 'rate', 'ends'];
	R.stats.rows.forEach(function (r) { st[r.id] = r; }); var left = R.value.n, found = {}, page = null, tried = 0, foot = null;
	var ICON = { payment: 'paid', rate: 'layers', ends: 'flag' }, WORD = { payment: 'The payment', rate: 'The rate', ends: 'The end' }, ADD = { payment: 'Add the payment', rate: 'Add the rate', ends: 'Add the end' };
	var TRY = [0]; (function () { for (var p = 4500; p <= 30000; p += p < 10000 ? 500 : p < 20000 ? 1000 : 2000) TRY.push(p); })();
	function inr(n) { return '₹' + n.toLocaleString('en-IN'); } function many(p) { return Math.ceil(left / p); } function seen() { return SIGNS.filter(function (k) { return found[k]; }).length; }

	/* ---------- the hill ---------- */
	function Hill(o) {
		var c = { at: o.at, playing: false }, ears = {}, w = null, G = {}, thing = null, kn = 0, tilt = 0, lx = 0, ly = 0, tx = 0, ty = 0, glow = 1, gather = 1, held = false, used = false, trying = 0;
		c.on = function (k, f) { (ears[k] = ears[k] || []).push(f); return c; }; function say(k, a, b) { (ears[k] || []).forEach(function (f) { f(a, b); }); }
		function top(x) { var q = G.side, i; for (i = 1; i < q.length; i++) if (x <= q[i][0]) { var a = q[i - 1], b = q[i]; return w.B - G.tall * mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return w.B; } c.top = top;

		function fit(W, H, big) {
			var U = big ? o.use() : W; Object.assign(G, big ? { use: U, tall: Math.min(206, (H - 140) * 0.47), peak: U * 0.35, shore: U * 0.79, px: Math.round(Math.min(222, (H - 140) * 0.505)), ix: U * 0.86, far: 0.9, S: 1.02, lit: 168 } : { use: U, tall: Math.round(clamp((H - 150) * 0.44, 60, 176)), peak: U * 0.37, shore: U * 0.86, px: Math.round(clamp((H - 150) * 0.46, 80, 176)), ix: U * 0.8, far: 0.92, S: 0.8, lit: 112 });
			var a = G.peak, b = G.shore, l = big ? -U * 0.3 : -U * 0.42, s = [[l, 0], [l * 0.5, 0.2], [l * 0.16, 0.3], [a * 0.34, 0.53], [a * 0.52, 0.585], [a * 0.78, 0.86], [a * 0.92, 1], [a * 1.14, 1], [mix(a, b, 0.3), 0.8], [mix(a, b, 0.42), 0.68], [mix(a, b, 0.56), 0.585], [mix(a, b, 0.72), 0.34], [mix(a, b, 0.86), 0.12], [b, 0]]; G.side = s;
			return { ground: big ? 140 : 156, sunx: Math.round(U * (big ? 0.99 : 0.9)), sun: big ? 46 : 28, noon: 0.9, walker: G.S, clouds: [[0.06, 0.34, 130], [0.3, 0.16, 96], [0.56, 0.3, 70]], gull: 0, cams: [-60, 60], hills: [{ f: 0.16, high: big ? 196 : 130, wide: big ? 104 : 70, cls: 'a', end: U * 0.9 }, { f: 0.4, high: big ? 132 : 88, wide: big ? 74 : 50, cls: 'b', end: U * 0.72 }] };
		}
		function draw() {
			var B = w.B, H = w.H, big = w.big, s = G.side, x0 = s[0][0], x1 = s[s.length - 1][0], hi = G.tall, defs = sv('defs'), d = 'M' + pt(s[0][0], B), i;
			/* the silhouette: soft shoulders, one cut edge */
			for (i = 1; i < s.length - 1; i++) { var a = s[i], b = s[i + 1]; d += ' Q' + pt(a[0], B - a[1] * hi) + ' ' + (i === s.length - 2 ? pt(b[0], B) : pt((a[0] + b[0]) / 2, B - (a[1] + b[1]) / 2 * hi)); }
			G.fogs = [];
			var back = w.plane(0.72, 'o-back'), bx = G.peak + (G.shore - G.peak) * 0.5; P.mist(w, back, '', -300, w.W + 300, B - hi - 30, hi + 70, [[G.peak - 190, B - hi * 0.42, 190, 26], [bx + 40, B - hi * 0.3, 210, 22], [G.peak, B - 6, 320, 30]]);
			var sea = w.plane(1, 'w-sea'); w.sea(sea, x1 - 40, B); w.road(B);
			G.chain = w.stage.appendChild(sv('svg', { 'class': 'w-chain', width: w.W, height: H, viewBox: '0 0 ' + w.W + ' ' + H, 'aria-hidden': 'true' }, [sv('path', { 'class': 'c1' }), sv('path', { 'class': 'c2' }), sv('path', { 'class': 'c3' })])); G.links = K.$$('path', G.chain);
			G.seat = w.stage.appendChild(el('div', 'w-seat'));
			var pl = w.plane(1, 'w-ridge'); w.svg(pl, '', x0 - 30, x1 + 30, B - hi - 30, hi + 30, [defs, sv('path', { d: d + ' Z', 'class': 'w-sh', filter: w.blur(defs, 9, [x0 - 40, B - hi - 30, x1 - x0 + 80, hi + 40]) })]);
			var hole = pl.n.appendChild(el('div', 'w-in', null, { css: 'left:' + r1(x0) + 'px;top:0;width:' + r1(x1 - x0) + 'px;height:' + B + 'px' })); hole.style.clipPath = 'path("' + d.replace(/(-?[\d.]+) (-?[\d.]+)/g, function (m, x, y) { return r1(+x - x0) + ' ' + y; }) + ' Z")'; G.deep = []; var gid = w.id();
			P.range({ x0: x0, x1: x1 + 60, cliff: false, B: B, lay: 'big', seed: P.seedOf('hill'), deep: [0, 0, 0, 0, 0], cam0: 0, eye: 0, snow: B - hi * 2, pines: big ? 15 : 11, blur: 'none', top: function (x) { return top(clamp(x, x0, x1)) + 2; } }).forEach(function (q, i) {
				var df = sv('defs', {}, [sv('linearGradient', { id: gid + i, gradientUnits: 'userSpaceOnUse', x1: 0, y1: r1(B - hi * 0.7), x2: 0, y2: B }, [sv('stop', { offset: 0, 'class': 'ms0' }), sv('stop', { offset: 1, 'class': 'ms1' })])]), bl = w.blur(df, 5, [x0 - 80, B - hi - 30, x1 - x0 + 220, hi + 60]); K.$$('.rg-s.b', q.g).forEach(function (n) { n.setAttribute('filter', bl); }); q.g.appendChild(sv('rect', { x: x0 - 60, y: r1(B - hi * 0.7), width: x1 - x0 + 180, height: r1(hi * 0.7), fill: 'url(#' + gid + i + ')' }));
				hole.appendChild(sv('svg', { width: r1(x1 - x0 + 160), height: r1(hi + 30), viewBox: r1(x0 - 60) + ' ' + r1(B - hi - 30) + ' ' + r1(x1 - x0 + 160) + ' ' + r1(hi + 30), style: 'left:-60px;top:' + r1(B - hi - 30) + 'px', 'aria-hidden': 'true' }, [df, q.g])); G.deep.push(hole.lastChild);
			});
			w.svg(pl, '', x0 - 20, x1 + 20, B - hi - 20, hi + 24, [sv('path', { d: d, 'class': 'sh-t' }), sv('path', { d: d, 'class': 'sh-e' })]);
			/* the ground, with nothing written on it */
			var gp = w.plane(1, 'w-ground'), a0 = -120, gx = x1 + 8, q = H - B, body = 'M' + pt(a0, B) + ' L' + pt(gx - 1, B) + ' q-7 7 -2 14 t-6 15 t-3 ' + r1(q - 29) + ' L' + pt(a0, H) + ' Z'; w.svg(gp, 'rz-ground', a0, x1 + 30, B - 2, q + 2, [sv('path', { d: body, 'class': 'gr-s', transform: 'translate(9 0)' }), sv('path', { d: body, 'class': 'gr-a' }), sv('path', { d: 'M' + pt(a0, B) + ' L' + pt(gx - 1, B), 'class': 'gr-e' })]); gp.n.appendChild(sv('svg', { 'class': 'w-mark moor', width: 10, height: 10, style: 'left:' + r1(x1 + 2) + 'px;top:' + B + 'px', 'aria-hidden': 'true' }, [sv('path', { d: 'M0 3 V-11', 'class': 'pst' }), sv('ellipse', { cx: 0, cy: -8, rx: 6, ry: 3.2, 'class': 'rg' })]));
			/* three posts with nothing written on them */
			G.posts = {}; [['payment', mix(G.peak, G.shore, 0.5), 1], ['rate', G.peak * 0.44, 0.9], ['ends', mix(G.peak, G.shore, 0.9), 1.12]].forEach(function (p) { var x = p[1], y = top(x) + 4, n = sv('svg', { 'class': 'w-mark sign' + (found[p[0]] ? ' lit' : ''), width: 10, height: 10, style: 'left:' + r1(x) + 'px;top:' + r1(y) + 'px', 'aria-hidden': 'true' }, [sv('defs', {}, [sv('radialGradient', { id: gid + p[0] }, [sv('stop', { offset: 0.2, 'class': 'sg0' }), sv('stop', { offset: 1, 'class': 'sg1' })])]), sv('g', { transform: 'scale(' + p[2] * (big ? 1.16 : 1) + ')' }, [sv('circle', { cx: 0, cy: -34, r: 46, fill: 'url(#' + gid + p[0] + ')', 'class': 'sg-g' }), sv('path', { d: 'M0 2 V-44', 'class': 'mk-h' }), sv('path', { d: 'M0 2 V-46', 'class': 'sg-p' }), sv('path', { d: 'M-22 -46 L-19 -48 H19 L23 -45 L22 -25 L-20 -23 L-23 -26 Z', 'class': 'sg-b' }), sv('path', { d: 'M-13 -35.5 H13', 'class': 'sg-l' })])]); pl.n.appendChild(n); G.posts[p[0]] = { n: n, x: x, y: y, s: p[2] * (big ? 1.16 : 1) }; });
			G.who = P.walker(w.stage, w.S, w.night);
			/* mist in front of the hill, and the dark the lantern looks into: a sheet with a round clear place in it, moved about */
			var fr = w.plane(1.5, 'o-mist'); P.mist(w, fr, '', -400, w.W + 400, B - hi * 0.9, hi * 0.9 + 90, [[G.peak - G.use * 0.26, B - hi * 0.2, G.use * 0.34, 34], [G.peak + G.use * 0.2, B - hi * 0.1, G.use * 0.36, 30], [G.shore + 30, B + 8, G.use * 0.3, 26], [G.peak - 40, B + 14, G.use * 0.5, 28]]);
			G.beam = w.stage.appendChild(el('div', 'o-beam')); G.veil = w.stage.appendChild(el('div', 'o-veil', null, { css: '--r:' + G.lit + 'px;width:' + 2 * (w.W + 200) + 'px;height:' + 2 * (H + 200) + 'px;left:' + -(w.W + 200) + 'px;top:' + -(H + 200) + 'px' })); G.spot = w.stage.appendChild(el('div', 'o-spot', null, { css: '--r:' + G.lit + 'px' }));
			G.tp = w.plane(1, 'o-try'); G.try = w.svg(G.tp, '', G.peak - 10, G.peak + w.W, B - hi - 10, hi + 20, [sv('path', { 'class': 'u' }), sv('path', { 'class': 'h' }), sv('path', { 'class': 'l' })]);
			P.near(w, 2.1, 'n1', 'openfront', big ? 52 : 50, big ? 24 : 26, big ? 40 : 30, big ? 200 : 140);
			if (!used) { var p = rest(); lx = tx = p[0]; ly = ty = p[1]; } seat(); steps();
		}
		/* where the light lies when nobody moves it: at the walker's feet, a little down the hill */
		function rest() { return [G.peak + (w.big ? 44 : 24), top(G.peak) - (w.big ? 12 : 8)]; }
		function seat() { if (thing) { G.seat.appendChild(thing.node); thing.size(G.px); thing.again(); } else { thing = c.thing = window.Thing({ host: G.seat, size: G.px, what: 'letter', country: 'IN', tone: 'c3', onswap: function () { w.paint(); say('frame'); }, angle: -0.42 }); thing.ready(function () { w.paint(); say('frame'); }); } }

		/* ---- a payment tried: a step for each, as high as it would take off, down to nothing ---- */
		function steps() {
			var d = '', x0 = 0; c.end = null; if (trying && !D.hidden) { var n = many(trying), dx = (G.shore - G.peak - 20) / 40, x = G.peak + (w.big ? 20 : 12), y = w.B - G.tall, k = G.tall / left, v = left, i; x0 = x; d = 'M' + pt(x, y); for (i = 0; i < n; i++) { v = Math.max(0, v - trying); x += dx; d += ' H' + r1(x) + ' V' + r1(w.B - v * k); } c.end = { x: x, y: w.B, n: n }; } K.$$('path', G.try).forEach(function (p) { p.setAttribute('d', d && p.getAttribute('class') === 'u' ? d + ' H' + r1(x0) + ' Z' : d); }); w.stage.classList.toggle('trying', !!d); say('frame');
		}
		c.try = function (p) { trying = p; steps(); };

		function frame() {
			var U = G.use; w.cam = clamp((lx / U - 0.4) * 46, -34, 34) * (1 - kn); w.day = seen() / 3 * 0.3;
			var px = G.px, k = G.far, h = thing.hook, B = w.B, x = G.ix - w.cam * 0.5, y = B - G.tall - (h.y - 0.5) * px * k; if (kn) { x = mix(x, U / 2, kn); y = mix(y, B * (w.big ? 0.55 : 0.58), kn); k = mix(k, w.big ? 1.7 : 1.5, kn); }
			G.seat.style.zIndex = kn > 0.3 ? 3 : ''; thing.node.style.transform = 'translate3d(' + (x - px / 2).toFixed(1) + 'px,' + (y - px / 2).toFixed(1) + 'px,0) scale(' + k.toFixed(4) + ')'; thing.turn(-0.42 + tilt + (1 - kn) * clamp((lx / U - 0.5) * 0.24, -0.16, 0.16)); c.isle = { x: x, y: y, k: k, r: px * k / 2 };
			var ax = G.shore + 2 - w.cam, ay = B - 8, hx = x + (h.x - 0.5) * px * k, hy = y + (h.y - 0.5) * px * k - 4, op = 1 - P.smooth(kn * 2), d = 'M' + pt(hx, hy) + ' Q' + pt((hx + ax) / 2 + 10, (hy + ay) / 2 + 22) + ' ' + pt(ax, ay); G.chain.style.opacity = op; G.links.forEach(function (l) { l.setAttribute('d', d); });
			var mx = G.peak - w.cam, my = B - G.tall + 2, S = w.S, turn = lx < mx - 24 ? -1 : 1, gx = mx + 18 * S * turn, gy = my - 20 * S; c.man = { x: mx, y: my }; G.who.go(0, false, 0); G.who.light(0.1); G.who.man.style.transform = 'translate3d(' + r1(mx) + 'px,' + r1(my) + 'px,0) scale(' + turn + ',1)'; G.who.man.style.opacity = 1 - kn; G.who.glow.style.transform = 'translate3d(' + r1(gx) + 'px,' + r1(gy) + 'px,0)'; G.who.glow.style.opacity = (1 - kn) * glow;
			var far = Math.hypot(lx - gx, ly - gy), an = Math.atan2(ly - gy, lx - gx), on = (1 - kn) * gather, clear = seen() === 3; G.beam.style.transform = 'translate3d(' + r1(gx) + 'px,' + r1(gy) + 'px,0) rotate(' + an.toFixed(4) + 'rad) scale(' + (far / 100).toFixed(4) + ',' + clamp(far / 190, 0.25, 1.1).toFixed(3) + ')'; G.beam.style.opacity = on * clamp((far - 30) / 70, 0, 1) * glow;
			G.veil.style.transform = 'translate3d(' + r1(lx) + 'px,' + r1(ly) + 'px,0)'; G.veil.style.opacity = on * (clear ? 0.34 : 1); G.spot.style.transform = 'translate3d(' + r1(lx) + 'px,' + r1(ly) + 'px,0)'; G.spot.style.opacity = on * glow;
			c.light = { x: lx, y: ly }; say('frame');
		}
		/* the light comes after the finger, a little behind it, as a lamp swung on its ring does */
		function tick() { var dx = tx - lx, dy = ty - ly; if (Math.abs(dx) + Math.abs(dy) < 0.4) { lx = tx; ly = ty; return false; } var s = held ? 0.42 : 0.2; lx += dx * s; ly += dy * s; look(); return true; }
		function near(x, y) { var best = null, b = 1e9; SIGNS.forEach(function (k) { var p = G.posts[k], q = Math.hypot(x - (p.x - w.cam), y - (p.y - 34 * p.s)); if (q < b) { b = q; best = k; } }); return { k: best, d: b }; }
		function look() { var n = near(lx, ly); if (n.d < (w.big ? 62 : 48) && c.at !== n.k) { light(n.k); c.at = n.k; say('step', n.k); } }
		function light(k) { if (!k || !G.posts[k]) return; if (!found[k]) { found[k] = true; G.posts[k].n.classList.add('lit'); say('found', k); } }
		function to(x, y) { used = true; tx = clamp(x, 10, G.use - 10); ty = clamp(y, 20, w.B + 10); if (K.reduced()) { lx = tx; ly = ty; look(); w.paint(); } else w.wake(); }
		c.go = function (k) { if (kn) c.near(false); held = false; var p = k === 'balance' ? rest() : [G.posts[k].x - w.cam, G.posts[k].y - 32 * G.posts[k].s]; c.at = k; say('step', k); to(p[0], p[1]); light(k); return w.move('rest', 380, function () {}, function () { say('rest', k); }); };
		c.ease = function (on) { glow = on; };

		var grab = null, hand = {
			down: function () { grab = null; }, start: function (p) { if (kn) { grab = tilt; return; } held = true; w.stage.classList.add('held'); to(p.x, p.y); },
			pan: function (p, d) { if (kn) { tilt = clamp(grab + d.x * 0.008, -2.8, 2.8); w.wake(); return; } to(p.x, p.y); },
			up: function (p, d) { if (kn) { var a = tilt, v = clamp(d.v, -2, 2); w.move('spin', 420, function (q) { tilt = clamp(a + v * 0.7 * P.out(q), -2.8, 2.8); }); return; } held = false; w.stage.classList.remove('held'); var n = near(tx, ty); if (n.d < (w.big ? 70 : 56)) { c.go(n.k); return; } say('rest', c.at); },
			press: function (p) { if (kn) { c.near(false); return; } var I = c.isle, n = near(p.x, p.y); if (n.d < 46) { c.go(n.k); return; } if (Math.hypot(p.x - I.x, p.y - I.y) < I.r * 0.78) { c.near(true); return; } to(p.x, p.y); },
			hover: function (p) { if (!kn && !c.playing) { held = true; to(p.x, p.y); } }
		};
		c.near = function (on) { on = !!on; if (on === !!c.close) return; c.close = on; w.stage.classList.toggle('near', on); var a = kn, b = on ? 1 : 0, t = tilt; w.move('near', on ? 380 : 320, function (p) { kn = mix(a, b, P.out(p)); if (!on) tilt = t * (1 - P.out(p)); }, function () { say('frame'); }); say('near', on); };
		/* the arrival: the letter goes out to its chain, the mist comes in, and the lantern is lit on the top of the hill */
		c.arrive = function (ms) {
			if (K.reduced()) return Promise.resolve(); ms = ms || 880; w.still(); c.close = false; c.playing = true; used = false; kn = 1; gather = 0; glow = 0; c.at = 'balance'; var p = rest(), R0 = [G.ix - 20, w.B - G.tall + 30]; lx = tx = R0[0]; ly = ty = R0[1]; w.stage.classList.remove('near');
			return w.move('go', ms, function (q) { kn = 1 - P.cubic(P.part(q, 0, 0.56)); gather = P.smooth(P.part(q, 0.2, 0.7)); glow = P.smooth(P.part(q, 0.5, 0.78)); var t = P.inout(P.part(q, 0.5, 1)); lx = tx = mix(R0[0], p[0], t); ly = ty = mix(R0[1], p[1], t) + Math.sin(t * Math.PI) * G.tall * 0.42; if (q >= 1) { kn = 0; gather = glow = 1; } }, function () { c.playing = false; say('rest', 'balance'); });
		};
		c.leave = function () { if (K.reduced()) return Promise.resolve(); c.playing = true; var a = kn; say('frame'); return w.move('near', 400, function (p) { kn = mix(a, 1, P.inout(p)); gather = 1 - P.part(p, 0, 0.5); }); };
		c.fit = function () { var at = c.at; w.still(); kn = tilt = 0; c.close = false; used = false; gather = glow = 1; w.build(); if (at !== 'balance') { var p = G.posts[at]; lx = tx = p.x - w.cam; ly = ty = p.y - 32 * p.s; } w.paint(); };
		c.avoid = function () { var a = [], I = c.isle; if (c.close) return a; if (I) a.push({ l: I.x - I.r * 0.66, r: I.x + I.r * 0.7, t: I.y - I.r * 0.86, b: I.y + I.r * 0.8 }); a.push({ l: c.man.x - 16, r: c.man.x + 22, t: c.man.y - 66 * w.S, b: c.man.y }); SIGNS.forEach(function (k) { if (!found[k]) return; var p = G.posts[k]; a.push({ l: p.x - w.cam - 20, r: p.x - w.cam + 20, t: p.y - 46 * p.s, b: p.y }); }); return a; };
		c.post = function (k) { var p = G.posts[k]; return { x: p.x - w.cam, y: p.y - 48 * p.s, foot: p.y, s: p.s }; }; c.cam = 0; c.tall = function () { return G.tall; }; c.ground = function () { return w.B; }; c.px = function (x) { return x - w.cam; };
		c.off = function () { w.off(); if (thing) thing.off(); };
		w = window.World({ host: o.host, css: o.css, seed: 'open', cls: 'hill', free: true, fit: fit, draw: draw, frame: frame, tick: tick, hand: hand, theme: function () { say('theme'); } }); w.build(); return c;
	}

	/* ---------- the words ---------- */
	function at(k) {
		var n = seen(), q = { name: k === 'balance' ? 'One balance' : WORD[k], day: k === 'balance' ? 'from ' + st.balance.note.split('on ').join('').split(' 2026').join('') : 'not on record', fig: R.value.say, note: R.valueNote, alt: R.alt.say, keys: k };
		if (tried) { q.line = inr(tried) + ' a month would take ' + many(tried) + ' payments, before any interest. This is a try: nothing is kept until you add it.'; return q; }
		q.line = { balance: n === 3 ? 'All three posts are found. ' + R.asks : 'This is all that is on record, and it is 4 months old. Move the light over the hill: three posts stand in the mist with nothing written on them' + (n ? ', and you have found ' + (n === 1 ? 'one' : 'two') : '') + '.', payment: 'With it, the hill gets its steps: one for each payment, down to the shore.', rate: 'With it, each step says how much of it is interest.', ends: 'With it, the shore gets its month, and the letter has a day to come down.' }[k]; return q;
	}
	function add(k, e) { if (k === 'balance') k = SIGNS.filter(function (s) { return !found[s]; })[0] || 'payment'; D.edit(st[k].label, k === 'payment' && tried ? inr(tried) : '', e && e.currentTarget); if (k === 'payment' && tried) { var t = K.$('.p-up .sht-title'), s = K.$('.p-up .sht-sub'); if (t) D.put(t, 'Add payment'); if (s) D.put(s, 'Tried on the hill, not on record yet'); } }
	var main = el('button', 'r-btn d-main', [D.icon('pencil'), el('span')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { add(page.here, e); } });
	function button(k) { D.put(K.$('span', main), tried ? 'Add ' + inr(tried) + ' as the payment' : k === 'balance' ? 'Add the payment' : ADD[k]); }

	page = Debt({
		tone: 'c3', first: 'balance', thing: 'the signed letter', rows: R.stats.rows.map(function (r) { return r.say ? r : Object.assign({}, r, { say: 'Not known', note: r.note }); }), acts: [main, Debt.update()], at: at, reads: 'Where the light is', back: 'The place before', on: 'The next place', home: 'The top', homeward: 'Back to the top of the hill',
		words: R.line + ' The picture: one hill in the mist, as high as the balance, with three blank signposts on it, for the payment, the rate and the end.',
		next: function (k, by) { return KEYS[KEYS.indexOf(k) + by] || null; }, go: function (land, k) { if (tried && k !== 'payment') untry(); land.go(k); }, extra: function (n, k) { button(k); },
		scene: function (host, q) { var h = Hill({ host: host, css: q.css, use: q.use, at: q.at }); if (tried) h.try(tried); return h; },
		wire: function (land) { land.on('found', function () { if (seen() === 3) D.say('All three posts are found, and the mist is lifting.'); }); },
		/* under the hill: a payment to try */
		foot: function (host, land, phone) {
			if (foot) foot.remove(); foot = el('div', 'd-map d-foot', null, { 'data-keep': '' }); var key = el('span', 'd-key'), s; function tell() { D.put(key, D.hidden ? 'The hill is not drawn to the figure' : tried ? inr(tried) + ' a month: ' + many(tried) + ' payments' : 'Height: what was left on 1 Aug, from ₹0'); } foot.appendChild(key); foot.tell = tell;
			if (!D.hidden) { s = D.slider({ max: TRY.length - 1, label: 'Try a payment', say: function (i) { return i ? inr(TRY[i]) + ' a month, ' + many(TRY[i]) + ' payments, before any interest' : 'No payment tried'; }, on: function (i) { tried = TRY[i]; land.try(tried); tell(); if (tried && page.here !== 'payment') land.go('payment'); else page.tell(page.here); } }); s.set(TRY.indexOf(tried)); foot.appendChild(el('div', 'd-try', [el('span', 'd-tl', 'Try a payment', { 'aria-hidden': 'true' }), s])); foot.slider = s; }
			tell(); host.appendChild(foot); foot.style.width = ((page ? page.use() : host.clientWidth - (phone ? 0 : 360)) - (phone ? 24 : 32)) + 'px';
		},
		plates: function (land, k, phone) {
			var a = [], I = land.isle, M = land.man; if (!I) return a; if (land.close) return [{ id: 'n1', text: 'Signed with Banyan Bank', sub: 'Nothing else on record', x: I.x, y: I.y - I.r * 0.84, r: 2, side: 'up' }];
			if (tried && land.end) { a.push({ id: 'end', text: 'Before any interest', sub: land.end.n + ' payments', x: land.px(land.end.x), y: land.end.y - 20, r: 4, side: 'right' }); }
			a.push({ id: 'at', text: 'Left on 1 Aug', sub: R.value.say, x: M.x, y: M.y - 69 * (phone ? 0.8 : 1.02), r: 2, side: 'up' });
			SIGNS.slice().sort(function (x, y) { return (y === k) - (x === k); }).forEach(function (s) { if (!found[s] || (tried && s !== 'payment')) return; var p = land.post(s); a.push({ id: s, text: WORD[s], sub: 'Add it', x: p.x, y: phone && s === 'payment' ? p.foot + 2 : p.y, r: 1, side: phone && s === 'payment' ? 'down' : 'up', go: function (e) { if (page.here !== s) land.go(s); add(s, e); }, label: ADD[s] + '. ' + WORD[s] + ' is not on record' }); }); return a;
		},
		cols: function () { return [[Debt.events(4), el('p', 'p-note r-note o-ask', [D.icon('info'), el('span', '', R.asks + ' It is ' + R.context.of_all_owed + ' ' + R.context.note + '.')])], [Debt.details()]]; }
	});
	function untry() { tried = 0; if (page.land) page.land.try(0); if (foot) { if (foot.slider) foot.slider.set(0); foot.tell(); } }
})();
