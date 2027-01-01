/* MA-504, h3: the living pictures inside Home's tiles. One hand drew them: matt clay and paper, one light from the upper left, a soft shade to the lower right, navy for what is owed, one coral touch in each.

   var t = Tiles.assets(host, o)        and the same for Tiles.debts, Tiles.payouts, Tiles.whose, Tiles.largest, Tiles.ready
     host   the picture fills it edge to edge. Give it position (absolute, inset 0 is right) and a size; the tile clips it. Its ground is clear: the tile wears its own colour,
            Tiles.ground('assets', night) is the one each was drawn for, as a css colour. Buttons and words go over the host, not in it.
     o      { night, calm, flat, hidden, data, pad: { top, right, bottom, left }, month }: pad is the room the tile's words take; the picture composes itself in what is left, its land and shade run under.
            data is the contract's { owned, owed, loans, parts, months }; what is left out is read from K.all. o.items (payouts), o.rec and o.owedOn (largest), o.members and o.countries (whose), o.ready and o.toCome (ready) may be given too: see each one's head.
   Each gives
     t.month(i, ms)   ms 0 under a finger                 t.part(which, ms)   null, an id as in page.picks ('member:akash', 'kind:property', 'country:IN'), or shares { 'kind:property': 0..1, ... }
     t.hide(on)       t.pad({...})   t.fit()   t.free()   t.arrive(wait) -> a promise: the arrival, once, `wait` ms from now. Until it is called the picture is whole and still
     t.tilt(x, y)     -1..1 from the middle of the tile; no arguments lets go and it settles. Tiles.follow(tile, t) wires a mouse or a finger to it, and for the home its turning
     t.press(id)      the picture's own answer to a press -> a promise (a thing hops out of its box, the leaf is torn off and the next day stands there, a person jumps)
     t.at(name)       { x, y, box: [l, t, r, b], seen } in the host's pixels:  assets a kind's id ('kind:property'; box is where its name hangs, at the top of its compartment, and cell is the compartment itself)  ·  debts 'owed' (the walker's feet), 'end' (the flag), a loan's id
                      payouts 'next' (the leaf), 'money'  ·  whose 'member:..', 'country:..' (box ends where a name under the floor ends)  ·  largest 'home', 'ours' (the line the paint has reached), 'owed'  ·  ready 'ready', 'kind:cash', 'kind:investments', 'to_come'
     t.on(what, f)    'ready' · 'fail' (3D gave way to the flat drawing) · 'frame' (something moved: lay your labels again) · 'month' (debts: a drag along the range chose it) · 'press' (a part's id)
   Besides:  payouts.give(point, ms) the note flies out to a point of the window ({ x, y }, clientX/Y) -> a promise;  payouts.date() what the leaf says;  largest.show(rec) another record;  largest.turn(dx) by hand
   The assets' shelf and the largest are in 3D, drawn by one renderer that is shared, only when something moves; the rest are svg. All of them are whole with o.flat, and before the 3D file has come. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', HERE = (document.currentScript && document.currentScript.src) || location.href, root = document.documentElement;
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, t) { return a + (b - a) * t; }
	function r1(x) { return Math.round(x * 10) / 10; }
	function sum(l) { return l.reduce(function (a, b) { return a + b; }, 0); }
	function num(f) { return f && typeof f === 'object' ? +f.amount || 0 : +f || 0; }

	/* ---- the curves of time: out is the app's smooth, back goes a little past and settles once, both leaves and lands gently ---- */
	var EASE = {
		out: function (t) { return 1 - Math.pow(1 - t, 3.4); },
		both: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
		back: function (t) { var c = 1.35; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
		fall: function (t) { return t * t; },
		line: function (t) { return t; }
	};

	/* ---- colour: the app's own (motion and tokens.css, as stuff.js has them), mixed in oklab, never a new one ---- */
	var DAY = { c1: '#C2381F', c2: '#2453C9', c3: '#1D7A3E', c4: '#8A5300', c5: '#6B3FB8', coral: '#FF6B4F', gold: '#F6BC4F', cream: '#FFF1E2', paper: '#FFFFFF', ink: '#13213A', hero: '#1C2E4D', glass: '#22355A', water: '#5FB8C9', black: '#0A0F18' };
	var DARK = { c1: '#D8492C', c2: '#3F6FE0', c3: '#2F9A57', c4: '#B4761A', c5: '#8156D2', coral: '#FF7A5E', gold: '#F6BC4F', cream: '#FCEED6', paper: '#F3F5F8', ink: '#13213A', hero: '#1C2E4D', glass: '#FFD27A', water: '#5FB8C9', black: '#0A0F18' };
	function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }
	function lab(h) {
		var c = rgb(h).map(function (v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
		var l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]), m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]), s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
		return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
	}
	function hexOf(q) {
		var l = Math.pow(q[0] + 0.3963377774 * q[1] + 0.2158037573 * q[2], 3), m = Math.pow(q[0] - 0.1055613458 * q[1] - 0.0638541728 * q[2], 3), s = Math.pow(q[0] - 0.0894841775 * q[1] - 1.291485548 * q[2], 3);
		return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(function (v) { v = clamp(v, 0, 1); v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return ('0' + Math.round(v * 255).toString(16)).slice(-2); }).join('');
	}
	var mixed = new Map();
	function blend(a, b, t) { var k = a + b + t; if (!mixed.has(k)) { var x = lab(a), y = lab(b); mixed.set(k, hexOf(x.map(function (v, i) { return v + (y[i] - v) * t; }))); } return mixed.get(k); }
	/* paint(night)('c5-lit'): a colour at a step. lit, pale and wash go to the sun's cream; deep and dark into the shade */
	function Paint(night) {
		var all = night ? DARK : DAY;
		return function (k) {
			if (k[0] === '#') return k; var q = k.split('-'), h = all[q[0]];
			switch (q[1]) { case 'lit': return blend(h, all.cream, 0.24); case 'pale': return blend(h, all.cream, 0.52); case 'wash': return blend(h, all.cream, 0.8); case 'deep': return blend(h, all.ink, 0.26); case 'dark': return blend(h, all.ink, 0.5); case 'dusk': return blend(h, all.ink, 0.72); default: return h; }
		};
	}
	/* each tile's one saturated colour; at night the same colour with the lights down */
	var GROUND = new Map([['assets', ['#F6BC4F', blend('#8A5300', '#B4761A', 0.4)]], ['debts', ['#1C2E4D', '#1A2944']], ['payouts', ['#6B3FB8', blend('#6B3FB8', '#0A0F18', 0.12)]], ['whose', ['#5FB8C9', blend(blend('#5FB8C9', '#2453C9', 0.42), '#0A0F18', 0.28)]], ['largest', ['#C2381F', blend('#C2381F', '#0A0F18', 0.12)]], ['ready', ['#1D7A3E', blend('#1D7A3E', '#0A0F18', 0.1)]]]);
	function isNight(o) { return o && o.night != null ? !!o.night : root.classList.contains('t-dark'); }

	/* ---- drawing ---- */
	function sv(name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { if (at[k] != null) n.setAttribute(k, at[k]); }); (kids || []).forEach(function (c) { if (c) n.appendChild(c); }); return n; }
	function el(cls, css, kids) { var n = document.createElement('div'); n.className = cls; if (css) n.style.cssText = css; (kids || []).forEach(function (c) { if (c) n.appendChild(c); }); return n; }
	function move(n, x, y, k, a) { n.setAttribute('transform', 'translate(' + r1(x) + ' ' + r1(y) + ')' + (a ? ' rotate(' + r1(a) + ')' : '') + (k != null && k !== 1 ? ' scale(' + (Array.isArray(k) ? k.map(function (v) { return Math.round(v * 1e3) / 1e3; }).join(' ') : Math.round(k * 1e3) / 1e3) + ')' : '')); }
	/* a pen in a group: x to the right, y up is negative, a thing's feet at 0, about 100 high. map changes every colour it is given (what is still owed is drawn in navy) */
	function Pen(g, c, map) {
		var at = g, f = { g: g }; function ink(k) { return k ? (map ? map(c(k)) : c(k)) : 'none'; }
		function put(n) { at.appendChild(n); return n; }
		f.c = c;
		f.path = function (fill, d, line, w) { return put(sv('path', { d: d, fill: ink(fill), stroke: line ? ink(line) : null, 'stroke-width': line ? w || 2 : null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })); };
		f.poly = function (fill, pts, round) { return put(sv('path', { d: 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join('L') + 'Z', fill: ink(fill), stroke: round ? ink(fill) : null, 'stroke-width': round || null, 'stroke-linejoin': 'round' })); };
		f.rect = function (fill, x, y, w, h, r) { return put(sv('rect', { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), rx: r || 0, fill: ink(fill) })); };
		f.oval = function (fill, x, y, a, b) { return put(sv('ellipse', { cx: x, cy: y, rx: a, ry: b == null ? a : b, fill: ink(fill) })); };
		f.group = function (t, go) { var was = at, n = put(sv('g', t ? { transform: t } : {})); at = n; go(n); at = was; return n; };
		return f;
	}
	/* the shade a thing lays on its ground: one soft oval, thrown a little to the right */
	var ids = 0;
	function shade(svg, night) { var id = 'tls' + (++ids), g = sv('radialGradient', { id: id }); [[0, night ? 0.5 : 0.34], [0.55, night ? 0.3 : 0.2], [1, 0]].forEach(function (q) { g.appendChild(sv('stop', { offset: q[0], 'stop-color': DAY.ink, 'stop-opacity': q[1] })); }); svg.appendChild(sv('defs', {}, [g])); return 'url(#' + id + ')'; }

	/* ---- one clock for a picture: every moving thing is a number in p, named; a new move of the same name starts from where it is ---- */
	function Clock(calm, paint) {
		var p = {}, tw = new Map(), near = new Map(), raf = 0, off = false, last = 0, c = { p: p, late: 0 };
		function wake() { if (!raf && !off) raf = requestAnimationFrame(tick); }
		function tick(now) {
			raf = 0; if (off) return; var dt = last && now - last < 120 ? now - last : 16, over = []; last = now; c.dt = dt;
			tw.forEach(function (w, k) { if (w.t0 == null) { w.t0 = now; w.from = p[k]; } var q = (now - w.t0 - w.wait) / w.ms; if (q < 0) return; p[k] = q >= 1 ? w.to : w.from + (w.to - w.from) * w.ease(q); if (q >= 1) { tw.delete(k); over.push(w.ok); } });
			near.forEach(function (w, k) { var d = w.to - p[k]; if (Math.abs(d) < w.eps) { p[k] = w.to; near.delete(k); } else p[k] += d * (1 - Math.exp(-dt / w.tau)); });
			if (c.each) c.each(dt);
			paint(true); over.forEach(function (f) { f(true); }); if (tw.size || near.size || c.busy) wake(); else last = 0;
		}
		function drop(k) { var w = tw.get(k); if (w) { tw.delete(k); w.ok(false); } near.delete(k); }
		c.to = function (k, v, ms, ease, wait) { drop(k); if (!ms || calm()) { p[k] = v; wake(); return Promise.resolve(true); } return new Promise(function (ok) { tw.set(k, { to: v, ms: ms, ease: ease || EASE.out, wait: wait || 0, ok: ok }); wake(); }); };
		c.set = function (k, v) { drop(k); p[k] = v; };
		/* catches up with a finger, and settles when it lets go */
		c.lean = function (k, v, tau, eps) { if (calm()) return; tw.delete(k); near.set(k, { to: v, tau: tau || 90, eps: eps || 0.002 }); wake(); };
		c.now = function () { if (!off) paint(false); };
		c.wake = wake; c.moving = function () { return !!(tw.size || near.size || c.busy); };
		c.free = function () { off = true; cancelAnimationFrame(raf); tw.forEach(function (w) { w.ok(false); }); tw.clear(); near.clear(); };
		return c;
	}

	/* ---- what every picture has: its size, its room, its ears. draw() builds for a size, paint() shows p ---- */
	function Frame(host, o, name) {
		var ears = {}, t = { name: name }, night = isNight(o), f = { t: t, host: host, night: night, c: Paint(night), pad: Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, o.pad), hidden: !!o.hidden, W: 0, H: 0, spots: new Map(), dead: false };
		f.calm = function () { return !!o.calm || !!(window.K && window.K.reduced && window.K.reduced()); };
		f.flat = function () { return !!o.flat || location.hash.indexOf('flat') > 0; };
		f.say = function (k, v) { (ears[k] || []).slice().forEach(function (go) { go(v); }); };
		f.room = function () { var q = f.pad, x = q.left, y = q.top, w = Math.max(20, f.W - q.left - q.right), h = Math.max(20, f.H - q.top - q.bottom); return { x: x, y: y, w: w, h: h, cx: x + w / 2, foot: y + h }; };
		f.spot = function (k, l, tp, r, b, more) { f.spots.set(k, Object.assign({ x: (l + r) / 2, y: (tp + b) / 2, box: [l, tp, r, b], seen: r > l && b > tp }, more)); };
		f.size = function () { f.W = host.clientWidth; f.H = host.clientHeight; return f.W > 4 && f.H > 4; };
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.style.overflow = host.style.overflow || 'hidden';
		t.on = function (k, go) { (ears[k] = ears[k] || []).push(go); return t; };
		t.at = function (k) { return f.spots.get(k) || { x: 0, y: 0, box: [0, 0, 0, 0], seen: false }; };
		t.names = function () { return Array.from(f.spots.keys()); };
		t.pad = function (q) { Object.assign(f.pad, q); t.fit(true); return t; };
		t.month = t.part = t.hide = t.tilt = function () {}; t.press = t.arrive = function () { return Promise.resolve(); };
		var ro = new ResizeObserver(function () { if (!f.dead && (host.clientWidth !== f.W || host.clientHeight !== f.H)) t.fit(true); }); ro.observe(host);
		f.close = function () { f.dead = true; ro.disconnect(); };
		f.svg = function () { var s = sv('svg', { 'aria-hidden': 'true', focusable: 'false', style: 'position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible;pointer-events:none' }); host.appendChild(s); return s; };
		return f;
	}

	/* ---- the figures: the contract's data, else the page's own documents ---- */
	function page() { return window.K && window.K.all && window.K.all.home ? window.K.all.home.page : null; }
	function pickOf(id) { var P = page(); return P ? P.picks.filter(function (q) { return q.id === (id || 'all'); })[0] || null : null; }
	function partsOf(o) { if (o.data && o.data.parts) return o.data.parts.map(function (q) { return { id: q.id, label: q.label, tone: q.tone, share: +q.share || 0 }; }); var q = pickOf('all'); return q ? q.own.kinds.map(function (k) { return { id: k.id, label: k.label, tone: k.tone, share: +k.share || 0 }; }) : []; }
	/* shares by kind, for a person, a country or a kind; null is the whole household's */
	function sharesFor(which, parts) {
		var out = {}; parts.forEach(function (q) { out[q.id] = q.share; }); if (!which) return out;
		if (typeof which === 'string') { var q = pickOf(which); if (q) { parts.forEach(function (k) { out[k.id] = 0; }); q.own.kinds.forEach(function (k) { out[k.id] = +k.share || 0; }); } return out; }
		parts.forEach(function (k) { var v = which[k.id] != null ? which[k.id] : which[kindId(k.id)]; out[k.id] = +v || 0; }); return out;
	}
	function loansOf(o) { var l = o.data && o.data.loans, P = page(); if (!l && P) l = P.loans.map(function (q) { return { id: q.id, name: q.short, owed: q.left.map(function (x) { return num(x.fig); }), ends: q.atMonth }; }); return (l || []).map(function (q) { return { id: q.id, name: q.name, owed: q.owed.map(num), ends: typeof q.ends === 'number' ? q.ends : q.owed.length }; }); }
	function monthsOf(o) { var P = page(); return o.data && o.data.owed ? o.data.owed.length : P ? P.months.length : 1; }

	/* ================= the things: the app's new pictures (MA-503), one for each type of record =================
	   A look is { type, variant, country, id }. flatOf draws its flat twin into a group, its feet at 0 and about 100 high; solidOf its solid one, its feet at y = 0 and its front to +z.
	   Both come from ../MA-503/things/, so a house here is the house of its own page. */
	function look(type, variant, country, id) { return { type: type, variant: variant, country: country, id: id }; }
	var BEST = new Map([['workplace_pension', 'b']]);
	/* what stands for a kind: for property two of the homes, one of each country */
	var KIND = new Map([['property', [look('house', 'a', 'UK'), look('flat', 'a', 'IN')]], ['pensions', [look('workplace_pension', 'b')]], ['investments', [look('investment_account', 'a')]], ['deposits', [look('fixed_deposit', 'a')]], ['cash', [look('savings_account', 'b')]]]);
	var TONED = new Map([['c1', 'house'], ['c2', 'workplace_pension'], ['c3', 'savings_account'], ['c4', 'share'], ['c5', 'fixed_deposit']]);
	function kindId(id) { var s = String(id); return s.indexOf('kind:') ? s : s.slice(5); }
	function swap(text, a, b) { return text.split(a).join(b); }
	function looksOf(part) { return KIND.get(kindId(part.id)) || KIND.get('deposits'); }
	function lookOf(rec) {
		if (KIND.has(kindId(rec.id))) return KIND.get(kindId(rec.id))[0]; var k = (window.TYPES && window.TYPES.get && window.TYPES.get(rec.id)) || {}, ty = rec.type || k.type; if (!ty || !window.Things.of(ty)) ty = TONED.get(rec.tone) || 'fixed_deposit'; return look(ty, BEST.get(ty), rec.country || k.country, rec.id);
	}
	function toneOf(q) { return window.Things.tone(q.type); }
	var extents = new Map();
	/* how much of its square a flat picture fills: read once off the drawing itself */
	function flatSize(q) {
		var k = [q.type, q.variant, q.country].join('|'); if (extents.has(k)) return extents.get(k); var s = sv('svg', { width: 10, height: 10, style: 'position:absolute;left:-999px;visibility:hidden' }), g = sv('g'); s.appendChild(g); document.body.appendChild(s); flatOf(g, q, false); var b = g.getBBox(), e = { w: b.width || 100, h: -b.y || 100, x0: b.x || -50, x1: b.x + b.width || 50 }; s.remove(); extents.set(k, e); return e;
	}
	function flatOf(g, q, night, map) {
		var t = window.Things.of(q.type, q.variant); t.flat(window.Flat.pen(g, toneOf(q), night, false), q); if (!map) return g;
		Array.prototype.forEach.call(g.querySelectorAll('*'), function (n) { ['fill', 'stroke'].forEach(function (a) { var v = n.getAttribute(a); if (v && v[0] === '#' && v.length === 7) n.setAttribute(a, map(v)); }); }); return g;
	}
	function solidOf(S, q) { var d = window.Things.draw(S, q.type, q), b = new S.T.Box3().setFromObject(d.node); return { node: d.node, box: b, w: b.max.x - b.min.x, h: b.max.y }; }
	function note(f, x, y, w, h, body, dark, turn) { f.group('translate(' + x + ' ' + y + ') rotate(' + (turn || 0) + ')', function () { f.rect(body, -w / 2, -h / 2, w, h, h * 0.09); f.path(null, 'M' + (-w / 2 + h * 0.14) + ' ' + (-h / 2 + h * 0.14) + 'H' + (w / 2 - h * 0.14) + 'V' + (h / 2 - h * 0.14) + 'H' + (-w / 2 + h * 0.14) + 'Z', dark, h * 0.035); f.oval(dark, 0, 0, h * 0.25); pound(f, 0, 0, h * 0.34, body); }); }
	function pound(f, x, y, h, c) { var k = h / 100; f.path(null, 'M' + [x + 26 * k, y - 32 * k].join(' ') + 'C' + [x + 12 * k, y - 56 * k, x - 18 * k, y - 50 * k, x - 14 * k, y - 20 * k].join(' ') + 'C' + [x - 11 * k, y + 4 * k, x - 4 * k, y + 26 * k, x - 26 * k, y + 42 * k].join(' ') + 'H' + (x + 28 * k) + 'M' + [x - 28 * k, y + 2 * k].join(' ') + 'H' + (x + 12 * k), c, h * 0.15); }

	/* ================= Assets: a shelf with a compartment for each kind =================
	   The open front of a compartment is the kind's share of what is owned: one plane, one scale, from nothing. The real thing stands inside, whatever its size.
	   The largest kind has the whole height at the left and the others a row each beside it, so a name always stands in its own compartment with its thing next to it. A kind whose row would be too low
	   for its own name stands in a box of its own on top of the shelf, its front on the same scale. */
	var RANK = ['property', 'pensions', 'investments', 'deposits', 'cash'];
	function weigh(n, v) { return n.leaf ? v[n.leaf] || 0 : weigh(n.a, v) + weigh(n.b, v); }
	function cut(n, x, y, w, h, gap, v, out) {
		if (n.leaf) { out[n.leaf] = { x: x, y: y, w: Math.max(0, w), h: Math.max(0, h) }; return out; }
		var a = weigh(n.a, v), b = weigh(n.b, v), g = a > 0 && b > 0 ? gap * Math.min(1, 24 * Math.min(a, b) / (a + b)) : 0, s = a + b ? a / (a + b) : 0.5;
		if (n.down) { cut(n.a, x, y, w, (h - g) * s, gap, v, out); cut(n.b, x, y + (h - g) * s + g, w, (h - g) * (1 - s), gap, v, out); } else { cut(n.a, x, y, (w - g) * s, h, gap, v, out); cut(n.b, x + (w - g) * s + g, y, (w - g) * (1 - s), h, gap, v, out); }
		return out;
	}
	/* the boards take room too, so the cut is corrected until each opening, not each slot, is true */
	function cells(tree, B, gap, share) {
		var v = Object.assign({}, share), ids = Object.keys(share), all = sum(ids.map(function (k) { return share[k]; })) || 1, out, n; for (n = 0; n < 6; n++) { out = cut(tree, B.x, B.y, B.w, B.h, gap, v, {}); var area = sum(ids.map(function (k) { return out[k].w * out[k].h; })) || 1; ids.forEach(function (k) { var a = out[k].w * out[k].h / area, s = share[k] / all; if (a > 1e-5 && s > 0) v[k] *= Math.pow(s / a, 0.9); }); } return out;
	}
	function Shelf(host, o) {
		var f = Frame(host, o, 'assets'), t = f.t, parts = partsOf(o), which = null, flat = null, deep = null, tree = null, B = null, FR = 9, GAP = 8, EDGE = 5, how = new Map(), tags = new Map();
		var ck = Clock(f.calm, function () { if (deep) deep.paint(); else if (flat) flat.paint(); }), p = ck.p; p.x = 0; p.y = 0; p.hour = 0; parts.forEach(function (q) { p['s' + q.id] = 0; p['t' + q.id] = 0; p['u' + q.id] = 1; p['j' + q.id] = 0; });
		function aim() { var s = f.hidden ? {} : sharesFor(which, parts); if (f.hidden) { var w = sharesFor(which, parts); parts.forEach(function (q) { s[q.id] = w[q.id] > 0 ? veil(q.id) : 0; }); } var all = sum(parts.map(function (q) { return s[q.id]; })) || 1; parts.forEach(function (q) { s[q.id] /= all; }); return s; }
		/* hidden, a compartment is as large as its kind always is then, in an order of their own: neither says anything about the amounts */
		function veil(id) { return kindId(id) === 'property' ? 1.9 : 1; }
		function settle(ms) { var s = aim(), up = sort(s); parts.forEach(function (q) { var k = up.has(q.id) ? 1 : 0; if (ms) { ck.to('s' + q.id, s[q.id], ms, EASE.both); ck.to('t' + q.id, k, ms, EASE.both); } else { ck.set('s' + q.id, s[q.id]); ck.set('t' + q.id, k); } }); }
		/* a name's plate: how wide and high it is over two lines, and how wide on one */
		f.tag = function (id) { return tags.get(id) || { w: 96, h: 43, line: 120 }; }; f.how = function (id) { return how.get(id) || 'none'; };
		/* which kinds stand on top, smallest first, while there is room for them beside the tile's own words; what fits nowhere keeps its compartment and is named in the sheet */
		function sort(s) {
			var up = new Set(), left = f.pad.title ? f.R.w + f.R.x - f.pad.title - 10 : f.R.w; how = new Map(); if (!tree) return up;
			for (var turn = 0; turn < 12; turn++) {
				var inn = {}, c, low = null, area, share; parts.forEach(function (q) { inn[q.id] = up.has(q.id) ? 0 : s[q.id]; }); c = cells(tree, B, GAP, inn); area = sum(parts.map(function (q) { return c[q.id].w * c[q.id].h; })); share = sum(parts.map(function (q) { return inn[q.id]; })) || 1;
				parts.forEach(function (q) { if (!(inn[q.id] > 0) || how.get(q.id) === 'none') return; var r = c[q.id], g = f.tag(q.id), k = r.w >= g.w + 8 && r.h >= g.h + 1 ? 'full' : r.w >= g.line + 8 && r.h >= 23 ? 'line' : ''; how.set(q.id, k); if (!k && (!low || s[q.id] < s[low])) low = q.id; }); if (!low) break;
				var wide = opening(s[low] * area / share).w + EDGE * 2 + f.tag(low).line + 18, rest = parts.filter(function (q) { return inn[q.id] > 0; }).length; if (wide <= left && rest > 1) { left -= wide; up.add(low); how.set(low, 'up'); } else how.set(low, 'none');
			}
			return up;
		}
		/* the front of a box on top: as high as there is room over the shelf, and as wide as its amount then asks */
		function opening(a) { var h = Math.min(f.head - EDGE * 2, Math.sqrt(a / 0.86)); return { w: h > 0 ? a / h : 0, h: h }; }
		f.lay = function () {
			var R = f.room(), small = Math.min(R.w, R.h) < 150, over = f.pad.title ? 0 : 36; FR = small ? 6 : 8; GAP = small ? 5 : 7; f.R = { x: R.x, y: R.y + over, w: R.w, h: R.h - over }; f.head = Math.min(48, f.R.y - 5); B = { x: f.R.x + FR, y: f.R.y + FR, w: f.R.w - FR * 2, h: f.R.h - FR * 2 };
			if (!tree && parts.length) { var s = f.hidden ? null : sharesFor(null, parts), row = parts.slice().sort(function (a, b) { return (s ? s[b.id] - s[a.id] : 0) || RANK.indexOf(kindId(a.id)) - RANK.indexOf(kindId(b.id)); }).map(function (q) { return { leaf: q.id }; }), rows = row.slice(1).reduceRight(function (a, q) { return a ? { down: true, a: q, b: a } : q; }, null); tree = rows ? { a: row[0], b: rows } : row[0]; }
			return B;
		};
		f.cells = function () {
			if (!tree) return {}; var inn = {}, out, area, share, x = f.R.x + f.R.w - 4; parts.forEach(function (q) { inn[q.id] = Math.max(0, p['s' + q.id]) * Math.max(0, 1 - 2 * p['t' + q.id]); }); out = cells(tree, B, GAP, inn); area = sum(parts.map(function (q) { return out[q.id].w * out[q.id].h; })); share = sum(parts.map(function (q) { return inn[q.id]; })) || 1;
			parts.slice().sort(function (a, b) { return RANK.indexOf(kindId(b.id)) - RANK.indexOf(kindId(a.id)); }).forEach(function (q) { var k = 2 * p['t' + q.id] - 1; if (!(k > 0)) return; var z = opening(Math.max(0, p['s' + q.id]) * area / share * k); out[q.id] = { x: x - EDGE - z.w, y: f.R.y - EDGE - z.h + 1, w: z.w, h: z.h, up: true }; x -= z.w + EDGE * 2 + f.tag(q.id).line + 18; }); return out;
		};
		f.ck = ck; f.parts = parts; f.edge = EDGE;
		t.labels = function (m) { var news = false; m.forEach(function (v, k) { var w = tags.get(k); if (!w || Math.abs(w.w - v.w) > 2 || Math.abs(w.line - v.line) > 2) news = true; }); if (!news) return t; tags = m; settle(0); if (flat) flat.build(); if (deep) deep.build(); ck.now(); return t; };
		t.fit = function () { if (!f.size()) return t; f.lay(); settle(0); if (flat) flat.build(); if (deep) deep.build(); ck.now(); return t; };
		t.month = function (i, ms) { ck.to('hour', monthsOf(o) > 1 ? clamp(i / (monthsOf(o) - 1), 0, 1) : 0, ms || 0, EASE.both); return t; };
		t.part = function (w, ms) { which = w || null; if (ms == null) ms = 520; settle(ms); ck.wake(); return t; };
		t.hide = function (on) { f.hidden = !!on; tree = null; f.lay(); settle(0); if (flat) flat.build(); if (deep) deep.build(); ck.now(); return t; };
		t.tilt = function (x, y) { ck.lean('x', x == null ? 0 : clamp(x, -1, 1), x == null ? 190 : 80); ck.lean('y', y == null ? 0 : clamp(y, -1, 1), y == null ? 190 : 80); return t; };
		t.press = function (id) { var k = 'j' + id; if (p[k] == null) return Promise.resolve(); f.say('press', id); ck.set(k, 0); return ck.to(k, 1, 620, EASE.line).then(function () { ck.set(k, 0); ck.wake(); }); };
		t.arrive = function (wait) { var c = f.cells(), order = parts.filter(function (q) { return c[q.id] && c[q.id].w > 1; }); order.forEach(function (q) { ck.set('u' + q.id, f.calm() ? 1 : 0); }); ck.now(); return Promise.all(order.map(function (q, i) { return ck.to('u' + q.id, 1, 560, EASE.back, (wait || 0) + i * 60); })); };
		t.free = function () { ck.free(); if (deep) deep.free(); f.close(); host.textContent = ''; };
		f.size(); f.lay(); settle(0);
		flat = FlatShelf(f); flat.build(); flat.paint();
		if (!f.flat()) Deep.use(function (T) { if (f.dead) return; deep = DeepShelf(f, T, function () { deep = null; flat.show(true); ck.now(); f.say('fail'); }); deep.build(); flat.show(false); ck.now(); f.say('ready'); }, function () { f.say('fail'); });
		else Promise.resolve().then(function () { f.say('ready'); });
		return t;
	}
	/* what stands in a compartment, and how large: beside its name in a low one, under it in a high one. Where a second belongs and there is the width for it, it stands behind the first, taller and partly hidden by it.
	   sizes: how wide and high each is, in any unit; back comes x from the compartment's middle and its height in px */
	var BEHIND = { k: 1.52, over: 0.42 };
	function pack(f, id, r, sizes) {
		var g = f.tag(id), m = f.pad.title ? f.how(id) : 'none', side = m === 'line' ? g.line + 9 : m === 'full' && (r.h < g.h + 62 || r.w > r.h * 1.5) ? g.w + 9 : 0, head = m === 'full' && !side ? g.h + 9 : 0, w = Math.max(18, r.w - side), h = r.h - head, cx = (Math.min(side, r.w - 18)) / 2, tall = h * (head ? 0.93 : 0.86), a = sizes[0], wa = a.w / a.h, one = Math.min(tall, w * 0.9 / wa); if (sizes.length < 2) return [{ i: 0, x: cx, size: one }];
		var b = sizes[1], wb = b.w / b.h * BEHIND.k, wide = wa + wb * (1 - BEHIND.over), s = Math.min(tall / BEHIND.k, w * 0.94 / wide); if (s < one * 0.56) return [{ i: 0, x: cx, size: one }];
		return [{ i: 0, x: cx + (wa - wide) / 2 * s, size: s }, { i: 1, x: cx + (wide - wb) / 2 * s, size: s * BEHIND.k, back: true }];
	}
	function FlatShelf(f) {
		var svg = null, c = f.c, G = null, s = {}, n = f.night, clips = 0;
		s.show = function (on) { if (svg) svg.style.display = on ? 'block' : 'none'; s.off = !on; };
		function box(n0, a, b, ww, hh) { n0.setAttribute('x', r1(a)); n0.setAttribute('y', r1(b)); n0.setAttribute('width', r1(Math.max(0, ww))); n0.setAttribute('height', r1(Math.max(0, hh))); }
		function casing(at, r) { var k = { back: at.appendChild(sv('rect', { fill: DAY.ink, opacity: n ? 0.45 : 0.26, rx: r + 3 })), side: at.appendChild(sv('rect', { fill: c(n ? 'hero-deep' : 'cream-deep'), rx: r })), body: at.appendChild(sv('rect', { fill: n ? blend(DAY.hero, DAY.cream, 0.2) : c('cream'), rx: r })) }; k.put = function (x, y, w, h, d) { box(k.back, x + d, y + d * 1.2, w + 2, h + 2); box(k.side, x + d * 0.3, y + d * 0.4, w, h); box(k.body, x, y, w, h); }; return k; }
		s.build = function () {
			if (svg) svg.remove(); svg = f.svg(); if (s.off) svg.style.display = 'none'; G = { boxes: new Map(), body: null }; G.body = casing(svg, 13);
			f.parts.forEach(function (q) {
				var id = 'tlc' + (++ids) + (++clips), clip = sv('rect', { rx: 6 }), own = svg.appendChild(sv('g')), g = sv('g', { 'clip-path': 'url(#' + id + ')' }), b = { own: own, clip: clip, wall: sv('path', { fill: c(q.tone + (n ? '-dark' : q.tone === 'c1' ? '-lit' : '-pale')) }), left: sv('path', { fill: c(q.tone + '-deep') }), top: sv('path', { fill: c(q.tone + '-dark') }), floor: sv('path', { fill: c(q.tone + (n ? '-deep' : '-lit')) }), right: sv('path', { fill: c(q.tone) }), glow: sv('rect', { fill: c('cream'), opacity: 0 }), list: null, hold: sv('g') };
				b.case = casing(own, 8); svg.appendChild(sv('defs', {}, [sv('clipPath', { id: id }, [clip])])); ['wall', 'left', 'right', 'floor', 'top', 'glow', 'hold'].forEach(function (k) { g.appendChild(b[k]); }); svg.appendChild(g); G.boxes.set(q.id, b);
			});
			s.things();
		};
		s.things = function () {
			var all = f.cells(); f.parts.forEach(function (q) {
				var b = G.boxes.get(q.id), r = all[q.id]; while (b.hold.firstChild) b.hold.firstChild.remove(); b.list = null; if (!r || r.w < 3 || r.h < 3) return; var list = looksOf(q), sizes = list.map(flatSize);
				b.list = pack(f, q.id, r, sizes).reverse().map(function (x) { var g = sv('g'), z = sizes[x.i], sh = sv('ellipse', { fill: DAY.ink, opacity: 0.25, rx: z.w * 0.5, ry: 6, cx: (z.x0 + z.x1) / 2 + 5, cy: 0 }); g.appendChild(sh); flatOf(g, list[x.i], n); b.hold.appendChild(g); return { g: g, x: x.x, k: x.size / z.h, mid: (z.x0 + z.x1) / 2, back: x.back }; }); b.at = [r.w, r.h];
			});
		};
		s.paint = function () {
			var p = f.ck.p, all = f.cells(), R = f.R, dx = p.x * 5, dy = p.y * 4, d = Math.min(R.w, R.h) * 0.06, x, y, w, h; G.body.put(R.x, R.y, R.w, R.h, 7);
			f.parts.forEach(function (q) {
				var b = G.boxes.get(q.id), r = all[q.id], u = clamp(p['u' + q.id], 0, 1.2), j = p['j' + q.id], no = !r || r.w < 0.6 || r.h < 0.6; b.own.style.display = !no && r.up ? '' : 'none'; if (no) { b.hold.parentNode.style.display = 'none'; f.spot(q.id, 0, 0, 0, 0); return; } b.hold.parentNode.style.display = '';
				x = r.x; y = r.y; w = r.w; h = r.h; if (r.up) b.case.put(x - f.edge, y - f.edge, w + f.edge * 2, h + f.edge * 2, 3); var e = Math.min(d, w * 0.14, h * 0.14) * Math.min(1, u), L = e * 1.1 - dx, T = e * 1.2 - dy, Rr = e * 0.5 + dx, F = e * 0.95 + dy; L = Math.max(0, L); T = Math.max(0, T); Rr = Math.max(0, Rr); F = Math.max(1, F);
				box(b.clip, x, y, w, h); b.clip.setAttribute('rx', r1(Math.min(7, w / 5, h / 5))); function pg(a) { return 'M' + a.map(function (v) { return r1(v[0]) + ' ' + r1(v[1]); }).join('L') + 'Z'; }
				b.wall.setAttribute('d', pg([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])); b.left.setAttribute('d', pg([[x, y], [x + L, y + T], [x + L, y + h - F], [x, y + h]])); b.right.setAttribute('d', pg([[x + w, y], [x + w - Rr, y + T], [x + w - Rr, y + h - F], [x + w, y + h]])); b.floor.setAttribute('d', pg([[x, y + h], [x + L, y + h - F], [x + w - Rr, y + h - F], [x + w, y + h]])); b.top.setAttribute('d', pg([[x, y], [x + w, y], [x + w - Rr, y + T], [x + L, y + T]]));
				box(b.glow, x, y, w, h); b.glow.setAttribute('opacity', r1(Math.sin(clamp(j, 0, 1) * Math.PI) * 0.22 * 10) / 10);
				if (!b.list || Math.abs(b.at[0] - w) > 1 || Math.abs(b.at[1] - h) > 1) { s.things(); } if (!b.list) return; var hop = Math.sin(clamp(j, 0, 1) * Math.PI);
				b.list.forEach(function (q2) { var k = q2.k * (1 + hop * 0.05); move(q2.g, x + w / 2 + q2.x - q2.mid * k + dx * 0.5, y + h - F * (q2.back ? 0.8 : 0.45) - hop * h * 0.12, [k, k * u], Math.sin(clamp(j, 0, 1) * Math.PI * 2) * (q2.back ? -4 : 4)); });
				f.spot(q.id, x, y, x + w, y + h, { how: f.how(q.id), up: !!(all[q.id] && all[q.id].up) });
			});
			f.say('frame');
		};
		return s;
	}

	/* ================= in depth: one renderer for every tile, its picture copied into each ================= */
	var Deep = { T: null, ren: null, wait: null, q: 0, slow: 0, lost: false, all: new Set() };
	Deep.use = function (go, no) {
		try { var c0 = document.createElement('canvas'); if (Deep.lost || !(c0.getContext('webgl2'))) return Promise.resolve().then(no); } catch (e) { return Promise.resolve().then(no); }
		if (!Deep.wait) Deep.wait = import(window.THREE_URL || new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href).then(function (T) {
			Deep.T = T; var r = Deep.ren = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setPixelRatio(1);
			r.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); Deep.lost = true; Deep.all.forEach(function (u) { u.lost(); }); Deep.all.clear(); }); Deep.q = Math.min(2, window.devicePixelRatio || 1); return T;
		});
		return Deep.wait.then(function (T) { go(T); }).catch(function (e) { if (window.console) console.warn('Tiles: no 3D here, the flat drawings stand in', e); no(); });
	};
	/* a place for a 3D picture: its scene, its light and its own canvas. view.draw(camera) renders and copies in one go */
	function View(f, T) {
		var cv = document.createElement('canvas'), pen = cv.getContext('2d'), scene = new T.Scene(), sun = new T.DirectionalLight(0xffffff, 2.5), sky = new T.HemisphereLight(0xffffff, 0xffffff, 1.9), v = { scene: scene, sun: sun, sky: sky, canvas: cv }, size = '', n = f.night, C = function (h) { return new T.Color(h); };
		cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'; f.host.appendChild(cv);
		sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3.4; scene.add(sun, sun.target, sky);
		sky.color.copy(C(n ? blend('#FCEED6', '#8156D2', 0.35) : blend('#FFFFFF', '#2453C9', 0.1))); sky.groundColor.copy(C(n ? blend('#1C2E4D', '#8156D2', 0.3) : blend('#FFF1E2', '#FF6B4F', 0.28))); sky.intensity = n ? 1.65 : 1.9;
		/* hour 0..1: the light comes over from the upper left to the upper right as the months go by */
		v.light = function (hour, r, at) { var a = mix(-0.66, 0.62, hour), dir = new T.Vector3(Math.sin(a) * 0.95, 0.86, v.front || 0.95).normalize(), K = sun.shadow.camera; sun.target.position.set(at[0], at[1], at[2]); sun.position.copy(sun.target.position).addScaledVector(dir, r * 4); sun.color.copy(C(n ? blend('#FCEED6', '#8FB2FF', 0.3 * (1 - hour)) : blend('#FFFFFF', '#F6BC4F', 0.1 + hour * 0.34))); sun.intensity = (n ? 2.3 : 2.45) * (v.power || 1); K.left = K.bottom = -r; K.right = K.top = r; K.near = r; K.far = r * 7; K.updateProjectionMatrix(); };
		v.draw = function (cam) {
			var r = Deep.ren, q = Deep.q, w = Math.round(f.W * q), h = Math.round(f.H * q); if (!r || Deep.lost || !w || !h) return; if (size !== w + 'x' + h) { cv.width = w; cv.height = h; size = w + 'x' + h; }
			var el0 = r.domElement; if (el0.width < w || el0.height < h) r.setSize(Math.max(el0.width, w), Math.max(el0.height, h), false); r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true); r.shadowMap.needsUpdate = true; r.render(scene, cam);
			pen.clearRect(0, 0, w, h); pen.drawImage(el0, 0, el0.height - h, w, h, 0, 0, w, h); v.frames = (v.frames || 0) + 1; v.tris = r.info.render.triangles; v.calls = r.info.render.calls;
			/* late frames: pixels first, then the shade's own fineness */
			if (f.ck && f.ck.dt > 26 && f.ck.moving()) { if (++Deep.slow > 14) { Deep.slow = 0; if (Deep.q > 1) Deep.q = Math.max(1, Deep.q - 0.5); else if (sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } } } else if (Deep.slow) Deep.slow -= 0.5;
		};
		v.lost = null; Deep.all.add(v);
		v.free = function () { Deep.all.delete(v); scene.traverse(function (m) { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach(function (q) { q.dispose(); }); }); if (sun.shadow.map) sun.shadow.map.dispose(); cv.remove(); };
		return v;
	}

	/* ---- the shelf in depth. One unit is one pixel in the plane of its front, so that what is measured there is true ---- */
	function DeepShelf(f, T, lost) {
		var v = View(f, T), S = window.Stuff(T, f.night), cam = new T.PerspectiveCamera(30, 1, 10, 9000), G = new T.Group(), s = {}, n = f.night, kits = new Map(), cab = null, faces = [], D = 60, mats = [], wall = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ color: DAY.ink, opacity: n ? 0.5 : 0.3 })), skin = new T.MeshLambertMaterial({ color: n ? blend(DAY.hero, DAY.cream, 0.22) : f.c('cream') }), still = '', list = new Map();
		v.front = 2.1; v.power = 0.86; v.scene.add(G); wall.receiveShadow = true; v.scene.add(wall); v.lost = function () { s.free(); lost(); };
		/* right, left, top, floor, and the wall at the back: pale by day and dark by night, so that a thing in its own colour stands clear of it */
		f.parts.forEach(function (q) {
			var g = new T.Group(), sides = (n ? ['-deep', '-deep', '-dark', '', '', '-dark'] : ['', '', '-deep', '-lit', '', q.tone === 'c1' ? '-lit' : '-pale']).map(function (x) { var m = new T.MeshLambertMaterial({ color: f.c(q.tone + x), side: T.BackSide }); if (n) m.emissive.set(f.c(q.tone)).multiplyScalar(0.16); mats.push(m); return m; }), box = new T.Mesh(new T.BoxGeometry(1, 1, 1), sides); box.receiveShadow = true; g.add(box); G.add(g); var hold = new T.Group(); g.add(hold); kits.set(q.id, { g: g, box: box, hold: hold, sides: sides, list: [], at: '' });
		});
		function rounded(x, y, w, h, r, C) { var q = new C(), e = Math.min(r, w / 2.2, h / 2.2); q.moveTo(x + e, y); q.lineTo(x + w - e, y); q.quadraticCurveTo(x + w, y, x + w, y + e); q.lineTo(x + w, y + h - e); q.quadraticCurveTo(x + w, y + h, x + w - e, y + h); q.lineTo(x + e, y + h); q.quadraticCurveTo(x, y + h, x, y + h - e); q.lineTo(x, y + e); q.quadraticCurveTo(x, y, x + e, y); return q; }
		function solid(geo, z) { var m = new T.Mesh(geo, skin); m.position.z = z; m.castShadow = m.receiveShadow = true; G.add(m); faces.push(m); }
		/* a front board with its openings: the shelf's own, and one for each box on top of it, which has its own sides too */
		function board(R, holes, r, deep) {
			var X = f.W / 2, Y = f.H / 2, sh = rounded(R.x - X, Y - R.y - R.h, R.w, R.h, r, T.Shape); holes.forEach(function (c) { sh.holes.push(rounded(c.x - X, Y - c.y - c.h, c.w, c.h, Math.min(8, c.w / 5, c.h / 5), T.Path)); });
			solid(new T.ExtrudeGeometry(sh, { depth: 7, bevelEnabled: true, bevelThickness: 2, bevelSize: 1.6, bevelOffset: -1.6, bevelSegments: 3, curveSegments: 6 }), -9);
			if (deep) { var ring = rounded(R.x - X + 1, Y - R.y - R.h + 1, R.w - 2, R.h - 2, r - 1, T.Shape); ring.holes.push(rounded(R.x - X + 4, Y - R.y - R.h + 4, R.w - 8, R.h - 8, 2, T.Path)); solid(new T.ExtrudeGeometry(ring, { depth: deep, bevelEnabled: false, curveSegments: 5 }), -deep - 8); }
		}
		function front(all) {
			var R = f.R, E = f.edge, key = f.parts.map(function (q) { var c = all[q.id]; return c ? [r1(c.x), r1(c.y), r1(c.w), r1(c.h), c.up ? 1 : 0].join() : ''; }).join('|') + f.W + 'x' + f.H; if (key === still) return; still = key; faces.splice(0).forEach(function (m) { G.remove(m); m.geometry.dispose(); });
			var X = f.W / 2, Y = f.H / 2, seen = f.parts.map(function (q) { return all[q.id]; }).filter(function (c) { return c && c.w > 1.5 && c.h > 1.5; }); board(R, seen.filter(function (c) { return !c.up; }), 15); seen.forEach(function (c) { if (c.up) board({ x: c.x - E, y: c.y - E, w: c.w + E * 2, h: c.h + E * 2 }, [c], 8, Math.min(D, Math.min(c.w, c.h) * 0.6)); });
			f.parts.forEach(function (q) { var kit = kits.get(q.id), c = all[q.id], ok = c && c.w > 1.5 && c.h > 1.5; kit.g.visible = ok; if (!ok) return; kit.g.position.set(c.x + c.w / 2 - X, Y - c.y - c.h / 2, -9); kit.box.scale.set(c.w + 1, c.h + 1, 1); kit.w = c.w; kit.h = c.h; kit.d = Math.min(D, Math.min(c.w, c.h) * (c.h < 56 ? 0.56 : 0.86)); stand(q, kit); });
		}
		/* how wide a thing is as it stands, turned a little, and where its middle then is; its depth is pressed to fit the shelf */
		var DEEP = 0.62;
		function turned(shape, yaw) { var x0 = 1e9, x1 = -1e9, c = Math.cos(yaw), n0 = Math.sin(yaw); [shape.box.min.x, shape.box.max.x].forEach(function (x) { [shape.box.min.z, shape.box.max.z].forEach(function (z) { var v0 = x * c + z * DEEP * n0; x0 = Math.min(x0, v0); x1 = Math.max(x1, v0); }); }); return { w: (x1 - x0) * 0.95, h: shape.h, mid: (x0 + x1) / 2 }; }
		function shapeOf(q) { var id = [q.type, q.variant, q.country].join('|'); if (!list.has(id)) list.set(id, solidOf(S, q)); return list.get(id); }
		function stand(q, kit) {
			var looks = looksOf(q), yaw = function (i) { return i % 2 ? 0.3 : -0.36; }, size = looks.map(function (x, i) { return turned(shapeOf(x), yaw(i)); }), want = pack(f, q.id, { w: kit.w, h: kit.h }, size), key = want.map(function (x) { return x.i; }).join();
			if (key !== kit.at) { kit.at = key; kit.list.forEach(function (x) { kit.hold.remove(x.node); }); kit.list = want.map(function (x) { var node = shapeOf(looks[x.i]).node.clone(); kit.hold.add(node); return { node: node, shape: shapeOf(looks[x.i]) }; }); }
			want.forEach(function (x, i) { var m = kit.list[i]; m.x = x.x; m.k = x.size / m.shape.h; m.i = i; m.yaw = yaw(x.i); m.mid = size[x.i].mid; });
		}
		s.build = function () {
			var R = f.R, dist = Math.max(f.W, f.H) * 1.5, X = f.W / 2, Y = f.H / 2; D = clamp(Math.min(R.w, R.h) * 0.29, 18, 84); cam.fov = 2 * Math.atan(f.H / 2 / dist) * 180 / Math.PI; cam.aspect = f.W / f.H; cam.position.set(0, 0, dist); cam.near = dist * 0.3; cam.far = dist * 2.4; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
			if (cab) { G.remove(cab); cab.children.forEach(function (m) { m.geometry.dispose(); }); } cab = new T.Group(); var cx = R.x + R.w / 2 - X, cy = Y - R.y - R.h / 2, ring = rounded(-R.w / 2 + 2, -R.h / 2 + 2, R.w - 4, R.h - 4, 14, T.Shape), body; ring.holes.push(rounded(-R.w / 2 + 7, -R.h / 2 + 7, R.w - 14, R.h - 14, 3, T.Path)); body = new T.Mesh(new T.ExtrudeGeometry(ring, { depth: D, bevelEnabled: false, curveSegments: 6 }), skin); body.castShadow = true; cab.add(body); cab.position.set(cx, cy, -D - 8); G.add(cab);
			G.userData.c = [cx, cy]; wall.scale.set(f.W * 1.6, f.H * 1.9, 1); wall.position.z = -D - 13; v.sun.shadow.normalBias = 0.9; v.sun.shadow.bias = -0.0006; still = ''; f.parts.forEach(function (q) { kits.get(q.id).at = ''; });
		};
		var P3 = new T.Vector3();
		function seen(x, y) { P3.set(x, y, 0).applyMatrix4(G.matrixWorld).project(cam); return [(P3.x + 1) / 2 * f.W, (1 - P3.y) / 2 * f.H]; }
		s.paint = function () {
			var p = f.ck.p, all = f.cells(), c = G.userData.c; front(all); G.position.set(c[0], c[1], 0); G.rotation.set(0, 0, 0);
			var yaw = p.x * 0.2, pit = p.y * 0.13; G.matrixAutoUpdate = false; G.matrix.makeTranslation(c[0], c[1], -D * 0.4).multiply(new T.Matrix4().makeRotationY(yaw)).multiply(new T.Matrix4().makeRotationX(pit)).multiply(new T.Matrix4().makeTranslation(-c[0], -c[1], D * 0.4)); G.updateMatrixWorld(true);
			f.parts.forEach(function (q) {
				var kit = kits.get(q.id); if (!kit.g.visible) { f.spot(q.id, 0, 0, 0, 0); return; } var u = p['u' + q.id], j = clamp(p['j' + q.id], 0, 1), d = kit.d * clamp(u, 0.02, 1), hop = Math.sin(j * Math.PI), swing = Math.sin(j * Math.PI * 2) * (1 - j * 0.4);
				kit.box.scale.z = d; kit.box.position.z = -d / 2; if (n) kit.sides.forEach(function (m) { m.emissiveIntensity = 1 + hop * 1.6; }); else kit.sides.forEach(function (m) { m.emissive.set(f.c('cream')).multiplyScalar(hop * 0.16); });
				kit.list.forEach(function (m) { var sz = m.k * Math.max(0.001, u), x = m.x - m.mid * m.k; m.node.scale.set(m.k * (0.6 + 0.4 * u), sz, m.k * DEEP); m.node.position.set(x, -kit.h / 2 + hop * kit.h * 0.07, -d * (m.i ? 0.74 : kit.list.length > 1 ? 0.34 : 0.5) + hop * (d * 0.5 + 12)); m.node.position.x += (kit.g.position.x + m.x) * -m.node.position.z / cam.position.z; /* seen from the middle it still stands in the middle of its own room */ m.node.rotation.y = m.yaw + swing * 0.55 + p.x * 0.12; });
				var X = f.W / 2, Y = f.H / 2, e = all[q.id], a = seen(e.x - X, Y - e.y), b = seen(e.x + e.w - X, Y - e.y - e.h); f.spot(q.id, a[0], a[1], b[0], b[1], { how: f.how(q.id), up: !!(all[q.id] && all[q.id].up) });
			});
			v.light(p.hour * 0.9, Math.max(f.W, f.H) * 0.62, [0, 0, -D / 2]); v.draw(cam); f.say('frame');
		};
		s.info = function () { return { frames: v.frames, tris: v.tris, calls: v.calls }; }; f.t.info = s.info;
		s.free = function () { v.free(); S.free(); skin.dispose(); mats.forEach(function (m) { m.dispose(); }); };
		return s;
	}

	/* ================= Largest: the home itself, turning under the finger =================
	   It is painted up from the ground as far as it is ours; above the line it is the navy of what is owed. The line climbs as the months go by, and at the last payment the whole house is in colour.
	   o.rec the record ({ id, name, tone, type, fig }); o.owedOn what is left on it, one figure a month (left out: nothing is owed on it, and it is painted whole). */
	var NAVY = [blend('#1C2E4D', '#13213A', 0.4), blend('#1C2E4D', '#FFFFFF', 0.36)];
	function navyOf(h) { var c = rgb(h), l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return blend(NAVY[0], NAVY[1], clamp(l, 0, 1)); }
	function largestOf(which) { var q = pickOf(typeof which === 'string' ? which : 'all') || pickOf('all'), r = q && q.largest.rows[0]; return r || { id: 'home', tone: 'c1' }; }
	/* the household's made-up mortgage is the loan on its home; the server has to say which loan is on which home */
	function owedOn(rec) { var P = page(); if (rec.owed) return rec.owed.map(num); if (!P || rec.id !== 'home') return null; var l = P.loans.filter(function (q) { return q.id === 'mortgage'; })[0]; return l ? l.left.map(function (x) { return num(x.fig); }) : null; }
	function worth(rec) { var P = page(), r = rec.id === 'home' && P ? pickOf('all').largest.rows.filter(function (q) { return q.id === 'home'; })[0] : rec; return num(r && r.fig) || 0; }
	function Largest(host, o) {
		var f = Frame(host, o, 'largest'), t = f.t, rec = o.rec || largestOf(null), left = o.owedOn ? o.owedOn.map(num) : owedOn(rec), full = o.rec && o.rec.fig ? num(o.rec.fig) : worth(rec), month = o.month || 0, flat = null, deep = null, REST = -0.56;
		var ck = Clock(f.calm, function () { if (deep) deep.paint(); else if (flat) flat.paint(); }), p = ck.p, spin = { v: 0 }; p.ang = REST; p.x = 0; p.y = 0; p.up = 1; p.jump = 0; p.ours = ours(month); f.ck = ck;
		function ours(i) { if (f.hidden || !left || !full) return 1; var a = clamp(Math.floor(i), 0, left.length - 1), b = Math.min(left.length, a + 1), v = i >= left.length ? 0 : mix(left[a], b < left.length ? left[b] : 0, clamp(i - a, 0, 1)); return clamp(1 - v / full, 0, 1); }
		f.rec = function () { return rec; }; f.owes = function () { return !f.hidden && !!left && p.ours < 0.9995; };
		/* let go, it turns on by itself a little and stops */
		ck.each = function (dt) { if (!spin.v || spin.held) return; p.ang += spin.v * dt; spin.v *= Math.exp(-dt / 300); if (Math.abs(spin.v) < 0.00006) { spin.v = 0; ck.busy = false; } };
		t.fit = function () { if (!f.size()) return t; if (flat) flat.build(); if (deep) deep.build(); ck.now(); return t; };
		t.month = function (i, ms) { month = i; var v = ours(i); if (ms) ck.to('ours', v, ms, EASE.both); else { ck.set('ours', v); ck.wake(); } return t; };
		t.show = function (r, more) { rec = r || largestOf(null); left = more && more.owedOn ? more.owedOn.map(num) : owedOn(rec); full = num(rec.fig) || worth(rec); ck.set('ours', ours(month)); ck.set('ang', REST - 1.1); ck.to('ang', REST, 620, EASE.back); ck.set('up', f.calm() ? 1 : 0.55); ck.to('up', 1, 520, EASE.back); if (flat) flat.build(); if (deep) deep.form(); ck.wake(); return t; };
		t.part = function (w) { var r = pickOf('all') && (typeof w === 'string' || !w) ? largestOf(w) : null; if (!r) return t; /* with no page to read, the record it was given stays */ if (r.id !== rec.id) t.show(r); else { rec = r; if (flat) ck.wake(); } return t; };
		t.hide = function (on) { f.hidden = !!on; ck.set('ours', ours(month)); ck.wake(); return t; };
		t.tilt = function (x, y) { ck.lean('x', x == null ? 0 : clamp(x, -1, 1), x == null ? 200 : 90); ck.lean('y', y == null ? 0 : clamp(y, -1, 1), y == null ? 200 : 90); return t; };
		/* by hand: dx in px of the host; held false lets it run on */
		t.turn = function (dx, held) { if (f.calm() && !held) { spin.v = 0; return t; } var d = dx / Math.max(90, f.W) * 3.6; ck.set('ang', p.ang + d); if (held === false) { spin.held = false; spin.v = clamp(spin.last || 0, -0.012, 0.012); ck.busy = Math.abs(spin.v) > 0.0001; } else { var now = performance.now(), dt = Math.max(8, now - (spin.at || now - 16)); spin.last = dt > 80 ? 0 : mix(spin.last || 0, d / dt, 0.5); spin.at = now; spin.held = true; } ck.wake(); return t; };
		t.press = function () { f.say('press', rec.id); var to = REST + Math.round((p.ang - REST) / (Math.PI * 2) + 1) * Math.PI * 2; spin.v = 0; ck.busy = false; ck.set('jump', 0); ck.to('jump', 1, 720, EASE.line).then(function () { ck.set('jump', 0); ck.wake(); }); return ck.to('ang', to, 820, EASE.out).then(function () { ck.set('ang', REST); }); };
		t.arrive = function (wait) { if (f.calm()) return Promise.resolve(); var v = ours(month); ck.set('up', 0); ck.set('ang', REST - 2.3); ck.set('ours', 0); ck.now(); ck.to('up', 1, 560, EASE.back, wait || 0); ck.to('ours', v, 620, EASE.out, (wait || 0) + 240); return ck.to('ang', REST, 860, EASE.out, wait || 0); };
		t.free = function () { ck.free(); if (deep) deep.free(); f.close(); host.textContent = ''; };
		f.size(); flat = FlatThing(f); flat.build(); flat.paint();
		if (!f.flat()) Deep.use(function (T) { if (f.dead) return; deep = DeepThing(f, T, function () { deep = null; flat.show(true); ck.now(); f.say('fail'); }); deep.build(); flat.show(false); ck.now(); f.say('ready'); }, function () { f.say('fail'); });
		else Promise.resolve().then(function () { f.say('ready'); });
		return t;
	}
	/* under a tall block of words the thing stands to the right, and its roof may rise beside the last of them */
	function stage(f) { var R = f.room(), up = 16; if (f.pad.top < f.H * 0.4 || f.W < 230 || f.pad.left > f.W * 0.25) return R; var x = f.W * 0.19, b = { x: x, y: f.pad.top - up, w: f.W - x - 4, h: f.H - f.pad.top + up - 8 }; b.cx = b.x + b.w / 2; b.foot = b.y + b.h; return b; }
	function FlatThing(f) {
		var svg = null, s = {}, G = null;
		s.show = function (on) { s.off = !on; if (svg) svg.style.display = on ? 'block' : 'none'; };
		s.build = function () {
			if (svg) svg.remove(); svg = f.svg(); if (s.off) svg.style.display = 'none'; var rec = f.rec(), what = lookOf(rec), z = flatSize(what), d = { h: z.h, w: z.w / 2, mid: (z.x0 + z.x1) / 2 }, id = 'tlh' + (++ids), R = stage(f), k = Math.min(R.h * 0.9 / d.h, R.w * 0.9 / z.w), g = sv('g'), owed = sv('g'), paint = sv('g', { 'clip-path': 'url(#' + id + ')' }), clip = sv('rect', { x: -90, y: -140, width: 200, height: 160 }), line = sv('rect', { x: d.mid - d.w - 5, width: d.w * 2 + 10, height: 2, rx: 1, fill: f.c('cream') });
			var sh = sv('ellipse', { cx: d.mid + d.w * 0.2, cy: -1, rx: d.w * 1.25, ry: 10, fill: shade(svg, f.night) }); svg.appendChild(sv('defs', {}, [sv('clipPath', { id: id }, [clip])])); flatOf(owed, what, f.night, navyOf); flatOf(paint, what, f.night); g.appendChild(sh); g.appendChild(owed); g.appendChild(paint); g.appendChild(line); svg.appendChild(g); G = { g: g, clip: clip, line: line, owed: owed, k: k, d: d, R: R };
		};
		s.paint = function () {
			var p = f.ck.p, R = G.R, k = G.k, d = G.d, x = R.cx - d.mid * k, y = R.foot - R.h * 0.05, hop = Math.sin(clamp(p.jump, 0, 1) * Math.PI), turn = Math.sin(p.ang - -0.56) * 5; move(G.g, x + p.x * 4, y - hop * 9, [k * (1 - Math.abs(turn) * 0.01), k * Math.max(0.001, p.up)], 0);
			var h = d.h * p.ours, part = f.owes(); G.clip.setAttribute('y', r1(part ? -h : -140)); G.clip.setAttribute('height', r1(part ? h + 12 : 160)); G.owed.style.display = part ? '' : 'none'; G.line.style.display = part ? '' : 'none'; G.line.setAttribute('y', r1(-h - 1));
			spots(f, R.cx, y, d.w * k, d.h * k, part, p.ours); f.say('frame');
		};
		return s;
	}
	function spots(f, x, foot, half, high, part, ours) { var l = x - half, r = x + half, top = foot - high, y = foot - high * ours; f.spot('home', l, top, r, foot); f.spot(f.rec().id, l, top, r, foot); if (part) { f.spot('ours', l, y, r, foot, { x: r, y: y }); f.spot('owed', l, top, r, y, { x: r, y: (top + y) / 2 }); } else { f.spot('ours', l, top, r, foot, { x: r, y: top }); f.spot('owed', 0, 0, 0, 0); } }
	function DeepThing(f, T, lost) {
		var v = View(f, T), stuff = window.Stuff(T, f.night), cam = new T.PerspectiveCamera(22, 1, 0.5, 60), S = new T.Group(), shape = null, n = f.night, s = {}, U = { uLine: { value: 9 }, uTop: { value: 1 }, uLo: { value: new T.Color(NAVY[0]) }, uHi: { value: new T.Color(NAVY[1]) }, uEdge: { value: new T.Color(f.c('cream')) }, uThin: { value: 0.012 } };
		var mat = new T.MeshLambertMaterial({ vertexColors: true }), lamp = new T.MeshBasicMaterial({ vertexColors: true });
		/* above the line every colour becomes the navy of its own lightness; the line itself is a thin lit edge */
		[mat, lamp].forEach(function (m) { m.onBeforeCompile = function (sh) { Object.assign(sh.uniforms, U); sh.vertexShader = swap(swap(sh.vertexShader, '#include <common>', '#include <common>\nvarying float vUp;'), '#include <begin_vertex>', '#include <begin_vertex>\nvUp = transformed.y;'); sh.fragmentShader = swap(swap(sh.fragmentShader, '#include <common>', '#include <common>\nvarying float vUp; uniform float uLine; uniform float uThin; uniform vec3 uLo; uniform vec3 uHi; uniform vec3 uEdge;'), '#include <color_fragment>', '#include <color_fragment>\n{ float l = sqrt(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))); vec3 navy = mix(uLo, uHi, clamp(l, 0.0, 1.0)); diffuseColor.rgb = vUp > uLine ? navy : diffuseColor.rgb; diffuseColor.rgb = mix(diffuseColor.rgb, uEdge, 1.0 - smoothstep(uThin * 0.7, uThin, abs(vUp - uLine))); }'); }; });
		var floor = new T.Mesh(new T.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: DAY.ink, opacity: n ? 0.5 : 0.34 })); floor.receiveShadow = true; v.scene.add(S, floor); v.lost = function () { s.free(); lost(); }; v.sun.shadow.normalBias = 0.022; v.sun.shadow.bias = -0.0006; v.sun.shadow.mapSize.set(1536, 1536); v.sun.shadow.radius = 4;
		s.form = function () { if (shape) { S.remove(shape.node); shape.node.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); } var rec = f.rec(); shape = solidOf(stuff, lookOf(rec)); shape.node.traverse(function (m) { if (m.isMesh) m.material = m.material === stuff.skins[1] ? lamp : mat; }); S.add(shape.node); var b = shape.box; shape.r = Math.max(Math.hypot(b.max.x, b.max.z), Math.hypot(b.min.x, b.min.z), Math.hypot(b.max.x, b.min.z), Math.hypot(b.min.x, b.max.z)); aim(); };
		var P3 = new T.Vector3(), view = { up: 0.2, D: 9 };
		/* as near as it can come with the whole turning thing in the room that is left clear */
		function aim() {
			if (!shape || !f.W) return; var R = stage(f), h = shape.h, r = shape.r * 0.9, up = view.up, D = 9, i; cam.fov = 22; cam.aspect = f.W / f.H; var tan = Math.tan(cam.fov / 2 * Math.PI / 180);
			for (i = 0; i < 6; i++) { var px = f.H / 2 / tan / D, wide = 2 * r * px * 1.03, tall = (h * Math.cos(up) + 2 * r * Math.sin(up) * 0.72) * px; D *= Math.max(wide / (R.w * 0.98), tall / (R.h * 0.95)); }
			view.D = D; view.px = f.H / 2 / tan / D; view.dx = (R.cx - f.W / 2) / view.px; view.dy = (R.y + R.h * 0.5 - f.H / 2) / view.px; view.mid = h * 0.5;
		}
		s.build = function () { if (!shape) s.form(); else aim(); };
		function flatOf(x, y, z) { P3.set(x, y, z).project(cam); return [(P3.x + 1) / 2 * f.W, (1 - P3.y) / 2 * f.H]; }
		s.paint = function () {
			if (!shape) return; var p = f.ck.p, up = view.up + p.y * 0.07, hop = Math.sin(clamp(p.jump, 0, 1) * Math.PI), c = Math.cos(up), sn = Math.sin(up), D = view.D; S.rotation.y = p.ang + p.x * 0.24; S.position.y = hop * 0.16; S.scale.set(mix(0.72, 1, p.up), Math.max(0.001, p.up), mix(0.72, 1, p.up));
			cam.position.set(-view.dx, view.mid + sn * D + view.dy * c, c * D); cam.near = D * 0.4; cam.far = D * 2.2; cam.rotation.set(-up, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
			var part = f.owes(); U.uLine.value = part ? shape.h * p.ours : 99; U.uThin.value = 1.6 / view.px; v.light(0.08, shape.r * 1.9, [0.3, 0.5, 0]); v.draw(cam);
			var a = flatOf(0, 0, 0), b = flatOf(0, shape.h, 0), w = (shape.box.max.x - shape.box.min.x) / 2 * view.px; spots(f, a[0], a[1], w, a[1] - b[1], part, p.ours); f.say('frame');
		};
		f.t.info = function () { return { frames: v.frames, tris: v.tris, calls: v.calls }; };
		s.free = function () { v.free(); stuff.free(); mat.dispose(); lamp.dispose(); };
		return s;
	}

	/* ================= Debts: what is owed, as a range of paper hills that runs down to nothing =================
	   The top edge is the total, month by month, from zero; each loan is a sheet in it. Where the walker has been lies in the dark, what is left stands in the light. A flag goes up where a loan ends. */
	function Range(host, o) {
		var f = Frame(host, o, 'debts'), t = f.t, c = f.c, n = f.night, loans = loansOf(o).filter(function (l) { return l.owed.length; }), N = Math.max(2, monthsOf(o)), svg = null, G = null, month = o.month || 0, lit = null;
		loans.forEach(function (l) { l.v = Array.from({ length: N }, function (_, i) { return i < l.ends && i < l.owed.length ? l.owed[i] : 0; }); }); loans.sort(function (a, b) { return b.ends - a.ends || b.owed[0] - a.owed[0]; });
		var ck = Clock(f.calm, function () { paint(); }), p = ck.p; p.m = month; p.up = 1; p.x = 0; p.y = 0; p.hop = 0; p.glow = 0; f.ck = ck;
		function even(l) { return l.v.map(function (v, i) { return i < l.ends ? (1 - i / Math.max(1, l.ends)) / loans.length : 0; }); }
		function heights() { var run = new Array(N).fill(0); return loans.map(function (l) { var v = f.hidden ? even(l) : l.v; run = run.map(function (a, i) { return a + v[i]; }); return run.slice(); }); }
		function build() {
			if (svg) svg.remove(); svg = f.svg(); var R = f.room(), B = R.foot - Math.max(8, R.h * 0.06), S = clamp(R.h / 168, 0.7, 1.5), x0 = 0, x1 = R.x + R.w - 15 * S - 6, top = R.y + 44 * S + 8, list = heights(), most = list.length ? Math.max.apply(null, list[list.length - 1]) || 1 : 1, X = function (m) { return mix(R.x + 16 * S + 4, x1, m / (N - 1)); }, WB = f.pad.wordsBottom || 0;
			/* as high as the tile lets it be, and the walker still passes under the words at every month */
			var high = B - top; if (WB && list.length) list[list.length - 1].forEach(function (v, m) { if (v > 0 && X(m) + 12 * S > f.pad.wordsLeft) high = Math.min(high, Math.max(R.h * 0.2, B - WB - 42 * S) * most / v); }); top = B - high; var Y = function (v) { return B - high * v / most; };
			G = { R: R, B: B, S: S, X: X, Y: Y, x0: x0, x1: x1, list: list, most: most, tot: list.length ? list[list.length - 1] : new Array(N).fill(0), flags: [] };
			var id = 'tld' + (++ids), defs = svg.appendChild(sv('defs')), far = sv('g'), moon = sv('g'), past = sv('g'), todo = sv('g', { 'clip-path': 'url(#' + id + 'r)' }), marks = sv('g'), man = sv('g');
			G.clip = sv('rect', { x: 0, y: -50, width: f.W + 200, height: f.H + 100 }); defs.appendChild(sv('clipPath', { id: id + 'r' }, [G.clip]));
			function grad(k, a, b, oa, ob) { var g = sv('linearGradient', { id: id + k, x1: 0, x2: 0, y1: 0, y2: 1 }, [sv('stop', { offset: 0, 'stop-color': c(a), 'stop-opacity': oa == null ? 1 : oa }), sv('stop', { offset: 1, 'stop-color': c(b), 'stop-opacity': ob == null ? 1 : ob })]); defs.appendChild(g); return 'url(#' + id + k + ')'; }
			/* the sky: a dawn that comes up with the last payment, and the sun that waits behind the end of the range */
			G.dawn = svg.appendChild(sv('rect', { x: 0, y: f.H * 0.2, width: f.W, height: f.H * 0.8, fill: grad('dawn', 'coral', 'coral', 0, 0.85), opacity: 0 })); G.moon = moon; G.sunR = clamp((B - WB) * 0.2, 11, 34); G.rise = Math.min(B - G.sunR * 1.7, Math.max(R.y + G.sunR * 2 + 4, WB ? WB + G.sunR * 1.7 : 0)); moon.appendChild(sv('circle', { r: G.sunR * 1.9, fill: c('cream'), opacity: 0.1 })); moon.appendChild(sv('circle', { r: G.sunR * 1.42, fill: c('cream'), opacity: 0.14 })); moon.appendChild(sv('circle', { r: G.sunR, fill: c('cream') })); svg.appendChild(moon);
			/* two far folds, only air */
			[[0.5, 0.62, 2.3], [0.34, 0.9, 0.5]].forEach(function (q, j) { var d = 'M-20 ' + B, i; for (i = 0; i <= 24; i++) { var u = i / 24; d += 'L' + r1(-20 + (f.W + 40) * u) + ' ' + r1(B - (B - top) * q[0] * (0.55 + 0.45 * Math.sin(u * 7 * q[1] + q[2]) + 0.14 * Math.sin(u * 19 + j))); } far.appendChild(sv('path', { d: d + 'L' + (f.W + 20) + ' ' + B + 'Z', fill: blend(c('hero'), blend('#2453C9', '#FFFFFF', 0.4), 0.2 - j * 0.07) })); }); svg.appendChild(far); G.far = far;
			/* the sheets: the whole first, then each one less in front of it. The first month runs on to the tile's edge */
			var tint = loans.map(function (l, i) { var u = loans.length < 2 ? 0 : i / (loans.length - 1); return [blend(blend('#1C2E4D', '#2453C9', 0.3), '#FFFFFF', 0.34 + 0.46 * u), blend(blend('#1C2E4D', '#6B3FB8', 0.12), '#FFFFFF', 0.12 + 0.34 * u)]; });
			function outline(v, soft) { var d = 'M-4 ' + r1(Y(v[0])) + 'L' + r1(X(0)) + ' ' + r1(Y(v[0])), i; for (i = 1; i < N; i++) if (i === N - 1 || v[i] !== v[i - 1] || v[i] !== v[i + 1]) d += 'L' + r1(X(i)) + ' ' + r1(Y(v[i])); return d; }
			list.slice().reverse().forEach(function (v, j) { var i = list.length - 1 - j, d = outline(v), close = 'L' + r1(X(N - 1)) + ' ' + B + 'L-4 ' + B + 'Z'; grad('a' + i, tint[i][0], tint[i][1]); grad('b' + i, blend('#1C2E4D', '#FFFFFF', 0.2 + 0.1 * i / list.length), '#1C2E4D');
				past.appendChild(sv('path', { d: d + close, fill: 'url(#' + id + 'b' + i + ')', 'stroke-linejoin': 'round' })); var g = sv('g'); g.appendChild(sv('path', { d: d + close, fill: 'url(#' + id + 'a' + i + ')' })); g.appendChild(sv('path', { d: d, fill: 'none', stroke: blend(tint[i][0], '#FFFFFF', 0.5), 'stroke-width': i === list.length - 1 ? 2.4 * Math.max(0.8, S) : 1.1, 'stroke-linejoin': 'round' })); todo.appendChild(g); loans[i].node = g; });
			/* bands across the range, one for every round sum of what is owed, all of a height: the scale, without a number */
			if (!f.hidden && most > 1) { var unit = Math.pow(10, Math.floor(Math.log10(most))), step = [0.1, 0.2, 0.25, 0.5, 1].map(function (q) { return q * unit; }).filter(function (q) { return most / q <= 8.5; })[0] || unit, band = sv('g', { 'clip-path': 'url(#' + id + 't)' }), v0; defs.appendChild(sv('clipPath', { id: id + 't' }, [sv('path', { d: outline(G.tot) + 'L' + r1(X(N - 1)) + ' ' + B + 'L-4 ' + B + 'Z' })])); for (v0 = step; v0 < most; v0 += step * 2) band.appendChild(sv('rect', { x: -4, y: r1(Y(Math.min(most, v0 + step))), width: f.W + 8, height: r1(Y(v0) - Y(Math.min(most, v0 + step))), fill: '#FFFFFF', opacity: 0.11 })); todo.appendChild(band); }
			svg.appendChild(past); svg.appendChild(todo); G.past = past; G.todo = todo;
			/* the way walked: a coral line along the top */
			G.way = svg.appendChild(sv('path', { d: outline(G.tot), fill: 'none', stroke: c('coral'), 'stroke-width': 3 * Math.max(0.8, S), 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'clip-path': 'url(#' + id + 'l)' })); G.back = sv('rect', { x: -10, y: -50, width: 10, height: f.H + 100 }); defs.appendChild(sv('clipPath', { id: id + 'l' }, [G.back]));
			svg.appendChild(sv('rect', { x: -4, y: B - 0.5, width: f.W + 8, height: f.H - B + 6, fill: blend(c('hero'), c('ink'), n ? 0.5 : 0.35) }));
			/* a flag for each month in which a loan ends; those too near one another share one */
			var seen = new Map(); loans.forEach(function (l) { if (!seen.has(l.ends)) seen.set(l.ends, []); seen.get(l.ends).push(l); }); if (!seen.size) seen.set(N, []); var was = -99; Array.from(seen.keys()).sort(function (a, b) { return a - b; }).forEach(function (m) { var last = m >= N - 1, x = X(Math.min(last ? m : Math.max(0, m - 1), N - 1)); if (!last && x - was < 11 * S) { G.flags[G.flags.length - 1].from = m; return; } if (!last) was = x; var k = last ? 1 : 0.5, h = 40 * S * k, g = sv('g'), cloth = sv('path', { d: 'M0 0L' + r1(19 * S * k) + ' ' + r1(5.5 * S * k) + 'L0 ' + r1(12 * S * k) + 'Z', fill: last ? c('coral') : c('gold') }), wait = last ? null : sv('path', { d: 'M0 0L' + r1(19 * S * k) + ' ' + r1(5.5 * S * k) + 'L0 ' + r1(12 * S * k) + 'Z', fill: blend(c('hero'), c('paper'), 0.62), transform: 'translate(1 ' + r1(-h) + ')' }); g.appendChild(sv('rect', { x: -1.1, y: -h, width: 2.2, height: h, rx: 1, fill: c('cream') })); cloth.setAttribute('transform', 'translate(1 ' + r1(-h) + ')'); if (wait) g.appendChild(wait); g.appendChild(cloth); marks.appendChild(g); G.flags.push({ m: m, from: m, last: last, g: g, cloth: cloth, x: x, y: last ? B : Y(G.tot[Math.max(0, m - 1)]), h: h, up: last || month >= m ? 1 : 0, s: S * k }); p['f' + m] = last || month >= m ? 1 : 0; });
			svg.appendChild(marks); walker(man, S); svg.appendChild(man); G.man = man;
			loans.forEach(function (l, i) { var v = list[i], low = i ? list[i - 1] : new Array(N).fill(0), q = Math.min(l.ends - 1, Math.round(l.ends * 0.3)); q = Math.max(0, q); f.spot(l.id, X(0), Y(v[q]), X(Math.min(N - 1, l.ends)), Math.max(Y(low[q]), Y(v[q]) + 1), { x: X(q), y: (Y(v[q]) + Y(low[q])) / 2 }); });
			var e = G.flags.filter(function (q) { return q.last; })[0], ex = e ? e.x : x1; f.spot('end', ex - 8, B - 44 * S, ex + 20 * S, B, { x: ex, y: B - 40 * S });
		}
		/* a small figure in a long coat and a scarf; the feet at 0, about 36 high at 1 */
		function walker(g, S) {
			var k = sv('g', { transform: 'scale(' + r1(S * 1.12) + ')' }), leg = function (col) { return sv('path', { d: 'M0 0L0 13', stroke: col, 'stroke-width': 3.6, 'stroke-linecap': 'round', fill: 'none' }); }, q = function (d, fill) { return sv('path', { d: d, fill: fill, 'stroke-linejoin': 'round' }); };
			G.legA = leg(blend(c('ink'), c('cream'), 0.25)); G.legB = leg(c('ink')); k.appendChild(sv('ellipse', { cx: 2, cy: 0, rx: 9, ry: 2, fill: DAY.ink, opacity: 0.35 })); k.appendChild(G.legA); G.tail = q('M-3 -27.5Q-11 -28 -15 -24Q-11 -24.5 -3 -23.5Z', c('gold')); k.appendChild(G.tail); k.appendChild(G.legB);
			k.appendChild(q('M-4 -27Q-6.6 -18 -7.4 -9.4Q0 -7 7 -9.4Q6.4 -18 4 -27Q0 -29 -4 -27Z', c('coral'))); k.appendChild(q('M1 -27.8L4 -27Q6.4 -18 7 -9.4Q5 -8.6 2.4 -8.3Z', blend(c('coral'), c('c1'), 0.55))); k.appendChild(sv('circle', { cx: 0.6, cy: -31.4, r: 4.2, fill: c('cream') })); k.appendChild(q('M-4.6 -28.4Q0 -25 5 -28.2L4.6 -25.6Q0 -22.8 -4.4 -25.8Z', c('gold'))); k.appendChild(q('M-6.4 -33.6Q0 -31.6 7.2 -33.8L4.6 -35L3.8 -39.4Q0 -41 -3.4 -39.2L-4 -34.8Z', c('cream'))); k.appendChild(q('M-3.95 -36L4.4 -36.2L4.6 -35L-4 -34.8Z', c('coral'))); k.appendChild(sv('path', { d: 'M1 -23L7.6 -17.6', stroke: blend(c('coral'), c('c1'), 0.4), 'stroke-width': 3, 'stroke-linecap': 'round' })); G.stick = sv('path', { d: 'M8.4 -19L10.6 0', stroke: c('cream'), 'stroke-width': 1.3, 'stroke-linecap': 'round' }); k.appendChild(G.stick); g.appendChild(k);
		}
		/* nothing owed: the walker is already at the flag, in the light */
		function list0() { return G.list.length > 0; }
		function at(m) { var a = clamp(Math.floor(m), 0, N - 1), b = Math.min(N - 1, a + 1); return mix(G.tot[a], G.tot[b], m - a); }
		function paint() {
			if (!G) return; var m = list0() ? clamp(p.m, 0, N - 1) : N - 1, x = G.X(m), y = G.Y(at(m)), B = G.B, S = G.S, u = p.up, done = m / (N - 1);
			/* the whole range stands up from the ground as it arrives */
			[G.past, G.todo, G.way].forEach(function (g) { g.setAttribute('transform', u === 1 ? 'translate(' + r1(p.x * -2) + ' 0)' : 'translate(0 ' + r1(B * (1 - u)) + ') scale(1 ' + Math.max(0.001, Math.round(u * 1e3) / 1e3) + ')'); }); move(G.far, p.x * 5, p.y * 2); move(G.moon, mix(G.x1 - G.sunR * 1.1, G.x1 - G.sunR * 2.1, done) + p.x * 8, mix(B - G.sunR * 1.5, G.rise, Math.pow(done, 0.8)) + p.y * 4); G.dawn.setAttribute('opacity', r1(Math.pow(done, 5) * 7) / 10);
			G.clip.setAttribute('x', r1(x)); G.back.setAttribute('width', r1(Math.max(0, x + 10))); var hop = Math.sin(clamp(p.hop, 0, 1) * Math.PI) * 7 * S, yy = B - (B - y) * u; move(G.man, x, yy - hop);
			/* the legs go by the distance covered, so they stop when the walker stops */
			var step = Math.sin(x / (5.2 * S)) * (G.still ? 0 : 1); G.legA.setAttribute('transform', 'translate(-1 -11.5) rotate(' + r1(step * 24) + ')'); G.legB.setAttribute('transform', 'translate(1.4 -11.5) rotate(' + r1(-step * 24) + ')'); G.tail.setAttribute('transform', 'rotate(' + r1(-p.x * 6 + step * 6) + ' -3 -26)');
			G.flags.forEach(function (q) { var a = p['f' + q.m]; move(q.g, q.x + (u === 1 && !q.last ? p.x * -2 : 0), q.last ? q.y : B - (B - q.y) * u, q.last ? [1, Math.max(0.01, a) * Math.min(1, u)] : 1 + Math.sin(clamp(a, 0, 1) * Math.PI) * 0.35); if (!q.last) { q.cloth.setAttribute('transform', 'translate(1 ' + r1(-q.h) + ') scale(' + r1(clamp(a, 0, 1)) + ' 1)'); q.g.setAttribute('opacity', a < 0.5 && Math.abs(q.x - x) < 12 * S ? 0 : 1); } }); if (lit) lit.forEach(function (l, i) { l.node.setAttribute('opacity', l.on ? 1 : mix(1, 0.34, p.glow)); });
			f.spot('owed', x - 9 * S, yy - 42 * S, x + 11 * S, yy, { x: x, y: yy }); f.say('frame');
		}
		function flags(ms) { G.flags.forEach(function (q) { if (q.last) return; var on = month >= q.m ? 1 : 0; if (q.up === on) return; q.up = on; if (ms === 0 && f.calm()) ck.set('f' + q.m, on); else ck.to('f' + q.m, on, on ? 380 : 160, on ? EASE.back : EASE.out); }); }
		t.fit = function () { if (!f.size()) return t; build(); paint(); return t; };
		t.month = function (i, ms) { month = clamp(i, 0, N - 1); if (ms) ck.to('m', month, ms, EASE.both); else ck.set('m', month); flags(ms); ck.wake(); return t; };
		t.hide = function (on) { f.hidden = !!on; build(); paint(); return t; };
		t.tilt = function (x, y) { ck.lean('x', x == null ? 0 : clamp(x, -1, 1), x == null ? 190 : 90); ck.lean('y', y == null ? 0 : clamp(y, -1, 1), y == null ? 190 : 90); return t; };
		/* a loan stands out: the others step back. Nothing, or the same again, lets go */
		t.press = function (id) { f.say('press', id || 'owed'); var l = loans.filter(function (q) { return q.id === id; })[0]; if (l) { var same = lit && l.on; loans.forEach(function (q) { q.on = q === l; }); lit = loans; return ck.to('glow', same ? 0 : 1, 260).then(function () { if (same) loans.forEach(function (q) { q.on = false; }); }); } ck.set('hop', 0); return ck.to('hop', 1, 460, EASE.line).then(function () { ck.set('hop', 0); ck.wake(); }); };
		t.arrive = function (wait) { if (f.calm()) return Promise.resolve(); ck.set('up', 0); var e = G && G.flags.filter(function (q) { return q.last; })[0]; if (e) { ck.set('f' + e.m, 0); ck.to('f' + e.m, 1, 360, EASE.back, (wait || 0) + 500); } ck.now(); return ck.to('up', 1, 640, EASE.back, wait || 0); };
		/* a finger along the range chooses the month; a press is left to the tile's own button */
		var drag = null, kill = false; function down(e) { if (e.button) return; drag = { x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; }
		function go(e) { if (!drag || e.pointerId !== drag.id || !G) return; if (!drag.on) { if (Math.abs(e.clientX - drag.x) < 7) return; if (Math.abs(e.clientY - drag.y) > Math.abs(e.clientX - drag.x)) { drag = null; return; } drag.on = true; } var r = host.getBoundingClientRect(), x = (e.clientX - r.left) * f.W / (r.width || 1), a = G.X(0), b = G.X(N - 1), m = Math.round(clamp((x - a) / (b - a), 0, 1) * (N - 1)); if (m !== month) { t.month(m, 0); f.say('month', m); } }
		function up() { if (drag && drag.on) { kill = true; setTimeout(function () { kill = false; }, 60); } drag = null; } function click(e) { if (kill) { kill = false; e.preventDefault(); e.stopPropagation(); } }
		var hand = o.hand || host; host.style.touchAction = hand.style.touchAction = 'pan-y'; hand.addEventListener('pointerdown', down); window.addEventListener('pointermove', go); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); hand.addEventListener('click', click, true);
		t.free = function () { hand.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); hand.removeEventListener('click', click, true); ck.free(); f.close(); host.textContent = ''; };
		f.size(); build(); paint(); Promise.resolve().then(function () { f.say('ready'); }); return t;
	}

	/* ================= Paying out: a tear-off calendar that stands at the next day money comes in =================
	   One leaf for each payout still to come: as the months go by a leaf is torn off for each that has been paid, and the block grows thinner. Under it lies the money, which flies to the total.
	   o.items [{ on: '2026-12-10', tone, id }] in order; left out, it is read from the page's own list and from Assets' own dates. */
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	function dayOf(s) { var q = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return q ? { y: +q[1], m: +q[2] - 1, d: +q[3] } : null; }
	function payouts(o) {
		var P = page(), out = [], A = window.K && window.K.all && window.K.all.assets, rows = A && A.summary && A.summary.maturing && A.summary.maturing.rows;
		if (o.items) o.items.forEach(function (q) { var d = dayOf(q.on); if (d) out.push({ day: d, tone: q.tone || 'c5', id: q.id, at: q.atMonth }); });
		/* the page's list is only its first few: the days after them are in Assets' own */
		if (rows && rows.length) rows.forEach(function (r) { var q = /(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?: (\d{4}))?/.exec(r.note || ''); if (q && !out.some(function (x) { return x.id === r.id; })) out.push({ day: { y: +(q[3] || r.under), m: MON.indexOf(q[2]), d: +q[1] }, tone: 'c5', id: r.id }); });
		if (!out.length && P) P.payouts.items.forEach(function (r) { var d = dayOf(r.on); if (d) out.push({ day: d, tone: 'c5', id: r.id }); });
		var now = P && /(\w{3}) (\d{4})/.exec((P.months[1] || {}).label || ''), base = now ? +now[2] * 12 + MON.indexOf(now[1]) : out.length ? out[0].day.y * 12 + out[0].day.m : 0;
		/* the month on the slider by which it has been paid; the first one, if it is before that */
		out.forEach(function (q) { if (q.at == null) q.at = Math.max(1, q.day.y * 12 + q.day.m - base + 1); }); out.sort(function (a, b) { return a.at - b.at || a.day.d - b.day.d; }); return out;
	}
	var CSS = '.tl-cal{position:absolute;transform-origin:50% 0;perspective:700px;font-family:var(--mp-font-round),system-ui,sans-serif;font-variant-numeric:tabular-nums}.tl-cal *{box-sizing:border-box}.tl-edge{position:absolute;left:0;right:0;border-radius:0 0 10px 10px}.tl-leaf{position:absolute;inset:0;overflow:hidden;text-align:center;border-radius:0 0 9px 9px}.tl-mon{display:block;font-weight:800;letter-spacing:.01em}.tl-day{display:block;font-weight:800;letter-spacing:-.045em}.tl-year{display:block;font-weight:700}.tl-rip{position:absolute;inset:0;transform-style:preserve-3d;pointer-events:none}.tl-strip{position:absolute;left:0;right:0;transform-style:preserve-3d;transform-origin:50% 0}.tl-side{position:absolute;inset:0;overflow:hidden;backface-visibility:hidden}.tl-back{transform:rotateX(180deg)}.tl-bar{position:absolute;left:-4%;right:-4%;border-radius:8px}.tl-pin{position:absolute;border-radius:50%}';
	function style(host) { var r = host.getRootNode(), at = r.head || r; if (!r.querySelector || r.querySelector('style[data-tiles]')) return; var s = document.createElement('style'); s.setAttribute('data-tiles', ''); s.textContent = CSS; at.appendChild(s); }
	function Calendar(host, o) {
		var f = Frame(host, o, 'payouts'), t = f.t, c = f.c, n = f.night, all = payouts(o), month = o.month || 0, gone = null, cals = [], svg = null, G = {}, STR = 9; style(host);
		var ck = Clock(f.calm, function () { paint(); }), p = ck.p; p.x = 0; p.y = 0; p.rip = 1; p.up = 1; p.peek = 0; f.ck = ck;
		function first() { var i = 0, l; if (gone != null) { l = days(0); return gone < l.length ? all.indexOf(l[gone]) : all.length; } while (i < all.length && all[i].at <= month) i++; return i; }
		/* one leaf is one day, whatever comes on it */
		function days(from) { var out = [], i; for (i = from; i < all.length; i++) { var d = all[i].day, was = out[out.length - 1]; if (!was || was.day.y !== d.y || was.day.m !== d.m || was.day.d !== d.d) out.push(all[i]); } return out; }
		function face(into, q, w, h, at) {
			while (into.firstChild) into.firstChild.remove(); into.style.backgroundColor = c('cream-wash'); var head = h * 0.27, big = Math.min(h * 0.56, w * 0.62);
			function put(cls, text, css) { var s = document.createElement('span'); s.className = cls; s.textContent = text; s.style.cssText = css; into.appendChild(s); return s; }
			put('tl-mon', q ? MON[q.day.m] : '', 'height:' + r1(head) + 'px;line-height:' + r1(head) + 'px;font-size:' + r1(head * 0.66) + 'px;color:' + DAY.ink + ';background-color:' + c('coral'));
			put('tl-day', q ? String(q.day.d) : '0', 'height:' + r1(h * 0.5) + 'px;line-height:' + r1(h * 0.53) + 'px;font-size:' + r1(big) + 'px;color:' + DAY.ink + ';background-color:' + c('cream-wash') + (q ? '' : ';visibility:hidden')); put('tl-year', q ? String(q.day.y) : '', 'height:' + r1(h * 0.2) + 'px;line-height:' + r1(h * 0.15) + 'px;font-size:' + r1(Math.max(h * 0.125, 0)) + 'px;color:' + blend(DAY.ink, DAY.cream, 0.22) + ';background-color:' + c('cream-wash'));
			if (at != null) Array.prototype.forEach.call(into.children, function (s) { s.style.position = 'relative'; s.style.top = -at + 'px'; });
		}
		function build() {
			if (svg) svg.remove(); cals.forEach(function (k) { k.box.remove(); }); cals = []; svg = f.svg(); var R = f.room(), h = Math.min(R.h * 0.84, R.w * 0.86 / 0.9), w = h * 0.9, more = R.w / (w * 1.12); G = { R: R, h: h, w: w };
			var list = days(first()), count = Math.min(more > 2.55 ? 3 : more > 1.66 ? 2 : 1, Math.max(1, list.length)), sizes = [1, 0.76, 0.6].slice(0, count), wide = sum(sizes.map(function (s) { return w * s; })) + w * 0.13 * (count - 1); if (wide > R.w * 0.97) { var z = R.w * 0.97 / wide; h *= z; w *= z; wide *= z; } var x = R.x + (R.w - wide) / 2, foot = R.y + R.h * 0.93; G.shade = shade(svg, n); G.note = sv('g');
			sizes.forEach(function (s, i) {
				var W = w * s, H = h * s, top = foot - H, box = el('tl-cal', 'left:' + r1(x) + 'px;top:' + r1(top) + 'px;width:' + r1(W) + 'px;height:' + r1(H) + 'px'), k = { box: box, w: W, h: H, x: x, y: top, edges: [], s: s, i: i }, j, most = Math.max(3, Math.round(H * 0.07)); svg.appendChild(sv('ellipse', { cx: x + W * 0.58, cy: foot + H * 0.055, rx: W * 0.66, ry: H * 0.085, fill: G.shade })); k.sh = svg.lastChild;
				box.setAttribute('aria-hidden', 'true'); for (j = Math.min(9, most); j > 0; j--) { var e = el('tl-edge', 'top:' + r1(H * 0.06) + 'px;height:' + r1(H * 0.94) + 'px;background-color:' + blend(c('cream-wash'), c(j % 2 ? 'c5' : 'ink'), j % 2 ? 0.3 : 0.16)); k.edges.push(e); box.appendChild(e); }
				k.back = el('tl-leaf', 'background-color:' + c('cream-wash')); k.back.appendChild(sv('svg', { viewBox: '0 0 90 100', 'aria-hidden': 'true', style: 'position:absolute;inset:0;width:100%;height:100%' }, [sv('path', { d: 'M24 56L40 72L68 38', fill: 'none', stroke: c('c3'), 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })])); box.appendChild(k.back); k.face = el('tl-leaf'); k.rip = el('tl-rip', 'visibility:hidden'); box.appendChild(k.face); box.appendChild(k.rip); k.bar = el('tl-bar', 'top:' + r1(-H * 0.055) + 'px;height:' + r1(H * 0.095) + 'px;background-color:' + c('ink')); box.appendChild(k.bar); [0.22, 0.78].forEach(function (q) { var d = H * 0.05; k.bar.appendChild(el('tl-pin', 'left:calc(' + q * 100 + '% - ' + r1(d / 2) + 'px);top:calc(50% - ' + r1(d / 2) + 'px);width:' + r1(d) + 'px;height:' + r1(d) + 'px;background-color:' + c('gold'))); }); host.appendChild(box);
				k.q = list[i] || null; empty(k); strips(k); cals.push(k); x += W + w * 0.13;
			});
			/* the money: a note under the block, with no amount on it; it looks out over the top edge when the tile is touched */
			var k0 = cals[0], nh = k0.h * 0.33; G.nh = nh; G.slip = sv('g'); note(Pen(G.slip, c), 0, 0, nh * 1.75, nh, 'c3-pale', 'c3-dark', 0); G.note.appendChild(G.slip); svg.appendChild(G.note); G.at = { x: k0.x + k0.w * 0.34, y: k0.y + k0.h * 0.66 };
			places(); thin();
		}
		/* when the last has been paid only the first block's board is left, with its bar */
		function empty(k) { var on = !!k.q; k.face.style.visibility = on ? '' : 'hidden'; if (on) face(k.face, k.q, k.w, k.h); k.back.style.display = on ? 'none' : ''; k.gone = !on && k.i > 0; }
		function strips(k) { while (k.rip.firstChild) k.rip.firstChild.remove(); k.strips = []; var at = k.rip, H = k.h / STR, i; for (i = 0; i < STR; i++) { var s = el('tl-strip', 'top:' + (i ? r1(H) : 0) + 'px;height:' + r1(H + 0.6) + 'px'), a = el('tl-side tl-front'), b = el('tl-side tl-back', 'background-color:' + blend(c('cream'), c('ink'), 0.06 + 0.02 * i)), inner = el('', 'position:absolute;left:0;right:0;top:' + r1(-H * i) + 'px;height:' + r1(k.h) + 'px;overflow:hidden;text-align:center'); a.appendChild(inner); s.appendChild(a); s.appendChild(b); at.appendChild(s); at = s; k.strips.push({ n: s, inner: inner }); } }
		function dress(k, q) { k.strips.forEach(function (s) { face(s.inner, q, k.w, k.h); }); }
		/* the block is as thick as the payouts that are left; hidden, always the same */
		function thin() { var left = days(first()).length, all0 = Math.max(1, days(0).length); cals.forEach(function (k) { var m = k.edges.length, show = f.hidden ? Math.min(m, 4) : Math.round(m * Math.max(0, left - 1 - k.i) / all0 + (left > 1 + k.i ? 0.5 : 0)); k.edges.forEach(function (e, j) { var q = m - j; e.style.display = q <= show ? '' : 'none'; e.style.transform = 'translate(' + r1(q * 0.5) + 'px,' + r1(q * Math.max(1.3, k.h * 0.012)) + 'px)'; }); }); }
		function places() { var k = cals[0]; if (!k) return; f.spot('next', k.x, k.y, k.x + k.w, k.y + k.h); cals.slice(1).forEach(function (q, i) { f.spot('then' + (i + 1), q.x, q.y, q.x + q.w, q.y + q.h); }); f.spot('money', G.at.x - G.nh, G.at.y - G.nh / 2, G.at.x + G.nh, G.at.y + G.nh / 2); }
		function paint() {
			if (!cals.length) return; var u = p.rip, any = u < 1;
			cals.forEach(function (k) {
				var up = clamp(p.up * 1.5 - k.i * 0.25, 0, 1.12); k.box.style.transform = 'rotateX(' + r1(-p.y * 7 + (1 - Math.min(1, up)) * -52) + 'deg) rotateY(' + r1(p.x * 9) + 'deg) translateY(' + r1((1 - up) * -k.h * 0.1) + 'px)'; k.box.style.opacity = k.gone && !(any && k.tear) ? 0 : r1(clamp(up * 2.4, 0, 1) * 10) / 10;
				k.sh.style.display = k.gone ? 'none' : ''; var go = any && k.tear; k.rip.style.visibility = go ? 'visible' : 'hidden'; if (!go) return; var v = clamp(u * 1.18 - k.i * 0.09, 0, 1), off = clamp((v - 0.42) / 0.58, 0, 1);
				k.strips.forEach(function (s, i) { var a = EASE.both(clamp(v * 2.1 - (1 - i / (STR - 1)) * 0.75, 0, 1)) * 19; s.n.style.transform = 'rotateX(' + r1(i ? a : a * 0.55) + 'deg)'; }); var e = off * off; k.rip.style.transform = 'translate3d(' + r1(e * k.w * 0.55) + 'px,' + r1(-e * k.h * 1.05) + 'px,' + r1(off * 60) + 'px) rotateZ(' + r1(off * 16) + 'deg) scale(' + Math.round((1 - off * 0.35) * 100) / 100 + ')'; k.rip.style.opacity = r1(clamp((1 - off) * 2.2, 0, 1) * 10) / 10;
			});
			G.slip.style.visibility = cals[0].q || any ? '' : 'hidden'; var q = clamp(p.peek, 0, 1.2); move(G.slip, G.at.x + p.x * 4 - q * G.nh * 0.9, G.at.y + q * G.nh * 0.1, Math.min(1, p.up) * (0.9 + q * 0.1), -q * 16 - p.x * 4); G.slip.style.opacity = q > 0.02 ? 1 : 0; f.say('frame');
		}
		/* the leaves change: what stood there is torn away from over the new day */
		function turn(ms) {
			var list = days(first()), changed = false; cals.forEach(function (k, i) { var q = list[i] || null; k.tear = false; if (q === k.q) { if (k.i === 0) empty(k); return; } changed = true; if (ms !== null && !f.calm() && k.q) { dress(k, k.q); k.tear = true; } k.q = q; empty(k); }); if (!changed) return Promise.resolve(); thin(); places();
			if (f.calm() || ms === null) { ck.set('rip', 1); ck.wake(); return Promise.resolve(); } ck.set('rip', 0); return ck.to('rip', 1, 560, EASE.line);
		}
		t.date = function () { var q = cals[0] && cals[0].q; return q ? q.day.d + ' ' + MON[q.day.m] + ' ' + q.day.y : ''; }; t.next = function () { return cals[0] && cals[0].q ? cals[0].q.id : null; }; t.left = function () { return all.length - first(); };
		t.fit = function () { if (!f.size()) return t; ck.set('rip', 1); build(); paint(); return t; };
		t.month = function (i, ms) { if (i === month && gone == null) return t; month = i; gone = null; turn(ms); return t; };
		/* how many leaves are torn off, whatever the month: two days of one month go one after the other */
		t.torn = function (i, ms) { if (i === gone) return t; gone = i; turn(ms); return t; };
		t.hide = function (on) { f.hidden = !!on; thin(); paint(); return t; };
		t.tilt = function (x, y) { ck.lean('x', x == null ? 0 : clamp(x, -1, 1), x == null ? 190 : 90); ck.lean('y', y == null ? 0 : clamp(y, -1, 1), y == null ? 190 : 90); ck.lean('peek', x == null ? 0 : 1, 120); return t; };
		/* a press: the leaf lifts, the money looks out, and it falls back; the month that is then chosen tears it off */
		t.press = function () { f.say('press', 'next'); var k = cals[0]; if (!k || !k.q || f.calm()) return Promise.resolve(); dress(k, k.q); k.tear = true; cals.slice(1).forEach(function (q) { q.tear = false; }); var under = days(first()); under = under[1] || null; if (under) face(k.face, under, k.w, k.h); ck.set('rip', 0); ck.to('peek', 1, 200); return ck.to('rip', 0.36, 230, EASE.out).then(function (ok) { if (!ok) return; ck.to('peek', 0, 420); return ck.to('rip', 0, 300, EASE.both).then(function (ok2) { if (!ok2) return; k.tear = false; empty(k); ck.set('rip', 1); ck.wake(); }); }); };
		/* the note itself, on its way to a point of the window; it lies over the page while it flies and is gone when it lands */
		t.give = function (to, ms) {
			if (f.calm() || !to || !host.animate || !G.nh) return Promise.resolve(); var r = host.getBoundingClientRect(), z = r.width / (f.W || 1), h = G.nh * z, w = h * 1.75, x = r.left + G.at.x * z, y = r.top + G.at.y * z, s = sv('svg', { viewBox: '-60 -36 120 72', 'aria-hidden': 'true', style: 'position:fixed;z-index:70;pointer-events:none;left:' + r1(x - w / 2) + 'px;top:' + r1(y - h / 2) + 'px;width:' + r1(w) + 'px;height:' + r1(h) + 'px;overflow:visible' }); note(Pen(s, c), 0, 0, 118, 68, 'c3-pale', 'c3-dark', 0); document.body.appendChild(s);
			var dx = to.x - x, dy = to.y - y, T = ms || 620; ck.set('peek', 0); G.slip.style.opacity = 0; return s.animate([{ transform: 'translate(0,0) rotate(-9deg) scale(1)', easing: 'cubic-bezier(.3,0,.5,1)' }, { transform: 'translate(' + r1(dx * 0.32 - 20) + 'px,' + r1(dy * 0.5 - 34) + 'px) rotate(14deg) scale(1.14)', offset: 0.45, easing: 'cubic-bezier(.4,0,.3,1)' }, { transform: 'translate(' + r1(dx * 0.86) + 'px,' + r1(dy * 0.95) + 'px) rotate(-4deg) scale(.55)', opacity: 1, offset: 0.9 }, { transform: 'translate(' + r1(dx) + 'px,' + r1(dy) + 'px) rotate(0deg) scale(.3)', opacity: 0 }], { duration: T, fill: 'both' }).finished.catch(function () {}).then(function () { s.remove(); G.slip.style.opacity = ''; if (!f.dead) { ck.set('peek', -0.9); ck.to('peek', 0, 320, EASE.back); } });
		};
		t.arrive = function (wait) { if (f.calm()) return Promise.resolve(); ck.set('up', 0); ck.now(); return ck.to('up', 1, 620, EASE.back, wait || 0); };
		t.free = function () { ck.free(); f.close(); host.textContent = ''; };
		f.size(); build(); paint(); Promise.resolve().then(function () { f.say('ready'); }); return t;
	}

	/* ================= Whose and where: everyone stands on what is theirs =================
	   Three people and two countries, each on a stack of bricks. A stack is as high as its share of what is owned, from the floor, all on one scale; its bricks are the kinds, so a stack is read twice: how high, and of what.
	   People are turned wood, each with its own height, hair and coat; no faces. A country is its own landmark. */
	function sizeOf(id, i) { return [1, 0.94, 0.86, 0.97, 0.9, 0.82][i % 6]; }
	var COAT = ['hero', 'coral', 'gold', 'c5', 'c3', 'c2'];
	function person(f, i) {
		var coat = COAT[i % COAT.length], skin = blend('#8A5300', '#FFF1E2', [0.52, 0.6, 0.66][i % 3]), hair = 'ink', long = i % 2 === 1, small = i % 3 === 2;
		if (long) f.path(hair, 'M-15 -78Q-19 -52 -13 -45L13 -45Q19 -52 15 -78Z');
		f.path(coat, 'M-19 0Q-21 -3 -20 -8Q-17 -44 -8 -50Q0 -54 8 -50Q17 -44 20 -8Q21 -3 19 0Q0 4 -19 0Z'); f.path(coat === 'hero' ? 'ink' : coat + '-deep', 'M6 -51Q17 -44 20 -8Q21 -3 19 0Q13 1.4 7 1.9Q13 -26 6 -51Z');
		f.oval(skin, 0, -64, 14.5, 15.5); f.path(blend(skin, DAY.ink, 0.16), 'M5 -78.6Q14.5 -74 14.5 -64Q14 -52 4 -49Q11 -62 5 -78.6Z');
		if (long) f.path(hair, 'M-15.5 -62Q-17 -81 0 -82Q17 -81 15.5 -62Q13 -73 2 -75Q-10 -74 -15.5 -62Z'); else if (small) { f.path('coral', 'M-16 -67Q-16 -83 0 -84Q16 -83 16 -67Q0 -73 -16 -67Z'); f.path('coral-deep', 'M6 -83Q16 -80 16 -67Q11 -69 7 -69.8Z'); f.oval('cream', 0, -84.5, 4.4); } else f.path(hair, 'M-15.4 -64Q-18 -80 -3 -82Q12 -84 15.6 -70Q15.8 -66 15 -63Q12 -72 3 -73Q-8 -72 -15.4 -64Z');
		f.path(coat === 'coral' ? 'gold' : coat === 'gold' ? 'hero' : 'coral', 'M-10.5 -51Q0 -44.5 10.5 -51L9 -45.5Q0 -40 -9 -45.5Z'); if (!long) f.path(coat === 'gold' ? 'hero' : 'coral', 'M2 -45L9 -46L10 -31L4 -30.5Z');
	}
	function landmark(f, id) {
		if (/GB|UK/i.test(id)) { /* a clock tower */
			f.rect('cream-deep', 3, -84, 10, 84, 1); f.rect('cream', -13, -84, 18, 84, 1); [-9, -5, -1].forEach(function (x) { f.rect('gold', x, -50, 1.8, 40, 0.9); }); f.rect('gold', -15, -57, 30, 4, 1.4); f.rect('cream-deep', 5, -82, 11, 26, 1); f.rect('cream-wash', -15, -82, 21, 26, 1); f.oval('ink', -4.5, -69, 8.4); f.oval('cream-wash', -4.5, -69, 6.9); f.path(null, 'M-4.5 -69V-74M-4.5 -69H-1', 'ink', 1.7); f.rect('gold', -17, -86, 34, 4.4, 1.4); f.poly('hero', [[-14, -86], [-8, -98], [4, -98], [5, -86]], 1); f.poly('ink', [[5, -86], [4, -98], [8, -98], [14, -86]], 1); f.rect('cream', -7, -104, 12, 6, 1); f.poly('hero', [[-8, -104], [-0.5, -121], [8, -104]], 1); f.rect('gold', -1.4, -128, 1.9, 9, 0.9); f.rect('cream-deep', -17, -7, 34, 7, 1.4); return; }
		if (/IN/i.test(id)) { /* a great white dome between its four towers */
			f.rect('cream-deep', -34, -8, 68, 8, 1.6); [[-31, 1], [26, 0]].forEach(function (q) { f.rect(q[1] ? 'cream-wash' : 'cream-deep', q[0], -72, 5.4, 66, 1.4); f.rect('gold', q[0] - 1.2, -50, 7.8, 2.6, 1); f.path(q[1] ? 'cream' : 'cream-deep', 'M' + (q[0] - 1.4) + ' -72Q' + (q[0] + 2.7) + ' -84 ' + (q[0] + 6.8) + ' -72Z'); }); f.rect('cream', -21, -42, 42, 36, 1.4); f.rect('cream-deep', 12, -42, 10, 36, 1); f.path('cream-wash', 'M-13 -44Q-24 -58 -13 -70Q-6 -77 0 -86Q6 -77 13 -70Q24 -58 13 -44Z'); f.path('cream-deep', 'M0 -86Q6 -77 13 -70Q24 -58 13 -44L6 -44Q15 -62 0 -86Z'); f.rect('gold', -1.1, -96, 2.2, 12, 1); f.rect('gold', -14, -46, 28, 3.6, 1.4); [[-16, -44, 4.6], [16, -44, 4.6]].forEach(function (q) { f.path('cream', 'M' + (q[0] - 5) + ' -42Q' + q[0] + ' -58 ' + (q[0] + 5) + ' -42Z'); });
			f.path('c5-dark', 'M-7 -6V-24Q-6 -31 0 -35Q6 -31 7 -24V-6Z'); [[-16.5], [13.5]].forEach(function (q) { f.path('c5-pale', 'M' + (q[0] - 2.5) + ' -6V-17Q' + q[0] + ' -22 ' + (q[0] + 2.5) + ' -17V-6Z'); }); return; }
		/* anywhere else: a signpost and a globe's worth of hills would only be a guess, so a plain flagpole */
		f.rect('cream', -2, -100, 4, 100, 2); f.path('coral', 'M2 -98Q16 -104 32 -97V-74Q16 -81 2 -75Z'); f.path('coral-deep', 'M20 -101Q27 -100 32 -97V-74Q26 -77 20 -78Z'); f.oval('gold', 0, -102, 4); f.rect('cream-deep', -14, -6, 28, 6, 2);
	}
	function Everyone(host, o) {
		var f = Frame(host, o, 'whose'), t = f.t, c = f.c, n = f.night, parts = partsOf(o), which = null, svg = null, G = null, tone = new Map(parts.map(function (q) { return [q.id, q.tone]; })), all = (pickOf('all') || { whose: {} }).whose, cols = [].concat((o.members || all.members || []).map(function (m, i) { return { id: m.id, share: m.share, who: true, i: i }; }), (o.countries || all.countries || []).map(function (m, i) { return { id: m.id, share: m.share, who: false, i: i }; }));
		var ck = Clock(f.calm, function () { paint(); }), p = ck.p; f.ck = ck; p.x = 0; p.y = 0; parts.forEach(function (q) { p['b' + q.id] = 1; }); cols.forEach(function (k) { p['u' + k.id] = 1; p['j' + k.id] = 0; p['d' + k.id] = 1; parts.forEach(function (q) { p['h' + k.id + q.id] = 0; }); });
		/* how high each brick is, as a share of the whole. Choosing one lights it and lets the others step back; choosing a kind lights its bricks: no height changes, so each stays what its name says */
		function aim() {
			var out = {}; if (f.hidden) { cols.forEach(function (k) { var u = {}; parts.forEach(function (q) { u[q.id] = 0.44 / Math.max(1, parts.length); }); out[k.id] = { part: u, on: isOn(k) }; }); return out; }
			cols.forEach(function (k) {
				var u = {}, own = pickOf(k.id), base = k.share, from = own ? own.own.kinds : []; parts.forEach(function (q) { u[q.id] = 0; }); from.forEach(function (q) { u[q.id] = (+q.share || 0) * base; }); if (!from.length && parts.length) parts.forEach(function (q) { u[q.id] = q.share * base; });
				out[k.id] = { part: u, on: isOn(k) };
			}); return out;
		}
		function isOn(k) { if (typeof which !== 'string' || which.indexOf('kind:') === 0) return 1; var me = cols.filter(function (q) { return q.id === which; })[0]; return !me || me.id === k.id || me.who !== k.who ? 1 : 0; }
		function settle(ms) { var a = aim(), kind = typeof which === 'string' && which.indexOf('kind:') === 0 ? which : null; parts.forEach(function (q) { var v = !kind || q.id === kind ? 1 : 0; if (ms) ck.to('b' + q.id, v, ms * 0.6); else ck.set('b' + q.id, v); }); cols.forEach(function (k, i) { var v = a[k.id]; if (ms) ck.to('d' + k.id, v.on, ms * 0.6); else ck.set('d' + k.id, v.on); parts.forEach(function (q) { if (ms) ck.to('h' + k.id + q.id, v.part[q.id], ms, EASE.both, i * 30); else ck.set('h' + k.id + q.id, v.part[q.id]); }); }); }
		function build() {
			if (svg) svg.remove(); svg = f.svg(); var R = f.room(), N = Math.max(1, cols.length), w0 = R.w / (N + 0.5), most = f.hidden ? 0.6 : Math.max.apply(null, cols.map(function (k) { return k.share; }).concat([0.45])) /* hidden, not even the scale follows the amounts */, floor = Math.min(R.foot - 2, f.H - 54), tall = floor - R.y, fig = Math.min(tall * 0.5, w0 * 1.62), H = tall - fig - 4, sh = shade(svg, n), x = R.x + w0 * 0.5; G = { R: R, B: floor, k: H / most, fig: fig, w: w0 * 0.72, cols: [], side: Math.min(9, w0 * 0.13) };
			cols.forEach(function (k, i) {
				if (i && k.who !== cols[i - 1].who) x += w0 * 0.5; var g = sv('g'), b = { k: k, x: x, g: g, bricks: [] }; x += w0; b.sh = sv('ellipse', { fill: sh, rx: G.w * 0.86, ry: 8, cy: G.B + 1, cx: b.x + G.w * 0.16 }); svg.appendChild(b.sh); svg.appendChild(g);
				parts.slice().reverse().forEach(function (q, j, l) { /* the largest kind at the bottom */ }); parts.forEach(function (q) { var e = { id: q.id, side: sv('path', { fill: c(q.tone + '-dark') }), face: sv('path', { fill: c(q.tone) }), lip: sv('path', { fill: c(q.tone + '-lit') }) }; g.appendChild(e.side); g.appendChild(e.face); g.appendChild(e.lip); b.bricks.push(e); });
				b.cap = sv('path', { fill: c('cream') }); g.appendChild(b.cap); b.man = sv('g'); b.skin = sv('g'); b.man.appendChild(b.skin); if (k.who) { person(Pen(b.skin, c), k.i); b.size = fig / 88 * sizeOf(k.id, k.i); } else { landmark(Pen(b.skin, c), k.id); b.size = Math.min(fig / 118, G.w * 1.24 / 68) * (/IN/.test(k.id) ? 1.0 : 1); } g.appendChild(b.man); G.cols.push(b);
			});
			/* the floor they all stand on */
			svg.insertBefore(sv('rect', { x: -10, y: G.B, width: f.W + 20, height: f.H - G.B + 10, fill: blend(GROUND.get('whose')[n ? 1 : 0], DAY.ink, n ? 0.3 : 0.16) }), svg.children[1] || null);
		}
		function paint() {
			if (!G) return; var B = G.B, w = G.w, sd = G.side * (1 + p.x * 0.5), lift = sd * 0.5; cols.length && G.cols.forEach(function (b) {
				var k = b.k, u = p['u' + k.id], y = B, l = b.x - w / 2, r = b.x + w / 2, j = clamp(p['j' + k.id], 0, 1), hop = Math.sin(j * Math.PI);
				b.bricks.forEach(function (e) { var h = p['h' + k.id + e.id] * G.k * Math.min(1, u), y1 = y - h; if (h < 0.4) { e.face.setAttribute('d', ''); e.side.setAttribute('d', ''); e.lip.setAttribute('d', ''); } else { var q = Math.min(4, h / 2); e.face.setAttribute('d', 'M' + r1(l + 1) + ' ' + r1(y) + 'L' + r1(l) + ' ' + r1(y - q) + 'V' + r1(y1 + q) + 'L' + r1(l + 1) + ' ' + r1(y1) + 'H' + r1(r) + 'V' + r1(y) + 'Z'); e.side.setAttribute('d', 'M' + r1(r - 0.6) + ' ' + r1(y) + 'V' + r1(y1) + 'L' + r1(r + sd) + ' ' + r1(y1 - lift) + 'V' + r1(y - lift) + 'Z'); e.lip.setAttribute('d', h > 5 ? 'M' + r1(l + 1) + ' ' + r1(y1) + 'H' + r1(r) + 'V' + r1(y1 + 1.8) + 'H' + r1(l + 0.4) + 'Z' : ''); } var dim = r1(mix(0.28, 1, p['b' + e.id]) * 100) / 100; e.face.setAttribute('opacity', dim); e.side.setAttribute('opacity', dim); e.lip.setAttribute('opacity', dim); y = y1; });
				/* the top of the stack, and who stands on it */
				b.cap.setAttribute('d', 'M' + r1(l + 1) + ' ' + r1(y) + 'L' + r1(l + sd) + ' ' + r1(y - lift) + 'H' + r1(r + sd) + 'L' + r1(r) + ' ' + r1(y) + 'Z'); var s = b.size * clamp(u, 0, 1.12), sq = 1 + hop * 0.05; move(b.man, b.x + sd * 0.5, y - lift * 0.5 - hop * G.fig * 0.24, [s, s * sq], p.x * 3 + Math.sin(j * Math.PI * 2) * 5); b.g.setAttribute('opacity', r1(mix(0.36, 1, p['d' + k.id]) * 100) / 100); b.sh.setAttribute('opacity', r1(Math.min(1, u) * mix(0.4, 1, p['d' + k.id]) * 10) / 10);
				f.spot(k.id, l, y - G.fig, r + sd, B + 38, { foot: B, x: b.x, y: y - G.fig * 0.5, top: y });
			}); f.say('frame');
		}
		t.fit = function () { if (!f.size()) return t; build(); paint(); return t; };
		t.part = function (w, ms) { which = typeof w === 'string' ? (w === 'all' ? null : w) : null; settle(ms == null ? 480 : ms); if (which && p['j' + which] != null && !f.calm()) { ck.set('j' + which, 0); ck.to('j' + which, 1, 460, EASE.line).then(function () { ck.set('j' + which, 0); }); } ck.wake(); return t; };
		t.hide = function (on) { f.hidden = !!on; settle(0); build(); paint(); return t; };
		t.tilt = function (x, y) { ck.lean('x', x == null ? 0 : clamp(x, -1, 1), x == null ? 190 : 90); return t; };
		t.press = function (id) { var k = 'j' + id; f.say('press', id); if (p[k] == null) return Promise.resolve(); ck.set(k, 0); return ck.to(k, 1, 480, EASE.line).then(function () { ck.set(k, 0); ck.wake(); }); };
		t.arrive = function (wait) { if (f.calm()) return Promise.resolve(); cols.forEach(function (k) { ck.set('u' + k.id, 0); }); ck.now(); return Promise.all(cols.map(function (k, i) { return ck.to('u' + k.id, 1, 560, EASE.back, (wait || 0) + Math.min(7, i) * 55); })); };
		t.free = function () { ck.free(); f.close(); host.textContent = ''; };
		settle(0); f.size(); build(); paint(); Promise.resolve().then(function () { f.say('ready'); }); return t;
	}

	/* ================= Ready to spend: the wallet, and how far each note stands out of it =================
	   From the lip of the wallet up, on one scale: what is in investments, what is in cash, and, drawn with a broken edge because it is not here yet, what is still to come. */
	function readyOf(o) {
		if (o.ready) return o.ready; var P = page(), l = [], all = pickOf('all'); if (!P || !all) return l;
		all.own.kinds.forEach(function (k) { if (kindId(k.id) === 'investments' || kindId(k.id) === 'cash') l.push({ id: k.id, tone: k.tone, v: num(k.fig) }); }); l.sort(function (a, b) { return kindId(a.id) < kindId(b.id) ? 1 : -1; }); /* always investments, then cash: the order says nothing either */
		var S = P.total && P.total.stats, q = S && S.filter(function (x) { return x.id === 'to_come'; })[0], come = o.toCome != null ? num(o.toCome) : q ? num(q.fig) : 0; if (come) l.push({ id: 'to_come', tone: 'c5', v: come, later: true }); return l;
	}
	function Wallet(host, o) {
		var f = Frame(host, o, 'ready'), t = f.t, c = f.c, n = f.night, list = readyOf(o), svg = null, G = null, only = null; var ck = Clock(f.calm, function () { paint(); }), p = ck.p; f.ck = ck; p.x = 0; p.y = 0; p.up = 1; p.clasp = 0; list.forEach(function (q) { p['v' + q.id] = 0; p['j' + q.id] = 0; p['u' + q.id] = 1; });
		function aim() { var most = Math.max.apply(null, list.map(function (q) { return q.v; }).concat([1])); return list.map(function (q) { return f.hidden ? 0.5 : only && only.indexOf('kind:') === 0 && q.id !== only ? 0 : q.v / most; }); }
		function settle(ms) { aim().forEach(function (v, i) { if (ms) ck.to('v' + list[i].id, v, ms, EASE.both); else ck.set('v' + list[i].id, v); }); }
		/* where the words leave only a strip between them, the wallet stands beside the lower ones */
		function space() { var R = f.room(), l = Math.max(112, f.W * 0.4), y = f.pad.top - 2, b = { x: l, y: y, w: f.W - l - 12, h: f.H - y - 12 }; b.cx = b.x + b.w / 2; b.foot = b.y + b.h; return f.pad.bottom > 40 && R.h < 56 && Math.min(b.w * 0.94, b.h * 1.18) > Math.min(R.w * 0.94, R.h * 1.18) ? b : R; }
		function build() {
			if (svg) svg.remove(); svg = f.svg(); var R = space(), w = Math.min(R.w * 0.94, R.h * 1.18), h = Math.min(w * 0.5, R.h * 0.5), x = R.cx - w / 2, foot = R.foot - R.h * 0.05, lip = foot - h * 0.86, high = clamp((lip - R.y - 7) * 0.97, 12, w * 0.74), N = Math.max(1, list.length), nw = w * 0.84 / (N * 0.8 + 0.2), id = 'tlw' + (++ids); G = { R: R, lip: lip, high: high, x: x, w: w, h: h, foot: foot, notes: [], nw: nw };
			svg.appendChild(sv('ellipse', { cx: R.cx + w * 0.05, cy: foot + 2, rx: w * 0.6, ry: h * 0.11, fill: shade(svg, n) })); var back = sv('g'), clip = sv('clipPath', { id: id }, [sv('rect', { x: -500, y: -2000, width: f.W + 1000, height: 2000 + lip + h * 0.2 })]); svg.appendChild(sv('defs', {}, [clip]));
			/* the back leather, the notes, the front leather */
			var pen = Pen(back, c), r = h * 0.17; pen.rect(n ? 'cream-deep' : 'cream-deep', x + w * 0.03, lip - h * 0.1, w * 0.94, h * 0.9, r); pen.rect('ink', x + w * 0.07, lip - h * 0.03, w * 0.86, h * 0.3, r * 0.5); svg.appendChild(back); var hold = sv('g', { 'clip-path': 'url(#' + id + ')' }); svg.appendChild(hold);
			/* the tallest stands behind, the shortest in front */
			list.map(function (q, i) { return { q: q, i: i }; }).sort(function (a, b) { return f.hidden ? a.i - b.i : b.q.v - a.q.v; }).forEach(function (e) {
				var q = e.q, i = e.i, g = sv('g'), H = high + h * 0.5, k = Pen(g, c), hw = nw / 2, m = nw * 0.09;
				if (q.later) { k.path(blend(c('cream'), c(q.tone), 0.1), box(-hw, 0, nw, H, 5)); var d = k.path(null, box(-hw + 1.6, 1.6, nw - 3.2, H, 4), q.tone, 2.6); d.setAttribute('stroke-dasharray', '7 5.4'); d.setAttribute('stroke-linecap', 'butt'); } else { m = Math.max(3, Math.min(nw * 0.085, high * 0.1)); k.path(q.tone + (q.tone === 'c3' ? '-dark' : ''), box(-hw, 0, nw, H, 5)); /* green is the ground here, so its edge is darker */ k.path(q.tone + '-wash', box(-hw + m, m, nw - m * 2, H, 3)); k.path(null, box(-hw + m * 1.9, m * 1.9, nw - m * 3.8, H, 2), q.tone + '-lit', 1.2); k.path(q.tone + '-deep', 'M' + r1(hw - m * 0.5) + ' 2.4Q' + r1(hw) + ' 3 ' + r1(hw) + ' 6V' + r1(H) + 'H' + r1(hw - m * 0.5) + 'Z'); }
				/* the crest, where there is room for it above the lip */
				var full = f.hidden ? 0.5 : q.v / Math.max(1, Math.max.apply(null, list.map(function (z) { return z.v; }))), rr = Math.min(nw * 0.24, high * 0.3); if (full * high > rr * 2 + m * 2.6) { var cy = m * 1.9 + rr * 1.3, cx = 0; k.oval(q.later ? blend(c('cream'), c(q.tone), 0.3) : q.tone, cx, cy, rr); pound(k, cx, cy, rr * 1.25, q.later ? q.tone + '-deep' : 'cream-wash'); }
				hold.appendChild(g); G.notes.push({ q: q, i: i, g: g, cx: x + w * 0.08 + nw / 2 + i * nw * 0.8, full: full });
			});
			function box(a, b, ww, hh, q) { return 'M' + r1(a) + ' ' + r1(b + hh) + 'V' + r1(b + q) + 'Q' + r1(a) + ' ' + r1(b) + ' ' + r1(a + q) + ' ' + r1(b) + 'H' + r1(a + ww - q) + 'Q' + r1(a + ww) + ' ' + r1(b) + ' ' + r1(a + ww) + ' ' + r1(b + q) + 'V' + r1(b + hh) + 'Z'; }
			var front = sv('g'), q = Pen(front, c); q.path('cream', 'M' + r1(x + r) + ' ' + r1(foot) + 'Q' + r1(x) + ' ' + r1(foot) + ' ' + r1(x) + ' ' + r1(foot - r) + 'V' + r1(lip + r * 0.6) + 'Q' + r1(x) + ' ' + r1(lip) + ' ' + r1(x + r * 0.7) + ' ' + r1(lip) + 'H' + r1(x + w - r * 0.7) + 'Q' + r1(x + w) + ' ' + r1(lip) + ' ' + r1(x + w) + ' ' + r1(lip + r * 0.6) + 'V' + r1(foot - r) + 'Q' + r1(x + w) + ' ' + r1(foot) + ' ' + r1(x + w - r) + ' ' + r1(foot) + 'Z');
			q.path('cream-deep', 'M' + r1(x + 1) + ' ' + r1(foot - r * 1.15) + 'Q' + r1(x + 2) + ' ' + r1(foot) + ' ' + r1(x + r) + ' ' + r1(foot) + 'H' + r1(x + w - r) + 'Q' + r1(x + w) + ' ' + r1(foot) + ' ' + r1(x + w) + ' ' + r1(foot - r * 1.3) + 'Q' + r1(x + w - r * 0.5) + ' ' + r1(foot - h * 0.07) + ' ' + r1(x + w - r * 1.3) + ' ' + r1(foot - h * 0.07) + 'H' + r1(x + r) + 'Q' + r1(x + r * 0.35) + ' ' + r1(foot - h * 0.07) + ' ' + r1(x + 1) + ' ' + r1(foot - r * 1.15) + 'Z');
			var st = q.path(null, 'M' + r1(x + r * 0.5) + ' ' + r1(lip + h * 0.075) + 'H' + r1(x + w - r * 0.5), 'gold-deep', 1.5); st.setAttribute('stroke-dasharray', '5 4'); st = q.path(null, 'M' + r1(x + r * 0.9) + ' ' + r1(foot - h * 0.12) + 'H' + r1(x + w - r), 'gold-deep', 1.5); st.setAttribute('stroke-dasharray', '5 4');
			/* the tongue and its popper */
			var tongue = sv('g'), y0 = lip + h * 0.28, a = h * 0.3; q = Pen(tongue, c); q.path('coral-deep', 'M' + r1(x + w + 2) + ' ' + r1(y0 + 3) + 'H' + r1(x + w * 0.83) + 'Q' + r1(x + w * 0.74) + ' ' + r1(y0 + 3) + ' ' + r1(x + w * 0.74) + ' ' + r1(y0 + a / 2 + 3) + 'Q' + r1(x + w * 0.74) + ' ' + r1(y0 + a + 3) + ' ' + r1(x + w * 0.83) + ' ' + r1(y0 + a + 3) + 'H' + r1(x + w + 2) + 'Z'); q.path('coral', 'M' + r1(x + w + 2) + ' ' + r1(y0) + 'H' + r1(x + w * 0.83) + 'Q' + r1(x + w * 0.74) + ' ' + r1(y0) + ' ' + r1(x + w * 0.74) + ' ' + r1(y0 + a / 2) + 'Q' + r1(x + w * 0.74) + ' ' + r1(y0 + a) + ' ' + r1(x + w * 0.83) + ' ' + r1(y0 + a) + 'H' + r1(x + w + 2) + 'Z'); q.oval('gold-deep', x + w * 0.83, y0 + a / 2 + 1, a * 0.24); q.oval('gold', x + w * 0.83, y0 + a / 2, a * 0.22); front.appendChild(tongue); svg.appendChild(front); G.tongue = tongue; G.front = front; G.pivot = [x + w, y0 + a / 2]; G.back = back;
		}
		function paint() {
			if (!G) return; var u = Math.min(1.1, p.up), by = (1 - Math.min(1, u)) * G.h * 0.5; [G.front, G.back].forEach(function (g) { g.setAttribute('transform', 'translate(0 ' + r1(by) + ')'); }); G.tongue.setAttribute('transform', 'rotate(' + r1(-26 * clamp(p.clasp, 0, 1)) + ' ' + r1(G.pivot[0]) + ' ' + r1(G.pivot[1]) + ')'); var mid = (list.length - 1) / 2;
			G.notes.forEach(function (e) { var q = e.q, h = p['v' + q.id] * G.high * clamp(p['u' + q.id], 0, 1.1), hop = Math.sin(clamp(p['j' + q.id], 0, 1) * Math.PI) * G.high * 0.1, a = (e.i - mid) * p.x * 3.4, y = G.lip - h - hop + by; e.g.setAttribute('transform', 'rotate(' + r1(a) + ' ' + r1(e.cx) + ' ' + r1(G.lip + G.h) + ') translate(' + r1(e.cx) + ' ' + r1(y) + ')'); e.g.style.display = h < 0.3 ? 'none' : ''; f.spot(q.id, e.cx - G.nw / 2, y, e.cx + G.nw / 2, G.lip, { x: e.cx, y: y }); }); f.spot('ready', G.x, G.lip, G.x + G.w, G.foot); f.say('frame');
		}
		t.fit = function () { if (!f.size()) return t; build(); paint(); return t; };
		t.part = function (w, ms) { only = typeof w === 'string' && w !== 'all' ? w : null; settle(ms == null ? 420 : ms); ck.wake(); return t; };
		t.hide = function (on) { f.hidden = !!on; settle(0); build(); paint(); return t; };
		t.tilt = function (x, y) { ck.lean('x', x == null ? 0 : clamp(x, -1, 1), x == null ? 190 : 90); return t; };
		t.press = function (id) { f.say('press', id || 'ready'); ck.to('clasp', 1, 200).then(function (ok) { if (ok) ck.to('clasp', 0, 380, EASE.back, 200); }); return Promise.all(list.filter(function (q) { return !id || id === 'ready' || q.id === id; }).map(function (q, i) { ck.set('j' + q.id, 0); return ck.to('j' + q.id, 1, 460, EASE.line, i * 45).then(function () { ck.set('j' + q.id, 0); ck.wake(); }); })); };
		t.arrive = function (wait) { if (f.calm()) return Promise.resolve(); wait = wait || 0; ck.set('up', 0); list.forEach(function (q) { ck.set('u' + q.id, 0); }); ck.now(); ck.to('up', 1, 420, EASE.out, wait); return Promise.all(list.map(function (q, i) { return ck.to('u' + q.id, 1, 560, EASE.back, wait + 160 + i * 70); })); };
		t.free = function () { ck.free(); f.close(); host.textContent = ''; };
		settle(0); f.size(); build(); paint(); Promise.resolve().then(function () { f.say('ready'); }); return t;
	}

	/* ================= a finger or a mouse over the tile ================= */
	/* tilts the picture while it is there; on the largest a sideways drag turns it. Scrolling stays the page's, and a drag is not a press. Returns what takes it off again */
	function follow(tile, t) {
		var box = null, drag = null, kill = false, spins = t.name === 'largest', off = []; function on(n, k, go, cap) { n.addEventListener(k, go, cap); off.push(function () { n.removeEventListener(k, go, cap); }); } tile.style.touchAction = 'pan-y';
		function at(e) { box = tile.getBoundingClientRect(); t.tilt(clamp((e.clientX - box.left) / (box.width || 1) * 2 - 1, -1, 1), clamp((e.clientY - box.top) / (box.height || 1) * 2 - 1, -1, 1)); }
		on(tile, 'pointerenter', function (e) { if (e.pointerType !== 'touch') at(e); }); on(tile, 'pointerleave', function () { if (!drag || !drag.on) t.tilt(); });
		on(tile, 'pointerdown', function (e) { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, on: false }; if (e.pointerType === 'touch') at(e); });
		on(window, 'pointermove', function (e) { if (drag && e.pointerId === drag.id && spins) { if (!drag.on && Math.abs(e.clientX - drag.x) > 7 && Math.abs(e.clientX - drag.x) > Math.abs(e.clientY - drag.y)) { drag.on = true; drag.last = e.clientX; t.tilt(); } if (drag.on) { t.turn(e.clientX - drag.last, true); drag.last = e.clientX; return; } } if (tile.contains(e.target) || (drag && e.pointerId === drag.id)) at(e); });
		function up(e) { if (!drag || e.pointerId !== drag.id) return; if (drag.on) { t.turn(0, false); kill = true; setTimeout(function () { kill = false; }, 60); } drag = null; if (e.pointerType === 'touch') t.tilt(); } on(window, 'pointerup', up); on(window, 'pointercancel', up);
		on(tile, 'click', function (e) { if (kill) { kill = false; e.preventDefault(); e.stopPropagation(); } }, true); return function () { off.forEach(function (go) { go(); }); };
	}

	/* the picture that stands before a name in a list: a kind's own, or a record's or a loan's */
	function mark(rec, size, night) { var q = lookOf(rec); return window.Flat.draw(q.type, { variant: q.variant, country: q.country, size: size, small: true, night: !!night }); }

	window.Tiles = { mark: mark, assets: Shelf, debts: Range, payouts: Calendar, whose: Everyone, largest: Largest, ready: Wallet, follow: follow, ground: function (name, night) { var g = GROUND.get(name); return g ? g[night ? 1 : 0] : ''; }, deep: Deep };
})();
