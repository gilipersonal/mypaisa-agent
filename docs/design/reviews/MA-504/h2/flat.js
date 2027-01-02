/* MA-504, h2 "The sum, standing up": the model both pictures share (SumCore) and the flat twin (SumFlat, svg). scene.js is the lit one; window.Sum chooses.

   WHAT IT DRAWS. One scale, from zero, for everything, and no vanishing point: a length up the screen is the same amount wherever it stands.
     the great block   as tall as all that is owned, in bands for the kinds. Full colour up to what is OURS; clear glass above it, as tall as what is still owed
     the small block   what is OWED, lifted out of the great one and set down beside it, in bands for the loans, the longest at its foot
     the ground        the borrowed ground both stand on: its cut face is all borrowing month by month, a layer a loan, falling to nothing at the last month

   THE CONTRACT (P = Sum({ host, night, calm, flat, hidden, data })) is in the brief. Beyond it, all optional:
     P.open(id, ms)     slides a band out like a drawer (a part's or a loan's id), null puts it back; P.opened says which. A tap inside the picture does it by itself, then says 'press'
     P.into(name, ms)   the whole picture goes nearer until 'owned' or 'owed' fills it (a promise); null comes back
     P.night(on)        the other light, in place
     P.at(name)         also knows 'clear' (the glass above ours), 'less' (the middle of the gap, for the minus), 'line' (the box of the borrowing, for a slider), 'now' (its handle)
     P.at(name).deep    [right, up] in px: how far the block's top and side reach past its front, so that words can clear them
     P.monthAt(x)       the month under x px of the host          P.x(i) where month i stands on the line
     o.grip === false   no handle on the line (a page that lays its own)       o.ends: [[month, 'name']] notches, else each loan's own end
   Text on the picture: white holds on every full-coloured band and on the owed block, day and night; on the clear glass it is ink by day and white by night. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg';
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, t) { return a + (b - a) * t; }
	function soft(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
	function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }
	function blend(a, b, t) { return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * t; }); }
	function css(c, a) { return 'rgba(' + c.slice(0, 3).map(function (x) { return Math.round(clamp(x, 0, 1) * 255); }).join(',') + ',' + (a === undefined ? 1 : a) + ')'; }
	var EASE = {
		out: function (t) { return 1 - Math.pow(1 - t, 3.4); }, line: function (t) { return t; }, both: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
		/* lands once, a hair past, and stays */
		set: function (t) { var s = 1.15, u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; }
	};

	/* ---- colours: the app's own tokens (web/src/lib/styles/tokens.css, as 3a/stuff.js holds them), mixed ---- */
	var TOK = { c1: '#C2381F', c2: '#2453C9', c3: '#1D7A3E', c4: '#8A5300', c5: '#6B3FB8', coral: '#FF6B4F', ink: '#13213A', ink2: '#1C2E4D', stone: '#4A5872', mist: '#8D99AE', cream: '#FFF1E2', gold: '#F6BC4F', black: '#0A0F18' }, C = {}, WHITE = [1, 1, 1];
	Object.keys(TOK).forEach(function (k) { C[k] = hex(TOK[k]); });
	/* light after it has been through a kind's glass */
	var THROUGH = { c1: blend(C.coral, C.c1, 0.25), c2: hex('#8FB2FF'), c3: hex('#5BDB8B'), c4: C.gold, c5: hex('#B79CFF') };
	/* how far up from ink each loan's layer is; neighbours differ enough to be told apart, the longest is the deepest */
	var STEPS = [0.06, 0.42, 0.2, 0.6, 0.32, 0.72, 0.46, 0.8, 0.62, 0.3, 0.7, 0.5];
	function colours(night) {
		return {
			night: night,
			body: function (tone) { var c = C[tone] || C.stone; return night ? blend(c, C.coral, tone === 'c1' ? 0.1 : 0) : c; },
			through: function (tone) { return blend(THROUGH[tone] || C.mist, WHITE, night ? 0 : 0.08); },
			loan: function (i) { var t = STEPS[i % STEPS.length]; return night ? blend(blend(C.stone, C.ink, 0.2), C.mist, t * 0.62) : blend(C.ink, C.mist, t * 0.5); },
			loanThrough: function (i) { return blend(blend(C.ink, C.mist, 0.55), WHITE, night ? 0.1 : 0.2 + 0.2 * STEPS[i % STEPS.length]); },
			wall: night ? [blend(C.black, C.ink, 0.5), blend(C.ink2, C.c5, 0.3)] : [blend(C.gold, C.cream, 0.1), blend(C.gold, C.cream, 0.62)],
			paper: night ? blend(C.ink2, C.c5, 0.16) : blend(C.cream, WHITE, 0.5),
			edge: night ? blend(C.coral, WHITE, 0.45) : C.c1, rim: night ? blend(C.mist, WHITE, 0.5) : WHITE, mark: night ? WHITE : C.ink
		};
	}

	/* ================= the model ================= */
	window.SumCore = function (o, make) {
		var P = {}, host = o.host, d = o.data, ears = {}, dead = false, raf = 0, told = false, night = !!o.night, calm = function () { return !!o.calm || !!(window.K && window.K.reduced && window.K.reduced()); };
		var owed = (d.owed && d.owed.length ? d.owed : [0]).map(function (x) { return Math.max(0, +x || 0); }), N = owed.length, LAST = Math.max(0, N - 1), owned = Math.max(0, +d.owned || 0), most = Math.max(1, owned, Math.max.apply(null, owed)), top = Math.max.apply(null, owed);
		/* the page's own ground, when the picture runs edge to edge: it fades into it at the top, so no seam shows */
		var ground = null; function behind() { if (ground) return ground.c; ground = { c: null }; var up = host.parentElement, cs = up && window.getComputedStyle(up), c, x; if (!cs || !cs.getPropertyValue('--wall') || parseFloat(cs.borderTopLeftRadius) > 0) return null; var probe = document.createElement('i'); probe.style.cssText = 'display:none;color:var(--wall)'; up.appendChild(probe); c = window.getComputedStyle(probe).color; probe.remove(); x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); if (!x) return null; x.fillStyle = c; x.fillRect(0, 0, 1, 1); ground.c = Array.prototype.slice.call(x.getImageData(0, 0, 1, 1).data, 0, 3).map(function (v) { return v / 255; }); return ground.c; }
		/* the kinds: the smallest at the foot, property at the top, because most of what is owed is on the homes, so the clear glass falls in them */
		var parts = (d.parts || []).filter(function (k) { return +k.share > 0; }).map(function (k) { return { id: k.id, label: k.label, tone: k.tone, share: +k.share, now: 1, was: +k.share, to: +k.share }; }).sort(function (a, b) { return (a.tone === 'c1') - (b.tone === 'c1') || a.share - b.share; });
		/* the loans: the longest at the foot, so that the first to end is the first to go. Past twelve, the small ones share a layer */
		function last(l) { var e = typeof l.ends === 'number' ? l.ends : 0, a = l.owed || []; for (var i = a.length - 1; i > e; i--) if (+a[i] > 0) { e = i + 1; break; } return e; }
		var loans = (d.loans || []).map(function (l) { var at = last(l); return { id: l.id, name: l.name, ids: [l.id], ends: at, owed: owed.map(function (x, i) { return i < at ? Math.max(0, +(l.owed || [])[i] || 0) : 0; }) }; }).sort(function (a, b) { return b.ends - a.ends || b.owed[0] - a.owed[0]; });
		if (loans.length > 12) { var rest = loans.slice().sort(function (a, b) { return a.owed[0] - b.owed[0]; }).slice(0, loans.length - 11), one = { id: 'rest', name: '', ids: [], ends: 0, owed: owed.map(function () { return 0; }) }; rest.forEach(function (l) { one.ids.push(l.id); one.ends = Math.max(one.ends, l.ends); l.owed.forEach(function (x, i) { one.owed[i] += x; }); }); loans = loans.filter(function (l) { return rest.indexOf(l) < 0; }).concat(one); }
		if (!loans.length && top > 0) loans = [{ id: 'owed', name: '', ids: [], ends: LAST, owed: owed.slice() }];
		/* the layers always add up to the one line of borrowing */
		owed.forEach(function (x, i) { var s = loans.reduce(function (n, l) { return n + l.owed[i]; }, 0); loans.forEach(function (l) { l.owed[i] = s > 0 ? l.owed[i] * x / s : loans[0] === l ? x : 0; }); });
		var ends = o.ends || loans.reduce(function (a, l) { if (l.ends > 0 && l.ends <= LAST && !a.some(function (e) { return e[0] === l.ends; })) a.push([l.ends, l.name]); return a; }, []).sort(function (a, b) { return a[0] - b[0]; });

		var p = { m: 0, hid: o.hidden ? 1 : 0, pt: 0, rise: 1, stand: 1, lift: 1, fall: 1, zoom: 0, L: 0, T: 0, R: 0, B: 0 }, tw = {}, size = { w: 0, h: 0 }, G = null, F = null, into = null, painter = null, over = null, opened = null;
		parts.concat(loans).forEach(function (k) { p['d:' + k.id] = 0; });
		function say(k, v) { (ears[k] || []).slice().forEach(function (f) { f(v); }); }
		function at(list, m) { var i = clamp(Math.floor(m), 0, LAST), j = Math.min(LAST, i + 1); return mix(list[i], list[j], m - i); }

		/* ---- the one way anything moves ---- */
		function go(key, to, ms, ease, wait) { if (calm() || !ms) { p[key] = to; delete tw[key]; } else tw[key] = { a: p[key], b: to, t: performance.now() + (wait || 0), ms: ms, ease: EASE[ease || 'out'] }; draw(); }
		var asked = 0; function draw() { if (!raf && !dead) { asked = performance.now(); raf = requestAnimationFrame(tick); } }
		function tick(t) {
			raf = 0; if (dead) return; var busy = false, late = asked ? performance.now() - asked : 0; asked = 0;
			Object.keys(tw).forEach(function (k) { var w = tw[k], x = (t - w.t) / w.ms; if (x >= 1) { p[k] = w.b; delete tw[k]; if (w.done) w.done(); } else { p[k] = x <= 0 ? w.a : mix(w.a, w.b, w.ease(x)); busy = true; } });
			paint(busy || !!(down && down.on), late); if (busy) draw(); else if (!(down && down.on)) { if (into && into.ok) { into.ok(); into.ok = null; } say('rest'); }
		}
		function paint(busy, late) {
			if (!size.w || !size.h) return; F = frame();
			try { painter.paint(F, busy, late || 0); } catch (e) { return fail(e); }
			if (over) over.paint(F); if (!told) { told = true; setTimeout(function () { say('ready'); }, 0); } say('frame');
		}
		function fail(e) { var was = painter; if (was.kind === 'flat') throw e; painter = window.SumFlat(host, API); P.kind = painter.kind; if (over) host.appendChild(over.node); try { was.free(); } catch (x) { /* it was broken already */ } if (size.w) painter.size(size.w, size.h); say('fail', e); draw(); }

		/* ---- where things stand, in px. x to the right, y up, z away; a and b slant the depth, so a front is a true rectangle ---- */
		function lay() {
			var W = size.w, H = size.h, L = p.L, R = W - p.R, T = p.T, B = H - p.B, cw = Math.max(200, R - L), ch = Math.max(160, B - T), slim = cw < 560, a = slim ? 0.44 : 0.5, b = slim ? 0.4 : 0.42;
			var D = clamp(cw * 0.12, 40, 92), deep = clamp(ch * 0.19, 50, 104) / b, ro = mix(owned / most, 0.86, p.hid), rt = mix(top / most, top > 0 ? 0.3 : 0, p.hid), rise = (ch - b * (D + deep) - 6), u = Math.max(40, rise / Math.max(0.05, ro + rt)), w1 = Math.min(cw * (slim ? 0.545 : 0.5), u * 1.3), w2 = Math.min(cw * (slim ? 0.28 : 0.27), u * 0.78);
			/* what is owed stands at the left and what is ours at the right, as the sum is read: less this, is that */
			var x2 = L, x0 = R - a * D - w1, base = B - rt * u, foot = base - b * deep;
			return { W: W, H: H, L: L, R: R, T: T, B: B, slim: slim, a: a, b: b, D: D, deep: deep, u: u, x0: x0, w1: w1, x2: x2, w2: w2, Y: foot, S: rt * u, real: top / most * u, ro: ro, rt: rt, xa: L + (slim ? 20 : 26) + a * deep, xb: R - (slim ? 22 : 30) + a * deep };
		}
		function X(i) { return mix(G.xa, G.xb, LAST ? i / LAST : 0); }
		/* what is owed at month m, in px. Hidden, it falls by time alone, which gives nothing away */
		function tall(m) { return mix(at(owed, m) / most, G.rt * (1 - (LAST ? m / LAST : 0)), p.hid) * G.u; }
		function frame() {
			G = lay(); var n = parts.length || 1, full = G.ro * G.u, owe = tall(p.m), lift = top > 0 ? p.lift : 1, y = 0, f = { G: G, n: night, hid: p.hid, pt: p.pt, m: p.m, t: LAST ? p.m / LAST : 1, stand: p.stand, fall: p.fall, lift: lift, rise: p.rise, full: full, owe: owe, N: N, LAST: LAST, opened: opened }, sum;
			var k = p.stand; f.a = G.a * k; f.b = G.b * k; f.D = G.D;
			/* each kind's share; for one person or country its share of the whole, from the ground up, with the rest of the glass left empty */
			var sh = parts.map(function (q) { var s = mix(q.was, q.to, p.pt2 === undefined ? 1 : p.pt2); return mix(s, s > 0 ? 1 / n : 0, p.hid); }); sum = sh.reduce(function (x, z) { return x + z; }, 0);
			f.own = parts.map(function (q, i) { var h = sh[i] * full * soft(p.rise * (1 + (n - 1) * 0.16) - i * 0.16), r = { id: q.id, tone: q.tone, y0: y, y1: y + h, out: p['d:' + q.id] || 0 }; y += h; return r; });
			f.top = y; f.tall = mix(Math.max(y, full * (p.rise >= 1 ? 1 : 0)), full, p.rise >= 1 ? 1 : 0);
			f.ours = lift <= 0 ? y : mix(Math.max(0, full - owe), sum * full, p.pt) * (p.rise >= 1 ? 1 : 0) + (p.rise >= 1 ? 0 : y); if (f.ours > y) f.ours = y;
			/* the owed block: lifted out of the top, carried over and set down */
			var s1 = soft(lift / 0.72), s2 = soft((lift - 0.2) / 0.8); f.off = { x: mix(G.x0, G.x2, s1), y: mix(Math.max(0, full - owe), 0, s2) + Math.sin(Math.PI * clamp(lift, 0, 1)) * G.u * 0.05, w: mix(G.w1, G.w2, s1), z: -Math.sin(Math.PI * clamp(lift, 0, 1)) * G.D * 0.5 };
			y = 0; var live = loans.map(function (l) { return at(l.owed, p.m); }), all = live.reduce(function (x, z) { return x + z; }, 0) || 1, left = loans.filter(function (l, i) { return live[i] > 0; }).length || 1;
			f.owed = loans.map(function (l, i) { var h = mix(live[i] / all, live[i] > 0 ? 1 / left : 0, p.hid) * owe, r = { id: l.id, ids: l.ids, i: i, y0: y, y1: y + h, out: p['d:' + l.id] || 0 }; y += h; return r; }); f.oweTop = lift > 0 ? y : 0;
			f.box = { x0: G.x0, x1: G.x0 + G.w1, z0: 0, z1: G.D }; f.box2 = { x0: f.off.x, x1: f.off.x + f.off.w, z0: f.off.z, z1: f.off.z + G.D };
			/* the sun stands behind the blocks, as it does behind a church window: low today, so that the colours come all the way down to the line; it goes round, and up, with the months */
			f.sun = { x: mix(0.1, 0.72, soft(f.t)), z: mix(-1.12, -0.72, soft(f.t)), r: 0.07, warm: f.t };
			/* nearer: the chosen front fills the picture */
			var z = p.zoom, q = into && into.box; f.k = 1; f.ox = 0; f.oy = 0; if (z > 0 && q) { var kk = Math.max(G.W / (q[2] - q[0]), G.H / Math.max(24, q[3] - q[1])) * 1.06; f.k = Math.exp(Math.log(kk) * z); var cx = (q[0] + q[2]) / 2, cy = (q[1] + q[3]) / 2, tt = (f.k - 1) / (kk - 1); f.ox = mix(cx, G.W / 2, tt) - cx * f.k; f.oy = mix(cy, G.H / 2, tt) - cy * f.k; }
			f.hush = hush ? [hush[0], hush[2], G.Y - hush[3], G.Y - hush[1]] : [0, 0, 0, 0];
			f.pt3 = function (x, yy, zz) { return [(x + f.a * zz) * f.k + f.ox, (G.Y - yy - f.b * zz) * f.k + f.oy]; };
			f.ground = function (x) { var m = clamp((x - G.xa) / Math.max(1, G.xb - G.xa), 0, 1) * LAST; return mix(G.S, tall(m), p.fall); };
			return f;
		}

		/* ---- what both pictures read from here ---- */
		var API = { behind: behind, loans: loans, parts: parts, owed: owed, top: top, most: most, LAST: LAST, colours: colours, X: X, calm: calm, fail: fail, draw: draw };

		/* ---- the handle and the notches: thin svg over either picture, in the page's own colours ---- */
		function svg(tag, at0, up) { var n = document.createElementNS(NS, tag); Object.keys(at0 || {}).forEach(function (k) { n.setAttribute(k, at0[k]); }); if (up) up.appendChild(n); return n; }
		API.svg = svg;
		function overlay() {
			var s = svg('svg', { 'aria-hidden': 'true', width: '100%', height: '100%' }), marks = [], grip = svg('g', {}, s), stem, pill, arrows; s.style.cssText = 'position:absolute;inset:0;overflow:visible;pointer-events:none';
			ends.forEach(function (e) { var g = svg('g', {}), r = svg('path', { d: 'M0 0 V-25 M0 -25 L13 -20 L0 -15 Z', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g); svg('path', { d: 'M0 -6 L0 1', 'stroke-width': 2.5, 'stroke-linecap': 'round', fill: 'none' }, g); r.style.cssText = 'transform-box:view-box;transform-origin:0 0;transition:transform 300ms cubic-bezier(0.3,1.45,0.5,1)'; marks.push({ g: g, flag: r, m: e[0], gone: null }); s.insertBefore(g, grip); });
			stem = svg('path', { 'stroke-width': 3, 'stroke-linecap': 'round', fill: 'none' }, grip); pill = svg('rect', { x: -17, y: -17, width: 34, height: 34, rx: 11, 'stroke-width': 2.5 }, grip); arrows = svg('path', { d: 'M-4 -5 L-9 0 L-4 5 M4 -5 L9 0 L4 5', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, grip);
			return {
				node: s, paint: function (f) {
					var K1 = colours(f.n), show = top > 0 && LAST > 0, g = f.G; s.style.opacity = f.k > 1.02 ? 0 : 1; grip.style.display = show && o.grip !== false ? '' : 'none';
					marks.forEach(function (q) { var x = X(q.m), h = f.ground(Math.max(g.xa, x - 1)), a = f.pt3(x, h - g.S, -g.deep), gone = f.m >= q.m - 0.01; q.g.setAttribute('transform', 'translate(' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ')'); q.g.style.opacity = show ? clamp(f.fall * 2 - 1, 0, 1) : 0; if (q.gone !== gone || q.n !== f.n) { q.gone = gone; q.n = f.n; q.g.setAttribute('stroke', css(K1.mark)); q.flag.setAttribute('fill', css(f.n ? C.gold : C.coral)); q.flag.style.transform = gone ? 'scale(1)' : 'scale(0)'; } });
					var x = X(f.m), h = f.ground(x), a = f.pt3(x, h - g.S, -g.deep), low = f.pt3(x, -g.S, -g.deep); grip.setAttribute('transform', 'translate(' + a[0].toFixed(2) + ' ' + a[1].toFixed(2) + ')'); stem.setAttribute('d', 'M0 0 L0 ' + Math.max(0, low[1] - a[1]).toFixed(1)); grip.style.opacity = f.fall;
					stem.setAttribute('stroke', css(f.n ? C.gold : WHITE)); pill.setAttribute('fill', css(f.n ? C.ink : WHITE)); pill.setAttribute('stroke', css(f.n ? C.gold : C.ink)); arrows.setAttribute('stroke', css(f.n ? C.gold : C.ink));
				}
			};
		}

		/* ---- the contract ---- */
		P.on = function (k, f) { (ears[k] = ears[k] || []).push(f); if (k === 'ready' && told) setTimeout(f, 0); return P; };
		P.month = function (i, ms) { i = clamp(+i || 0, 0, LAST); var far = Math.abs(i - p.m); go('m', i, ms === undefined ? clamp(260 + far * 5, 260, 900) : ms, far > 20 ? 'both' : 'out'); return P; };
		P.part = function (shares, ms) {
			var list = shares && !Array.isArray(shares) ? shares : null, t = p.pt2 === undefined ? 1 : p.pt2; if (ms === undefined) ms = 520;
			parts.forEach(function (q) { var i = (d.parts || []).findIndex(function (k) { return k.id === q.id; }); q.was = mix(q.was, q.to, t); q.to = !shares ? q.share : Math.max(0, +(list ? (list[q.id] === undefined ? list[q.tone] : list[q.id]) : shares[i]) || 0); });
			/* amounts hidden: a page may send 1 or 0 for "has some" or "has none" */
			p.pt2 = 0; go('pt2', 1, ms, 'out'); go('pt', shares ? 1 : 0, ms, 'out'); return P;
		};
		P.hide = function (on, ms) { go('hid', on ? 1 : 0, ms === undefined ? 420 : ms, 'both'); return P; };
		/* where words stand on the great block: no bright line of the glass is drawn through them */
		var hush = null; P.hush = function (r) { var same = r && hush ? r.every(function (v, i) { return Math.abs(v - hush[i]) < 0.6; }) : r === hush; if (same) return; hush = r; draw(); };
		P.pad = function (q, ms) { [['top', 'T'], ['right', 'R'], ['bottom', 'B'], ['left', 'L']].forEach(function (k) { if (q && q[k[0]] !== undefined) go(k[1], +q[k[0]] || 0, told ? (ms === undefined ? 300 : ms) : 0, 'out'); }); return P; };
		P.night = function (on) { night = !!on; ground = null; draw(); return P; };
		P.open = function (id, ms) { parts.concat(loans).forEach(function (k) { var to = k.id === id ? 1 : 0; if ((tw['d:' + k.id] ? tw['d:' + k.id].b : p['d:' + k.id]) !== to) go('d:' + k.id, to, ms === undefined ? (to ? 380 : 260) : ms, to ? 'set' : 'out'); }); opened = P.opened = id || null; return P; };
		P.into = function (name, ms) { if (name) { p.zoom = 0; delete tw.zoom; if (size.w) F = frame(); into = { box: P.at(name).box }; } return new Promise(function (ok) { if (!into) return ok(); into.ok = ok; go('zoom', name ? 1 : 0, ms === undefined ? 620 : ms, 'both'); }); };
		P.arrive = function () {
			if (calm()) { draw(); return P; } p.stand = 0; p.rise = 0; p.lift = 0; p.fall = 0;
			go('stand', 1, 560, 'out'); go('rise', 1, 470, 'both'); go('lift', 1, 500, 'line', 400); go('fall', 1, 560, 'both', 340); return P;
		};
		P.fit = function () { var w = host.clientWidth, h = host.clientHeight; if (w && h && (w !== size.w || h !== size.h)) { size.w = w; size.h = h; painter.size(w, h); } if (size.w) { cancelAnimationFrame(raf); raf = 0; tick(performance.now()); } return P; };
		P.free = function () { dead = true; cancelAnimationFrame(raf); if (watch) watch.disconnect(); HEAR.forEach(function (h) { host.removeEventListener(h[0], h[1]); }); painter.free(); if (over) over.node.remove(); };
		P.x = function (i) { return F ? X(clamp(i, 0, LAST)) - G.a * G.deep : 0; };
		/* the line is on the front edge of the ground, which the slant carries to the left of where the blocks stand */
		function along(x) { return clamp((x + G.a * G.deep - G.xa) / Math.max(1, G.xb - G.xa) * LAST, 0, LAST); }
		P.monthAt = function (x) { return G ? Math.round(along(x)) : 0; };
		function rect(x0, y0, x1, y1, z) { var a = F.pt3(x0, y1, z || 0), b = F.pt3(x1, y0, z || 0); return [a[0], a[1], b[0], b[1]]; }
		P.at = function (name) {
			if (!F && size.w) F = frame(); if (!F) return { x: 0, y: 0, box: [0, 0, 0, 0], seen: false };
			var g = F.G, b = null, seen = true, x, y, q, B1 = F.box, B2 = F.box2;
			if (name === 'owned') b = rect(B1.x0, 0, B1.x1, F.full); else if (name === 'ours') { b = rect(B1.x0, 0, B1.x1, F.ours); seen = F.ours > 0.5; } else if (name === 'clear') { b = rect(B1.x0, F.ours, B1.x1, F.full); seen = F.full - F.ours > 0.5; }
			else if (name === 'owed') { b = rect(B2.x0, F.off.y, B2.x1, F.off.y + Math.max(0, F.oweTop), B2.z0); seen = F.oweTop > 0.5; }
			else if (name === 'less') { x = (g.x2 + g.w2 + F.a * g.D + B1.x0) / 2; y = Math.max(g.slim ? 26 : 34, Math.min(F.oweTop, g.S) / 2); b = rect(x - 20, y - 20, x + 20, y + 20); seen = top > 0; }
			else if (name === 'line') { q = F.pt3(0, 0, -g.deep)[1]; y = F.pt3(0, -g.S, -g.deep)[1]; b = [F.pt3(X(0), 0, -g.deep)[0], q, F.pt3(X(LAST), 0, -g.deep)[0], y]; seen = top > 0; }
			else if (name === 'end' || name === 'now') { x = X(name === 'end' ? LAST : F.m); q = F.pt3(x, F.ground(x) - g.S, -g.deep); b = [q[0], q[1], q[0], q[1]]; seen = top > 0; }
			else {
				F.own.forEach(function (k) { if (k.id === name) { var lo = Math.min(k.y0, 1e9); b = rect(B1.x0, lo, B1.x1, k.y1, -k.out * g.D * 0.72); seen = k.y1 - k.y0 > 0.5; } });
				if (!b) F.owed.forEach(function (k) { if (k.id === name || k.ids.indexOf(name) >= 0) { b = rect(B2.x0, F.off.y + k.y0, B2.x1, F.off.y + k.y1, B2.z0 - k.out * g.D * 0.72); seen = k.y1 - k.y0 > 0.2; } });
			}
			if (!b) return { x: 0, y: 0, box: [0, 0, 0, 0], seen: false }; return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, box: b, seen: seen, deep: [F.a * g.D * F.k, F.b * g.D * F.k] };
		};

		/* ---- the hand ---- */
		var down = null;
		function spot(e) { var r = host.getBoundingClientRect(); return [(e.clientX - r.left) * (host.clientWidth / (r.width || 1)), (e.clientY - r.top) * (host.clientHeight / (r.height || 1))]; }
		function inside(q, b, m) { return q[0] >= b[0] - m && q[0] <= b[2] + m && q[1] >= b[1] - m && q[1] <= b[3] + m; }
		/* a thin band is found from a little way off */
		function hit(q) {
			var best = null, far = 14, look = function (k) { var a = P.at(k.id), b = a.box; if (!a.seen || q[0] < b[0] - 6 || q[0] > b[2] + 6) return; var dy = q[1] < b[1] ? b[1] - q[1] : q[1] > b[3] ? q[1] - b[3] : -Math.min(1, 12 / Math.max(1, b[3] - b[1])); if (dy < far) { far = dy; best = k.id; } };
			if (inside(q, P.at('owed').box, 8) && P.at('owed').seen) { F.owed.forEach(look); return best || 'owed'; } if (p.pt < 0.5 && P.at('clear').seen && inside(q, P.at('clear').box, 0)) return 'owned'; F.own.forEach(look); return best || (inside(q, P.at('owned').box, 0) ? 'owned' : null);
		}
		function scrub(x) { var m = along(x), i = Math.round(m); delete tw.m; p.m = m; draw(); if (i !== down.i) { down.i = i; say('month', i); } }
		var HEAR = [['pointerdown', function (e) { if (!F || e.button > 0 || (e.target.closest && e.target.closest('button,a,input,select,textarea,[role=slider],[data-still]') && host.contains(e.target))) return; var q = spot(e), line = q[1] > F.pt3(0, 0, 0)[1] + 4 && top > 0 && LAST > 0; down = { q: q, line: line, on: false, m: p.m, i: Math.round(p.m), id: e.pointerId }; }],
			['pointermove', function (e) { if (!down || e.pointerId !== down.id) return; var q = spot(e), dx = q[0] - down.q[0]; if (!down.on) { if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(q[1] - down.q[1]) || !(top > 0 && LAST > 0)) return; down.on = true; down.from = down.line ? null : q[0] - (X(down.m) - G.a * G.deep); try { host.setPointerCapture(e.pointerId); } catch (x) { /* the finger has gone */ } } scrub(down.line ? q[0] : q[0] - down.from); }],
			['pointerup', function (e) { if (!down || e.pointerId !== down.id) return; var was = down, q = spot(e); down = null; if (was.on) { P.month(Math.round(p.m), 160); return; } if (was.line && q[1] > F.pt3(0, 0, -F.G.deep)[1] - 22) { var i = P.monthAt(q[0]); P.month(i); say('month', i); return; } var id = hit(q); if (!id) return; if (id !== 'owned' && id !== 'owed' && o.drawers !== false) P.open(P.opened === id ? null : id); say('press', id); }],
			['pointercancel', function () { if (down && down.on) P.month(Math.round(p.m), 160); down = null; }]];
		HEAR.forEach(function (h) { host.addEventListener(h[0], h[1]); });
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.style.touchAction = 'pan-y';
		painter = make ? make(host, API) : null; if (!painter) painter = window.SumFlat(host, API); over = overlay(); host.appendChild(over.node); P.kind = painter.kind;
		var watch = window.ResizeObserver ? new ResizeObserver(function () { if (host.clientWidth !== size.w || host.clientHeight !== size.h) P.fit(); }) : null; if (watch) watch.observe(host);
		P.opened = null; P.fit(); return P;
	};

	/* ================= the flat twin: the same solids in cut paper, svg ================= */
	window.SumFlat = function (host, A) {
		var svg = A.svg, s = svg('svg', { 'aria-hidden': 'true', width: '100%', height: '100%' }), defs = svg('defs', {}, s), uid = 's' + (window.SumFlat.made = (window.SumFlat.made || 0) + 1) + '-', pool = {}, was = null; s.style.cssText = 'position:absolute;inset:0;display:block'; host.insertBefore(s, host.firstChild);
		function node(id, tag, up) { if (!pool[id]) pool[id] = svg(tag, {}, up); return pool[id]; }
		function grad(id, x2, y2) { var g = node('g:' + id, 'linearGradient', defs); if (!g.id) { g.id = uid + id; [['x1', 0], ['y1', 0], ['x2', x2], ['y2', y2]].forEach(function (k) { g.setAttribute(k[0], k[1]); }); g.stops = [0, 1, 2].map(function (i) { return svg('stop', { offset: i / 2 }, g); }); } return { set: function (a, b, c) { [a, b, c].forEach(function (x, i) { g.stops[i].setAttribute('stop-color', x); }); }, url: 'url(#' + uid + id + ')' }; }
		function poly(pts) { return 'M' + pts.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z'; }
		function put(id, dd, fill, up, more) { var n = node(id, 'path', up); n.setAttribute('d', dd || 'M0 0'); if (fill !== null) n.setAttribute('fill', fill); Object.keys(more || {}).forEach(function (k) { n.setAttribute(k, more[k]); }); return n; }
		/* the outline round a handful of points */
		function hull(q) { q = q.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); function half(l) { var h = []; l.forEach(function (c) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (c[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (c[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(c); }); h.pop(); return h; } return half(q).concat(half(q.slice().reverse())); }
		var gWall = node('wall', 'rect', s), gLow = node('low', 'g', s), gSheet = node('sheetg', 'g', s), gSun = node('sun', 'g', s), gCut = node('cut', 'g', s), gOwn = node('own', 'g', s), gOwe = node('owe', 'g', s), gEnds = node('ends', 'g', s), clip = node('clip', 'clipPath', defs); clip.id = uid + 'clip'; gSun.setAttribute('clip-path', 'url(#' + uid + 'clip)');
		function solid(f, K, id, box, k, body, up, pale) {
			var z0 = box.z0 - k.out * f.D * 0.72, z1 = box.z1 - k.out * f.D * 0.72, y0 = k.y0, y1 = k.y1, W = [1, 1, 1], ink = C.ink, g = grad(id, 0.35, 1), q = f.pt3; if (y1 - y0 < 0.15) { ['f', 'r', 't', 'h'].forEach(function (x) { put(id + x, '', null, up); }); return; }
			g.set(css(blend(body, W, pale ? 0.5 : 0.06)), css(body), css(blend(body, ink, 0.16)));
			put(id + 'r', poly([q(box.x1, y0, z0), q(box.x1, y1, z0), q(box.x1, y1, z1), q(box.x1, y0, z1)]), css(blend(body, ink, 0.34)), up); put(id + 't', poly([q(box.x0, y1, z0), q(box.x1, y1, z0), q(box.x1, y1, z1), q(box.x0, y1, z1)]), css(blend(body, W, 0.34)), up);
			put(id + 'f', poly([q(box.x0, y0, z0), q(box.x1, y0, z0), q(box.x1, y1, z0), q(box.x0, y1, z0)]), g.url, up); var a = q(box.x0, y1, z0), b = q(box.x1, y1, z0); put(id + 'h', 'M' + (up === gOwn && !k.out && y1 > f.hush[2] && y1 < f.hush[3] ? Math.min(b[0], f.hush[1]) : a[0]).toFixed(1) + ' ' + a[1].toFixed(1) + 'H' + b[0].toFixed(1), 'none', up, { stroke: css(W, 0.55), 'stroke-width': y1 - y0 > 5 ? 1.5 : 0 });
		}
		return {
			kind: 'flat', size: function () {}, free: function () { s.remove(); },
			paint: function (f) {
				var K = A.colours(f.n), G = f.G, q = f.pt3, W = G.W, H = G.H, g = grad('wall', 0, 1), i, x, deep = -G.deep, back = G.D + 70, pts = [], low = [], step = Math.max(1, Math.ceil(A.LAST / 240)); g.set(css(K.wall[0]), css(blend(K.wall[0], K.wall[1], 0.6)), css(K.wall[1])); ['width', 'height'].forEach(function (k, j) { gWall.setAttribute(k, [W, H][j]); }); gWall.setAttribute('fill', g.url);
				var far = [-W, 2 * W], yy = function (x) { return f.ground(x) - G.S; }; pts.push(q(far[0], yy(-1), deep)); for (i = 0; i <= A.LAST; i += step) { x = A.X(i); if (i) pts.push(q(x - 0.01, yy(x - 0.6), deep)); pts.push(q(x, yy(x), deep)); } pts.push(q(A.X(A.LAST), yy(A.X(A.LAST)), deep), q(far[1], yy(W * 2), deep));
				var line = pts.map(function (a) { return a[0].toFixed(1) + ' ' + a[1].toFixed(1); }).join('L'), b0 = q(far[0], 0, back), b1 = q(far[1], 0, back), gs = grad('sheet', 0, 1); gs.set(css(K.wall[1], 0), css(K.paper), css(blend(K.paper, f.n ? C.c5 : C.gold, 0.1)));
				put('floor', 'M0 ' + q(0, -G.S, deep)[1].toFixed(1) + 'H' + W + 'V' + H + 'H0Z', css(blend(K.paper, f.n ? C.black : C.c4, f.n ? 0.3 : 0.1)), gLow); put('sheet', 'M' + line + 'L' + b1[0] + ' ' + b1[1] + 'L' + b0[0] + ' ' + b0[1] + 'Z', gs.url, gSheet); put('clipd', 'M' + line + 'L' + b1[0] + ' ' + b1[1] + 'L' + b0[0] + ' ' + b0[1] + 'Z', '#000', clip);
				/* the long colours on the ground: light on paper by day, light in the dark by night */
				gSun.style.mixBlendMode = f.n ? 'screen' : 'multiply'; gSun.style.opacity = f.n ? 0.5 : 0.8;
				var cast = function (id, box, y0, y1, c, a) { var r = []; if (y1 - y0 > 0.3) [y0, y1].forEach(function (y) { [box.x0, box.x1].forEach(function (x1) { [box.z0, box.z1].forEach(function (z) { r.push(q(x1 + f.sun.x * y, 0, z + f.sun.z * y)); }); }); }); put(id, r.length ? poly(hull(r)) : '', css(c), gSun, { 'fill-opacity': a }); };
				f.own.forEach(function (k) { cast('c:' + k.id, f.box, Math.min(k.y0, f.ours), Math.min(k.y1, f.ours), K.through(k.tone), 0.92 * f.rise); }); f.owed.forEach(function (k) { cast('c:' + k.id, f.box2, k.y0, k.y1, K.loanThrough(k.i), (f.n ? 0.5 : 0.62) * (1 - f.pt) * f.lift); });
				/* the cut face: a layer a loan */
				var sum = A.loans.map(function () { return 0; }), up = []; for (i = 0; i <= A.LAST; i += step) up.push(i); if (up[up.length - 1] !== A.LAST) up.push(A.LAST); var acc = up.map(function () { return 0; });
				A.loans.forEach(function (l, j) { var lo = [], hi = []; up.forEach(function (m, n) { var all = f.ground(A.X(m)), tot = A.owed[m] || 1, n1 = A.loans.length, h = (A.owed[m] > 0 ? mix(l.owed[m] / tot, 1 / n1, f.hid) : 0) * all; lo.push(q(A.X(m), acc[n] - G.S, deep)); acc[n] += h; hi.push(q(A.X(m), acc[n] - G.S, deep)); if (n === 0) { lo.unshift([-W, lo[0][1]]); hi.unshift([-W, hi[0][1]]); } }); put('l:' + l.id, poly(hi.concat(lo.reverse())), css(K.loan(j)), gCut); });
				put('past', 'M' + -W + ' ' + q(0, 0, deep)[1] + 'H' + q(A.X(f.m), 0, deep)[0].toFixed(1) + 'V' + q(0, -G.S, deep)[1] + 'H' + -W + 'Z', css(K.paper), gCut, { 'fill-opacity': f.m > 0.01 ? 0.5 : 0 }); put('line', 'M' + line, 'none', gCut, { stroke: css(K.rim), 'stroke-width': 3, 'stroke-linejoin': 'round' });
				/* the great block: the glass above ours first (its back), then the solid, then its front */
				var B = f.box, y = Math.max(0, f.ours), full = f.tall, e = { stroke: css(K.edge), 'stroke-width': 2, 'stroke-linejoin': 'round' }, glass = full - y > 0.5; put('b1', glass ? poly([q(B.x0, y, B.z1), q(B.x0, full, B.z1), q(B.x1, full, B.z1), q(B.x1, y, B.z1)]) : '', css(K.edge, 0.06), gOwn, { stroke: css(K.edge, 0.35), 'stroke-width': 1.2 });
				f.own.forEach(function (k) { solid(f, K, 'o:' + k.id, B, { y0: Math.min(k.y0, y), y1: Math.min(k.y1, y), out: k.out }, K.body(k.tone), gOwn); });
				put('g2', glass ? poly([q(B.x1, y, B.z0), q(B.x1, full, B.z0), q(B.x1, full, B.z1), q(B.x1, y, B.z1)]) : '', css(K.edge, 0.2), gOwn, e); put('g3', glass ? poly([q(B.x0, full, B.z0), q(B.x1, full, B.z0), q(B.x1, full, B.z1), q(B.x0, full, B.z1)]) : '', css(K.rim, 0.5), gOwn, e); put('g1', glass ? poly([q(B.x0, y, B.z0), q(B.x0, full, B.z0), q(B.x1, full, B.z0), q(B.x1, y, B.z0)]) : '', css(K.edge, 0.13), gOwn, e);
				f.owed.forEach(function (k) { solid(f, K, 'w:' + k.id, { x0: f.box2.x0, x1: f.box2.x1, z0: f.box2.z0, z1: f.box2.z1 }, { y0: k.y0 + f.off.y, y1: f.oweTop ? k.y1 + f.off.y : k.y0 + f.off.y, out: k.out }, blend(K.body('c1'), K.loan(k.i), soft(f.lift * 1.4)), gOwe); }); gOwe.style.opacity = 1 - f.pt;
				var up1 = A.behind(), ga = grad('upa', 0, 1); if (up1) { ga.set(css(up1), css(up1, 0.5), css(up1, 0)); } put('up', up1 ? 'M0 0H' + W + 'V' + Math.max(40, G.T) + 'H0Z' : '', ga.url, gEnds);
			}
		};
	};
	window.SumCore.tools = { clamp: clamp, mix: mix, soft: soft, blend: blend, css: css, C: C };
})();
