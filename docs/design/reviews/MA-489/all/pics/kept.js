/* MA-489: the two graphs Arun had already picked, each set as its page's picture: "How it grew" (a pension, 1a) and the balance
   against the money in (an investment account, 1a). The line, its ranges and the reading are the app's own (GrewCurve.svelte,
   BalanceCurve.svelte). What was a second picture under it, "How it got here", now stands at the graph's end on the same scale:
   what went in, what came out, what it gained, what is there now. Everything is read from D.app, the document the app draws from. */
(function () {
	'use strict';
	var P = window.P, D = P.D, el = P.el, sv = P.sv, icon = P.icon, plain = P.plain, light = P.light, A = D.app, DAY = 864e5;
	var KIND = D.pic, kept = null, reopen = 0, rec = document.getElementById('rec');
	if (!A || (KIND !== 'pension' && KIND !== 'account')) return;
	function section(k) { return A.sections.filter(function (s) { return s.kind === k; })[0]; }
	function amount(f) { return Number(f.amount); }
	function pounds(n, ccy) { ccy = ccy || A.value.currency; return (ccy === 'INR' ? '₹' : '£') + Math.round(Math.abs(n)).toLocaleString(ccy === 'INR' ? 'en-IN' : 'en-GB'); }
	function money(f) { return (f.pre || '') + pounds(amount(f), f.currency) + (f.post || ''); }
	function bits(list) { return (list || []).map(function (b) { return b.fig ? money(b.fig) : b.text || ''; }).join(''); }
	function day(iso) { return Date.parse(iso) / DAY; }
	function sign(n) { return n < 0 ? '▼ ' : '▲ '; }
	function bare(label) { return label.replace(/^[A-Z][a-z]{2} /, ''); }
	function month(label) { return label.split(' ').slice(2).join(' '); }
	function brief(label) { var p = label.split(' '); return p.length === 4 ? p[1] + ' ' + p[2] : label; }

	/* ---- what the frame reads, taken from the document ---- */
	var details = section('details'), trail = A.trail || {}, wi = trail.whatIf, returns = section('returns'), ledger = section('ledger'), inside = section('inside');
	var later = details.rows.filter(function (r) { return r.fig; })[0], blank = function (r) { return !r.fig && (!r.value || r.value === 'Not applicable'); };
	D.details_on_record = details.rows.filter(function (r) { return !r.fig && !blank(r); }).map(function (r) { return [r.label, r.value, (r.edit ? 'edit' : '') + (r.private ? ', copy' : '')]; });
	D.details_not_on_record = details.rows.filter(blank).map(function (r) { return r.label; });
	D.value_editable = !!A.valueEdit; D.as_of = A.valueNote.replace(/^on /, ''); D.alt = A.alt ? money(A.alt) : '';
	if (details.foot) D.notes = [['The number', 'Shown in full', details.foot.replace(/^The .+? number shows in full to/, 'To')]];
	if (wi) D.what_if = { label: wi.label, at: wi.at, real: wi.real, stops: wi.stops.map(function (s) { return { say: s.say.fig ? money(s.say.fig) : s.say.text, s: s, outs: s.outs.map(function (o) { return [o.label, o.fig ? money(o.fig) : o.text, o.up === undefined ? '' : o.up ? 'up' : 'down']; }) }; }) };
	var rate = returns && returns.cells.filter(function (c) { return c.id === 'xirr'; })[0], working = rate && rate.chip ? rate.chip.working : A.xirr && A.xirr.working;
	if (rate && /\d/.test(rate.text)) D.xirr = [rate.text, bits(rate.note)];
	/* the chip in the head opens the whole working, not two lines of it */
	rec.addEventListener('click', function (e) { if (working && e.target.closest('.a-xirr')) { e.stopPropagation(); e.preventDefault(); how(); } }, true);

	/* a few payments come with no history of their own: each row is one payment */
	if (ledger && !ledger.payments.history) { var by = [], pay = ledger.payments; pay.runs.forEach(function (r) { var d = bits(r.note), y = d.slice(-4); if (!by.length || by[by.length - 1].label !== y) by.push({ label: y, said: [], rows: [] }); by[by.length - 1].rows.push({ day: d.slice(0, -5), what: bits(r.title), fig: r.fig, way: r.way, edits: r.edits }); }); pay.history = { years: by, sub: [{ text: pay.runs.length + ' payments' }], foot: [{ text: 'No file is linked to these yet' }] }; }

	/* ---- the graph: drawn once in its longest range; a range, or a What if, is a move over it ---- */
	function smooth(ps) { /* grew.ts: a line that never passes above or below two neighbours */
		var n = ps.length, run = function (i) { return ps[i + 1][0] - ps[i][0]; }, rise = function (i) { return (ps[i + 1][1] - ps[i][1]) / run(i); };
		if (n < 2) return function () { return ps[0][1]; };
		var slope = ps.map(function (_, i) { if (!i) return rise(0); if (i === n - 1) return rise(n - 2); var a = rise(i - 1), b = rise(i); if (a * b <= 0) return 0; var w = 2 * run(i) + run(i - 1), z = run(i) + 2 * run(i - 1); return (w + z) / (w / a + z / b); });
		return function (x) { var j = 0; while (j < n - 2 && x > ps[j + 1][0]) j++; var h = run(j), t = (x - ps[j][0]) / h, q = t * t, c = q * t; return ps[j][1] * (2 * c - 3 * q + 1) + h * slope[j] * (c - 2 * q + t) + ps[j + 1][1] * (3 * q - 2 * c) + h * slope[j + 1] * (c - q); };
	}
	function graph(o) {
		var H = o.home, hx = function (d) { return 100 * (d - H.from) / (H.to - H.from); }, hy = function (v) { return 100 * (1 - (v - H.lo) / (H.hi - H.lo)); }, g = sv('g'), svg = sv('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
		var grid = el('div', 'gk-grid'), dates = el('div', 'gk-x', null, { 'aria-hidden': 'true' }), scale = el('div', 'gk-y', null, { 'aria-hidden': 'true' }), art = el('div', 'gk-art', svg), over = el('div', 'gk-over'), stuck = [];
		svg.appendChild(g);
		var box = el('div', 'gk-box', [grid, art, over], { role: 'slider', tabindex: '0', 'aria-label': o.reads, 'aria-valuemin': 1 }), G = { box: box, over: over, art: art, dates: dates, scale: scale, g: g, view: null };
		G.path = function (pts, cls, shut) { var p = sv('path', { 'class': cls, d: G.d(pts, shut) }); g.appendChild(p); return p; };
		G.d = function (pts, shut) { return !pts.length ? '' : pts.map(function (p, i) { return (i ? 'L' : 'M') + hx(p[0]).toFixed(3) + ' ' + hy(p[1]).toFixed(3); }).join('') + (shut ? 'Z' : ''); };
		/* something at a day and an amount: a layer as large as the plot, moved by its own size, so it needs no measuring */
		G.pin = function (d, v, node, into) { var n = el('div', 'gk-pin', node); (into || over).appendChild(n); var it = { d: d, v: v, n: n, flat: !!into }; stuck.push(it); if (G.view) put(it); return it; };
		G.at = function (d, v, w) { w = w || G.view; return [100 * (d - w.from) / (w.to - w.from), 100 * (1 - (v - w.lo) / (w.hi - w.lo))]; };
		G.put = put;
		function put(it) { var p = G.at(it.d, it.v); it.n.style.transform = 'translate(' + p[0].toFixed(3) + '%,' + (it.flat ? 0 : p[1].toFixed(3)) + '%)'; it.n.classList.toggle('gone', !it.always && (p[0] < -0.5 || p[0] > 100.5)); }
		G.set = function (w, still) {
			var fresh = !G.view || G.view.name !== w.name; G.view = w; box.classList.toggle('still', !!still); if (still) void box.offsetWidth;
			var sx = (H.to - H.from) / (w.to - w.from), sy = (H.hi - H.lo) / (w.hi - w.lo);
			g.style.transform = 'matrix(' + [sx, 0, 0, sy, 100 * (H.from - w.from) / (w.to - w.from), 100 - 100 * (H.lo - w.lo) / (w.hi - w.lo) - 100 * sy].join(',') + ')'; stuck.forEach(put);
			if (still) { void box.offsetWidth; }
			if (!fresh) return;
			P.empty(grid); P.empty(scale); P.empty(dates);
			w.ys.forEach(function (y) { var t = 'top:' + G.at(w.from, y[0])[1] + '%'; grid.appendChild(el('i', y[0] === 0 ? 'zero' : '', null, { css: t })); scale.appendChild(el('span', '', P.hidden ? y[1].replace(/k$/, '') : y[1], { css: t })); });
			w.xs.forEach(function (x) { dates.appendChild(el('span', '', x[1], { css: 'left:' + 100 * x[0] + '%' })); });
			/* no two dates touch; one at an edge keeps inside it */
			var W = dates.clientWidth, taken = -99, ds = K.$$('span', dates), box2 = ds.map(function (n, i) { var u = n.offsetWidth, x = W * w.xs[i][0], l = Math.max(0, Math.min(W - u, x - u / 2)); return [l, l + u]; }), end = box2[ds.length - 1];
			ds.forEach(function (n, i) { var last = i === ds.length - 1, ok = box2[i][0] >= taken + 8 && (last || !w.keepLast || box2[i][1] + 8 <= end[0]); n.style.left = box2[i][0] + 'px'; n.hidden = !ok; if (ok) taken = box2[i][1]; });
			if (!still) { K.play(scale, [{ opacity: 0 }, { opacity: 1 }], 240); K.play(dates, [{ opacity: 0 }, { opacity: 1 }], 240); }
		};
		/* reading: a mouse over it, a finger along it, or the arrow keys */
		var held = false;
		function near(e) { var r = box.getBoundingClientRect(), x = 100 * (e.clientX - r.left) / r.width, best = 0, gap = 1e9; o.points().forEach(function (p, i) { var a = Math.abs(G.at(p.d, 0)[0] - x); if (a < gap) { gap = a; best = i; } }); return best; }
		function read(i) { var ps = o.points(); i = Math.max(0, Math.min(ps.length - 1, i)); light(ps[i].key, 'scrub'); box.setAttribute('aria-valuemax', ps.length); box.setAttribute('aria-valuenow', i + 1); box.setAttribute('aria-valuetext', plain(ps[i].say)); }
		G.fresh = function () { var ps = o.points(); box.setAttribute('aria-valuemax', ps.length); box.setAttribute('aria-valuenow', ps.length); box.setAttribute('aria-valuetext', plain(ps[ps.length - 1].say)); };
		box.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; held = true; var i = near(e); if (o.points()[i].key === P.lit) return light(null); read(i); });
		box.addEventListener('pointermove', function (e) { if (held || e.pointerType === 'mouse') read(near(e)); });
		['pointerup', 'pointercancel'].forEach(function (t) { box.addEventListener(t, function () { held = false; }); });
		box.addEventListener('pointerleave', function (e) { held = false; if (e.pointerType === 'mouse' && /^p\d/.test(P.lit || '')) light(null); });
		box.addEventListener('keydown', function (e) {
			var ps = o.points(), at = ps.map(function (p) { return p.key; }).indexOf(P.lit), by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (at < 0) at = ps.length - 1;
			if (by) { e.preventDefault(); read(at + by); } else if (e.key === 'Home') { e.preventDefault(); read(0); } else if (e.key === 'End') { e.preventDefault(); read(ps.length - 1); }
		});
		return G;
	}

	/* ---- the columns at its end, on the graph's own scale; on a phone the same figures are a sum under it ---- */
	function columns(G, keys) {
		var node = el('div', 'gk-cols', null, { css: '--n:' + keys.length }), sum = el('div', 'gk-sum'), C = keys.map(function (k, i) {
			var bar = el('i', 'gc a-part', null, { 'aria-hidden': 'true' }), top = el('b', 'gc-f', '', { 'aria-hidden': 'true' }), join = el('i', 'gc-j', null, { 'aria-hidden': 'true' }), name = el('span', 'gc-n', '', { 'aria-hidden': 'true' }), btn = P.hit(k, 'inset:0', ''), n = el('div', 'gc-c', [bar, join, top, name, btn]);
			var cell = el('button', 'a-sm', [el('b', ''), el('span', 'mp-foot mp-ink2', '')], { type: 'button', 'data-f': k, 'aria-pressed': 'false', go: function (e) { light(k, e.currentTarget); } }), op = el('span', 'a-op', '', { 'aria-hidden': 'true' });
			node.appendChild(n); if (i) sum.appendChild(op); sum.appendChild(cell); return { n: n, bar: bar, top: top, join: join, name: name, btn: btn, cell: cell, op: op, was: null };
		});
		return { node: node, sum: sum, C: C, set: function (list, still) {
			var h = node.firstChild ? C[0].n.clientHeight : 0;
			C.forEach(function (c, i) {
				var s = list[i], w = G.view, up = Math.max(s.a, s.b), low = Math.min(s.a, s.b), edge = function (v) { return Math.max(0, Math.min(100, 100 * (1 - (v - w.lo) / (w.hi - w.lo)))); }, t = edge(up), b = edge(low), tick = !s.float && w.lo > 0; if (tick) b = t + 1.6; else if (b - t < 1.6) b = t + 1.6;
				var cls = 'gc a-part ' + s.cls + (tick ? ' tick' : ''); if (c.bar.className.replace(' on', '') !== cls) c.bar.className = cls + (c.bar.classList.contains('on') ? ' on' : '');
				c.bar.style.top = t + '%'; c.bar.style.height = b - t + '%'; c.top.style.top = t + '%'; c.join.style.top = edge(s.b) + '%'; c.join.hidden = i === C.length - 1;
				if (c.was && !still && h) { var d = (c.was[0] - t) / 100 * h, k = (c.was[1] - c.was[0]) / (b - t); K.play(c.bar, [{ transformOrigin: '0 0', transform: 'translateY(' + d + 'px) scaleY(' + k + ')' }, { transformOrigin: '0 0', transform: 'none' }], 360); K.play(c.top, [{ transform: 'translate(-50%,calc(-100% - 3px + ' + d + 'px))' }, { transform: 'translate(-50%,calc(-100% - 3px))' }], 360); }
				c.was = [t, b]; P.words(P.empty(c.top), s.fig); P.words(P.empty(c.name), s.name); c.top.className = 'gc-f ' + (s.tone || ''); c.btn.setAttribute('aria-label', plain(s.name + ': ' + s.fig));
				P.words(P.empty(c.cell.firstChild), s.bare || s.fig); c.cell.firstChild.className = s.tone || ''; P.words(P.empty(c.cell.lastChild), /^[A-Z][a-z]{2} \d{4}$/.test(s.name) ? s.name : s.name.charAt(0).toLowerCase() + s.name.slice(1)); c.op.textContent = i === C.length - 1 ? '=' : s.op || '+';
			}); sum.classList.remove('over'); if (sum.scrollWidth > sum.clientWidth + 1) sum.classList.add('over');
		}, lift: function (k) { C.forEach(function (c, i) { c.bar.classList.toggle('on', keys[i] === k); }); }, play: function (wait) {
			C.forEach(function (c, i) { K.play(c.bar, [{ transformOrigin: c.bar.classList.contains('out') ? '0 0' : '0 100%', transform: 'scaleY(0)' }, { transformOrigin: c.bar.classList.contains('out') ? '0 0' : '0 100%', transform: 'none' }], 300, { delay: wait + i * 90 }); K.play(c.top, [{ opacity: 0 }, { opacity: 1 }], 200, { delay: wait + 60 + i * 90 }); });
		} };
	}
	function switcher(ranges, now, face, choose) {
		var seg = el('div', 'mp-seg gk-seg', null, { role: 'group', 'aria-label': 'How far back', css: '--n:' + ranges.length });
		ranges.forEach(function (r) {
			var on = r.id === now, b = el('button', 'mp-seg-i' + (on ? ' on' : '') + (r.off ? ' off' : ''), face(r), { type: 'button', 'data-range': r.id, 'aria-pressed': on, go: function () {
				if (r.off) { choose(null, r); return; }
				K.$$('button', seg).forEach(function (n) { var me = n === b; n.classList.toggle('on', me); n.setAttribute('aria-pressed', me); }); choose(r);
			} }); if (r.off) { b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-label', r.label + ': ' + r.off); } seg.appendChild(b);
		}); return seg;
	}
	function start(section, id) { var on = section.ranges.filter(function (r) { return !r.off; }); return on.filter(function (r) { return r.id === id; })[0] || on.filter(function (r) { return r.id === section.start; })[0] || on[on.length - 1]; }
	/* the What if is open: its panel is the frame's, and a figure that is not the record's own (a yearly rate) shows from the first */
	function open() { var p = document.getElementById('a-wi'); return !!p && !p.hidden; }
	/* amounts hidden: the scale runs from the lowest to the highest in view with no lines or £0, so no height or share can be read off it */
	function veil(w, vs) { if (!P.hidden) return w; var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs), pad = (hi - lo || 1) * 0.08; w.lo = lo - pad; w.hi = hi + pad; w.ys = []; return w; }
	function long_(t) { return !P.hidden && t.length > 8; }
	function row(cls, kids) { return el('span', 'kr ' + cls, kids); }
	function cell(cls, t) { return el('span', cls, t); }
	function all(n, what, go) { return ['All ' + n, 'Show all ' + n + ' ' + what, go]; }
	/* shows once it is on the page; again when its width changes, for the dates */
	function watch(G, draw) { var W = 0; new ResizeObserver(function () { var w = G.box.clientWidth; if (w && W && Math.abs(w - W) > 1) { var v = G.view; G.view = null; G.set(v, true); draw(true); } W = w; }).observe(G.box); }

	Object.assign(P.PICS, {
		account: function () {
			var S = section('curve'), pays = [], last = S.points[S.points.length - 1], unit = amount(last.balance) / last.y, steps = S.steps, end = day(S.ranges[0].to), hush = P.hidden;
			ledger.payments.history.years.forEach(function (y) { y.rows.forEach(function (r) { pays.push({ d: day(r.edits.day.current), n: amount(r.fig), way: r.way }); }); });
			function by(d, way) { return pays.reduce(function (s, p) { return s + (p.d <= d && p.way === way ? p.n : 0); }, 0); }
			var pts = S.points.map(function (p, i) { var d = day(p.day), v = amount(p.balance), g = p.gain; return { key: 'p' + i, d: d, v: v, label: p.label, paid: by(d, 'in'), out: by(d, 'out'), pct: g.pct, brief: p.label + ': ' + money(p.balance) + ' on ' + money(p.moneyIn) + ' in, net. ' + sign(g.up === false ? -1 : 1) + pounds(amount(g.fig)) + ', ' + g.pct.replace('−', '') + '.', say: p.label + ': ' + money(p.balance) + ', with ' + money(p.moneyIn) + ' money in, net. ' + g.word + ' ' + pounds(amount(g.fig)) + ', ' + g.pct + '.' }; });
			var parts = inside ? inside.rows : [], tone = function (r, i) { return /^Cash/.test(r.name) ? 'shc' : 'sh' + i % 4; };
			var now = pts[pts.length - 1], range = start(S, kept), stop = null, says = {}, me;
			function view(r) { var w = { name: r.id, from: day(r.from), to: day(r.to), lo: r.low * unit, hi: r.high * unit, keepLast: true, xs: r.xs.map(function (x) { return [x.at, x.label]; }) }; w.ys = r.ys.map(function (y) { return [w.lo + y.at * (w.hi - w.lo), y.label]; }); return veil(w, pts.filter(function (p) { return p.d >= w.from && p.d <= w.to; }).reduce(function (a, p) { return a.concat(p.v); }, [money_in(w.from)]).concat(steps.filter(function (s) { return day(s.day) >= w.from && day(s.day) <= w.to; }).map(function (s) { return s.y * unit; }))); }
			var home = view(S.ranges.filter(function (r) { return !r.off; }).sort(function (a, b) { return day(a.from) - day(b.from); })[0]);
			var inside_ = function () { return pts.filter(function (p) { return p.d >= day(range.from) && p.d <= day(range.to); }); };
			var G = graph({ home: home, reads: 'Read a recorded balance', points: inside_ });
			/* the gap between each join and the steps, a gain or a loss, as BalanceCurve shades it */
			function money_in(d) { var y = 0; steps.forEach(function (s) { if (day(s.day) <= d) y = s.y; }); return y * unit; }
			pts.forEach(function (b, i) {
				if (!i) return; var a = pts[i - 1], at = function (d) { return a.v + (b.v - a.v) * (d - a.d) / (b.d - a.d); }, cuts = [a.d].concat(steps.map(function (s) { return day(s.day); }).filter(function (d) { return d > a.d && d < b.d; }), [b.d]), loss = a.v < a.paid - a.out || b.v < b.paid - b.out;
				cuts.slice(1).forEach(function (z, k) {
					var x = cuts[k], m = money_in(x), piece = function (p, q) { var mid = (at(p) + at(q)) / 2; if (mid > m || loss) G.path([[p, at(p)], [q, at(q)], [q, m], [p, m]], (mid > m ? 'gain' : 'loss') + (i === pts.length - 1 ? ' newest' : ''), true); }, c = (at(x) - m) * (at(z) - m) < 0 ? x + (m - at(x)) / (at(z) - at(x)) * (z - x) : 0;
					if (c) { piece(x, c); piece(c, z); } else piece(x, z);
				});
			});
			var stair = []; steps.forEach(function (s, i) { if (i) stair.push([day(s.day), steps[i - 1].y * unit]); stair.push([day(s.day), s.y * unit]); }); stair.push([end, steps[steps.length - 1].y * unit]);
			G.path(stair, 'in'); G.path(pts.slice(0, -1).map(function (p) { return [p.d, p.v]; }), 'bal'); var tip = G.path([], 'bal');
			var dots = pts.map(function (p, i) { return G.pin(p.d, p.v, el('i', 'gk-dot' + (i === pts.length - 1 ? ' now' : ''))); }), newest = dots[dots.length - 1], cursor = el('i', 'gk-cur'), read = el('i', 'gk-at'), curs = G.pin(now.d, G.home, [cursor, read]);
			var strip = el('div', 'gk-pays', null, { 'aria-hidden': 'true' }); S.marks.forEach(function (m) { G.pin(day(m.day), 0, el('i', 'way-' + m.way), strip); });
			var cols = columns(G, ['in', 'out', 'gain', 'now']);
			/* from nothing where the view starts at £0; from the first balance in view where it does not */
			function shares(p, still) {
				var zero = G.view.lo <= 0, first = inside_()[0] || now, base = zero ? 0 : first.v, paid = zero ? p.paid : p.paid - first.paid, out = zero ? p.out : p.out - first.out, v = stop ? amount(stop.s.now) : p.v, gain = v - base - paid + out, pct = stop ? stop.s.outs[1].text : p.pct.replace('−', '');
				cols.set([{ a: base, b: base + paid, cls: 'in', fig: pounds(paid), name: zero || hush ? 'Put in' : 'Paid in', float: !zero, tone: 'c-in', op: '−' }, { a: base + paid, b: base + paid - out, cls: 'out', fig: out ? '−' + pounds(out) : 'none', bare: out ? pounds(out) : 'none', name: 'Withdrawn', float: true, tone: 'c-out', op: '−' },
					{ a: base + paid - out, b: v, cls: gain < 0 ? 'down' : 'up', fig: sign(gain) + pounds(gain), bare: sign(gain) + pounds(gain), name: (gain < 0 ? 'Fell' : 'Rose') + (zero ? '\n' + pct : ''), float: true, tone: gain < 0 ? 'mp-dq' : 'mp-up', op: gain < 0 ? '−' : '+' }, { a: 0, b: v, cls: 'now' + (zero && p === now && !stop && !hush && parts.length ? ' split' : ''), fig: pounds(v), name: p === now ? 'Now' : 'Then' }], still);
				cols.C[2].op.textContent = gain < 0 ? '−' : '+'; cols.C[1].op.textContent = '−'; cols.C[2].bar.classList.toggle('sup', !!stop);
			}
			if (parts.length && !hush) { var z = 0; inside.rows.forEach(function (r, i) { cols.C[3].bar.appendChild(el('i', 'sh ' + tone(r, i), null, { css: 'bottom:' + z * 100 + '%;height:' + r.share * 100 + '%;--i:' + i })); z += r.share; }); }
			function rest() { var up = now.v >= now.paid - now.out; if (range.said) { var f = inside_()[0], paid = now.paid - f.paid, out = now.out - f.out, g = now.v - f.v - paid + out; return 'From ' + pounds(f.v) + ' on ' + bare(f.label) + ': ' + (paid ? pounds(paid) + ' in' : 'nothing paid in') + (out ? ', ' + pounds(out) + ' out' : '') + ', ' + sign(g) + pounds(g) + (g < 0 ? ' lost.' : ' gained.'); } return pounds(now.paid) + ' in' + (now.out ? ', ' + pounds(now.out) + ' out' : '') + '. What stayed in has ' + (up ? 'grown' : 'fallen') + ' to ' + pounds(now.v) + '.'; }
			function lay(still) {
				var w = view(range); if (open()) { var top = D.what_if.stops, a = amount(top[0].s.now), b = amount(top[top.length - 1].s.now); if (b * 1.05 > w.hi || a * 0.97 < w.lo) { var gap = w.ys.length > 1 ? w.ys[1][0] - w.ys[0][0] : 5000, y0 = w.ys[0][0]; w.name += '?'; w.hi = Math.max(w.hi, b * 1.05); if (w.lo > 0) w.lo = Math.min(w.lo, a * 0.97); w.ys = []; for (var y = y0 - 4 * gap; y < w.hi; y += gap) if (y >= w.lo) w.ys.push([y, y ? '£' + Math.round(y / 100) / 10 + 'k' : '£0']); } }
				newest.v = stop ? amount(stop.s.now) : now.v; G.set(w, still);
				var t = pts[pts.length - 2]; tip.setAttribute('d', G.d([[t.d, t.v], [now.d, newest.v]])); tip.classList.toggle('sup', !!stop); newest.n.classList.toggle('sup', !!stop);
				shares(now, still); G.fresh();
			}
			var seg = switcher(S.ranges, range.id, function (r) { return r.label; }, function (r, off) { if (off) { me.rest = off.label + ': ' + off.off + '.'; light(null); return; } range = r; kept = r.id; lay(); me.rest = rest(); light(null); });
			var legend = el('div', 'gk-lg', S.legend.slice().sort(function (a, b) { var o = ['balance', 'in', 'gain', 'paid', 'taken', 'loss', 'fee']; return o.indexOf(a.key) - o.indexOf(b.key); }).map(function (l) { return el('span', '', [el('i', 'k-' + l.key), l.key === 'in' ? S.putLabel + ' ' + money(last.moneyIn) : l.text]); })), first = true;
			pts.forEach(function (p) { says[p.key] = p.brief; });
			var C = {}; returns.cells.forEach(function (c) { C[c.id] = c; });
			says['in'] = C.put_in.note[0].text + ', ' + bits(C.first.note) + ' on ' + bare(C.first.text) + ' to ' + bits(C.last.note) + ' on ' + bare(C.last.text) + '.'; says.out = C.taken_out.fig ? money(C.taken_out.fig) + ' was withdrawn ' + bits(C.taken_out.note) + '.' : 'Nothing was withdrawn.';
			says.gain = 'What is there now and what left, less what went in: ' + money(C.gain.fig) + '.'; says.now = pounds(now.v) + ' on ' + now.label + (parts.length ? ', in ' + parts.length + ' parts that add up to it.' : '.');
			says.pay = pays.length + ' payments: a dot for each, a ring for money withdrawn.'; says.bal = pts.length + ' balances on record, a dot at each. The line only joins them.';
			var L = ledger, news = L.payments.history.years, flat = []; news.forEach(function (y) { y.rows.forEach(function (r) { flat.push(r); }); });
			var short = function (r) { var m = r.title[0].fig ? money(r.title[0].fig) + r.title[1].text : r.title[0].text; return m.replace(/ a month, (\d+) times/, ' × $1 months'); }, span = function (t) { return t.split(' to ').map(function (d, i, a) { var p = d.split(' '); return a.length > 1 ? p[2] + ' ' + p[3] : d.slice(4); }).join(' to '); };
			return (me = {
				node: el('div', 'gk k-acc' + (hush ? ' hush' : '') + (long_(pounds(now.v)) ? ' k-wide' : ''), [el('div', 'gk-top', [legend, seg]), el('div', 'gk-main', [el('div', 'gk-g', [G.scale, G.box, strip, G.dates]), hush ? null : cols.node]), cols.sum]),
				rest: rest(), says: says,
				lift: function (k) {
					if (first) { first = false; lay(true); watch(G, function (s) { shares(now, s); }); }
					var i = /^p\d/.test(k || '') ? +k.slice(1) : -1, p = i < 0 ? now : pts[i]; if (i >= 0 || G.box.dataset.read) shares(p, i >= 0);
					if (i >= 0) { G.box.dataset.read = i; curs.d = p.d; curs.v = p.v; G.put(curs); } else delete G.box.dataset.read;
					cols.lift(k === 'p' + i ? '' : k); G.box.classList.toggle('reading', i >= 0); G.box.classList.toggle('l-gain', k === 'gain'); G.box.classList.toggle('l-in', k === 'in'); G.box.classList.toggle('l-bal', k === 'bal' || k === 'now'); strip.classList.toggle('on', k === 'pay' || k === 'in'); strip.classList.toggle('out', k === 'out'); cols.node.classList.toggle('l-now', k === 'now');
				},
				play: function () { K.play(G.art, [{ clipPath: 'inset(-8px 100% -8px 0)' }, { clipPath: 'inset(-8px 0 -8px 0)' }], 620); dots.forEach(function (d) { K.play(d.n.firstChild, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%)' }], 240, { delay: 40 + 5.4 * Math.max(0, G.at(d.d, 0)[0]) }); }); K.play(strip, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 620); cols.play(300); },
				strip: [
					{ l: 'Payments', f: 'pay', act: all(pays.length, 'payments', function () { list('payments'); }), s: '', v: [el('span', 'only-desk', L.payments.runs.slice(0, 4).map(function (r) { return row('r3', [cell('', short(r)), cell('q', span(bits(r.note))), cell('n way-' + r.way, money(r.fig))]); })), el('span', 'only-hand', flat.slice(0, 3).map(function (r) { return row('r2', [cell('', r.day.slice(4)), cell('n way-' + r.way, money(r.fig))]); }))] },
					{ l: ['Balances', el('span', 'only-desk in', ', and the gain by then')], f: 'bal', act: all(pts.length, 'balances', function () { list('balances'); }), s: '', v: [el('span', 'only-desk', L.balances.rows.slice(0, 4).map(function (r) { return row('r3', [cell('', bits(r.title)), cell('n', money(r.fig)), cell('n ' + (r.gain.up ? 'mp-up' : 'mp-dq'), money(r.gain.fig))]); })), el('span', 'only-hand', L.balances.rows.slice(0, 3).map(function (r) { return row('r2', [cell('', brief(bits(r.title))), cell('n', money(r.fig))]); }))] },
					!parts.length ? null : { l: inside.title + ' · ' + parts.length + (parts.length === 1 ? ' part' : ' parts'), f: 'now', w: 1, s: '', v: parts.slice(0, 5).map(function (r, i) { return row('r4' + (long_(money(r.fig)) ? ' big' : ''), [hush ? null : el('i', 'ksw ' + tone(r, i)), cell('', r.name), hush ? null : el('i', 'gt', el('i', '', null, { css: 'width:' + r.share * 100 + '%' })), cell('q', r.shareText), cell('n', money(r.fig))]); }) }
				].filter(Boolean),
				what: function (s) { if (first) return; stop = s; lay(); if (s) light(null); }
			});
		},

		pension: function () {
			var S = section('grew'), hush = P.hidden, on = S.ranges.filter(function (r) { return !r.off && r.points.length; }), long = on.slice().sort(function (a, b) { return day(a.points[0].day) - day(b.points[0].day) || 0; })[0], range = start(S, kept), sup = null, me, says = {};
			/* the api sends places, 0 to 1; two values give the scale they are on */
			function view(r) { var a = r.points[0], b = r.points.reduce(function (m, p) { return Math.abs(p.y - a.y) > Math.abs(m.y - a.y) ? p : m; }, a), k = b.y === a.y ? amount(a.fig) / (a.y || 1) : (amount(b.fig) - amount(a.fig)) / (b.y - a.y), lo = amount(a.fig) - a.y * k, z = r.points[r.points.length - 1]; if (Math.abs(lo) < k * 0.004) lo = 0; return veil({ name: r.id, from: day(a.day), to: day(z.day), lo: lo, hi: lo + k, k: k, xs: r.xs.map(function (x) { return [x.at, x.label]; }), ys: r.ys.map(function (y) { return [y.at === 0 && !lo ? 0 : lo + y.at * k, y.label]; }) }, r.points.map(function (p) { return lo + p.y * k; })); }
			var home = view(long), pts = long.points.map(function (p, i) { return { key: 'p' + i, d: day(p.day), v: amount(p.fig), label: p.label, note: p.note, day: p.day, say: p.label + ': ' + money(p.fig) + ' ' + p.note + '.' }; }), now = pts[pts.length - 1];
			var seen = function () { return pts.filter(function (p) { return p.d >= G.view.from - 0.5 && p.d <= now.d; }); }, G = graph({ home: home, reads: 'Read a value', points: seen });
			var value = smooth(pts.map(function (p) { return [p.d, p.v]; })), trace = function (f, a, b) { var out = []; for (var i = 0; i <= 160; i++) { var d = a + (b - a) * i / 160; out.push([d, f(d)]); } return out; };
			/* where what was paid in is on record, each range's three parts under the line, as GrewCurve fills them */
			var told = {}; on.forEach(function (r) {
				var w = view(r), run = r.points.filter(function (p) { return p.paidY !== undefined; }).map(function (p) { return [day(p.day), w.lo + p.paidY * w.k]; }); if (r.baseY === undefined || run.length < 2) return;
				var base = w.lo + r.baseY * w.k, a = run[0][0], b = run[run.length - 1][0], paid = function (d) { for (var j = 0; j < run.length - 2 && d > run[j + 1][0]; j++); return run[j][1] + (run[j + 1][1] - run[j][1]) * (d - run[j][0]) / (run[j + 1][0] - run[j][0]); }, v = trace(value, a, b), q = trace(paid, a, b), g = sv('g', { 'class': 'told' }), add = function (top, foot, cls) { var p = sv('path', { 'class': cls, d: G.d(top.concat(foot.slice().reverse()), true) }); g.appendChild(p); };
				var low = v.map(function (p, i) { return [p[0], Math.min(p[1], q[i][1])]; }), high = v.map(function (p, i) { return [p[0], Math.max(p[1], q[i][1])]; }), gr = low.map(function (p) { return [p[0], Math.min(p[1], base)]; });
				add(gr, gr.map(function (p) { return [p[0], w.lo]; }), 'base'); add(low, gr, 'paid'); add(high, q, 'gain'); add(q, low, 'loss'); g.appendChild(sv('path', { 'class': 'l-base', d: G.d([[a, base], [b, base]]) })); g.appendChild(sv('path', { 'class': 'l-paid', d: G.d(q) })); G.g.appendChild(g); told[r.id] = g;
			});
			var wedge = G.path([], 'wedge', true), ahead = G.path([], 'ahead'); G.path(trace(value, pts[0].d, now.d), 'val');
			var small = pts.map(function (p) { var n = G.pin(p.d, p.v, el('i', 'gk-dot tiny')); return n; }), years = []; pts.forEach(function (p, i) { if (p.day.slice(5) === now.day.slice(5)) { years.push(p); small[i].n.firstChild.classList.add('yr'); } });
			var dot = G.pin(now.d, now.v, el('i', 'gk-dot now ink')), far = G.pin(now.d, now.v, el('i', 'gk-dot now ink sup')), line = el('i', 'gk-cur'), curs = G.pin(now.d, now.v, [line, el('i', 'gk-at ink')]); far.always = true;
			var split = on.some(function (r) { var z = r.points[r.points.length - 1]; return z.parts && z.parts.length; }), cols = columns(G, split ? ['then', 'paid', 'more', 'now'] : ['then', 'more', 'now']), long2 = {};
			function shares(p, still) {
				var zero = G.view.lo <= 0, first = seen()[0] || pts[0];
				if (sup) { var x = amount(sup.outs[0].fig), g = amount(sup.outs[1].fig), L = [{ a: 0, b: now.v, cls: 'now', fig: pounds(now.v), name: 'Now' }, { a: now.v, b: now.v, cls: 'none', fig: '', name: '', float: true }, { a: now.v, b: x, cls: 'grow', fig: '▲ ' + pounds(g), name: 'Growth', float: true, tone: 'mp-up' }, { a: 0, b: x, cls: 'if', fig: pounds(x), name: sup.outs[0].label }]; return cols.set(split ? L : [L[0], L[2], L[3]], still); }
				var src = range.points.filter(function (r) { return r.day === p.day; })[0], parts = src && src.parts && src.parts.length ? src.parts : split ? range.points[range.points.length - 1].parts : null, last = { a: 0, b: p.v, cls: 'now', fig: pounds(p.v), name: p === now ? 'Now' : month(p.label) };
				if (parts) { var B = amount(parts[0].fig), Q = amount(parts[1].fig), R = amount(parts[2].fig) * (parts[2].up === false ? -1 : 1); return cols.set([{ a: 0, b: B, cls: 'base', fig: pounds(B), name: 'Then' }, { a: B, b: B + Q, cls: 'in', fig: '+' + pounds(Q), bare: pounds(Q), name: 'Paid in', float: true, tone: 'c-in' }, { a: B + Q, b: B + Q + R, cls: R < 0 ? 'down' : 'up', fig: money(parts[2].fig), name: R < 0 ? 'Lost' : 'Growth', float: true, tone: R < 0 ? 'mp-dq' : 'mp-up', op: R < 0 ? '−' : '+' }, last], still); }
				var m = p.v - first.v; cols.set([{ a: 0, b: first.v, cls: 'base', fig: pounds(first.v), name: month(first.label) }, { a: first.v, b: p.v, cls: 'more', fig: (m < 0 ? '−' : '+') + pounds(m), bare: pounds(m), name: m < 0 ? 'Less' : 'More', float: true, op: m < 0 ? '−' : '+' }, last], still); cols.C[1].op.textContent = m < 0 ? '−' : '+';
			}
			function rest() { var c = range.change; var z = split && range.points[range.points.length - 1].parts, end = !hush && view(range).lo > 0 ? ' The scale starts at ' + pounds(view(range).lo) + ', not ' + pounds(0) + '.' : ''; if (z) return range.over + ': ' + money(z[1].fig) + ' paid in, ' + sign(z[2].fig.pre && /[▼−]/.test(z[2].fig.pre) ? -1 : amount(z[2].fig)) + pounds(Math.abs(amount(z[2].fig))) + ' ' + (/[▼−]/.test(z[2].fig.pre || '') || amount(z[2].fig) < 0 ? 'lost.' : 'gained.') + (z[0].fig && end ? end : ''); return range.over + ': ' + money(c) + ' ' + range.word + (!hush && view(range).lo > 0 ? '.' : ', paid in and growth together.') + (!hush && view(range).lo > 0 ? ' The scale starts at ' + pounds(view(range).lo) + ', not ' + pounds(0) + '.' : ''); }
			var TEN = 3652;
			function lay(still) {
				var w = view(range); if (sup) { var top = Math.max.apply(null, wi.stops.map(function (s) { return amount(s.outs[0].fig); })), h = Math.ceil(top * 1.02 / 2e4) * 2e4; w = { name: 'if', from: home.from, to: now.d + TEN, lo: 0, hi: h, ys: [], xs: [[0, long.points[0].label.split(' ').slice(2).join(' ')], [(now.d - home.from) / (now.d + TEN - home.from), 'Now'], [1, sup.outs[0].label]], keepLast: true }; for (var y = 0; y <= h; y += 2e4) w.ys.push([y, y ? pounds(y / 1000) + 'k' : pounds(0)]); }
				var x = sup ? amount(sup.outs[0].fig) : now.v, k = Math.pow(x / now.v, 1 / TEN), c = trace(function (d) { return now.v * Math.pow(k, d - now.d); }, now.d, now.d + TEN);
				ahead.setAttribute('d', G.d(c)); wedge.setAttribute('d', G.d(c.concat([[now.d + TEN, now.v]]), true)); far.d = sup ? now.d + TEN : now.d; far.v = x;
				G.set(w, still); G.box.classList.toggle('sup', !!sup); Object.keys(told).forEach(function (r) { told[r].classList.toggle('is', r === range.id && !sup); }); shares(now, still); G.fresh();
			}
			var seg = switcher(S.ranges, range.id, function (r) { return [el('span', '', r.label), r.change ? el('b', '', (r.word === 'less' ? '−' : '+') + money(r.change)) : null]; }, function (r, off) { if (off) { me.rest = off.label + ': ' + off.off + '.'; light(null); return; } range = r; kept = r.id; me.rest = rest(); lay(); light(null); });
			if (S.ranges.some(function (r) { return r.change; })) seg.classList.add('two'); var first = true, a = long.points[0];
			pts.forEach(function (p) { says[p.key] = p.say; });
			says.then = money(a.fig) + ' ' + (a.note || '') + ', ' + a.label + '.'; says.paid = 'Paid in, on record.'; if (split) { var z = range.points[range.points.length - 1].parts; says.then = z[0].label + ': ' + money(z[0].fig) + '.'; says.paid = z[1].label + ': ' + money(z[1].fig) + '.'; says.more = z[2].label + ': ' + money(z[2].fig) + '.'; }
			else says.more = 'What was paid in is not on record, so growth is not split out.';
			says.now = pounds(now.v) + ' on ' + now.label + '.'; says.vals = 'A dot at each of the ' + pts.length + ' values on record.'; says.years = 'A dot at each ' + now.label.split(' ').slice(1, 3).join(' ') + ', and what the year before it added.'; says.grow = says.more; says.later = later ? 'It may pay ' + money(later.fig) + ' ' + later.note + '.' : '';
			var tiles = [
				{ l: [el('span', 'only-desk in', 'Newest values'), el('span', 'only-hand in', 'Newest')], f: 'vals', act: all(pts.length, 'values', function () { list('values', pts); }), v: [el('span', 'only-desk', pts.slice(-3).reverse().map(function (p) { return row('r2', [cell('', p.label), cell('n', pounds(p.v))]); })), el('span', 'only-hand', pts.slice(-3).reverse().map(function (p) { return row('r2', [cell('', brief(p.label)), cell('n', pounds(p.v))]); }))], s: '' }];
			if (years.length > 1) tiles.push({ l: [el('span', 'only-desk in', 'Each year, what it added'), el('span', 'only-hand in', 'Year to ' + now.label.split(' ')[2])], f: 'years', s: '', act: years.length > 4 ? all(years.length - 1, 'years', function () { list('years', years); }) : null, v: years.slice(1).reverse().slice(0, 3).map(function (y, i) { var b = years[years.length - 2 - i], n = y.v - b.v, big = Math.max.apply(null, years.slice(1).map(function (q, j) { return Math.abs(q.v - years[j].v); })); return row('r5', [el('span', '', [el('span', 'only-desk in', 'to ' + y.label.split(' ')[2] + ' '), y.label.slice(-4)]), hush ? null : el('i', 'gt', el('i', '', null, { css: 'width:' + 100 * Math.abs(n) / big + '%' })), cell('n', (n < 0 ? '−' : '+') + pounds(n))]); }) });
			if (working) tiles.push({ l: [el('span', 'only-desk in', 'Yearly growth'), el('span', 'only-hand in', 'Growth')], f: 'grow more', v: split ? A.xirr.text.split(' · ')[0] : 'Not worked out', small: 1, s: split ? 'an estimate, from what is on record' : 'what was paid in is not on record', act: ['Why', 'How the yearly growth is worked out', how] });
			if (later) tiles.push({ l: later.label, f: 'later', v: money(later.fig), small: 1, s: later.note });
			return (me = {
				node: el('div', 'gk k-pen' + (hush ? ' hush' : '') + (long_(pounds(now.v)) ? ' k-wide' : ''), [el('div', 'gk-top', [el('div', 'gk-lg', [el('span', 'only-desk', 'What it was worth, ' + pts.length + ' values on record')]), seg]), el('div', 'gk-main', [el('div', 'gk-g', [G.scale, G.box, G.dates]), hush ? null : cols.node]), cols.sum]),
				rest: rest(), says: says,
				lift: function (k) {
					if (first) { first = false; lay(true); watch(G, function (s) { shares(now, s); }); }
					var i = /^p\d/.test(k || '') ? +k.slice(1) : -1, p = i < 0 ? now : pts[i]; if (i >= 0 || G.box.dataset.read) shares(p, i >= 0);
					if (i >= 0) { G.box.dataset.read = i; curs.d = p.d; curs.v = p.v; G.put(curs); } else delete G.box.dataset.read;
					cols.lift(i >= 0 ? '' : k === 'grow' ? 'more' : k); G.box.classList.toggle('reading', i >= 0); G.box.classList.toggle('l-vals', k === 'vals'); G.box.classList.toggle('l-years', k === 'years');
				},
				play: function () { K.play(G.art, [{ clipPath: 'inset(-8px 100% -8px 0)' }, { clipPath: 'inset(-8px 0 -8px 0)' }], 620); K.play(dot.n.firstChild, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%)' }], 260, { delay: 540 }); cols.play(300); },
				strip: tiles,
				what: function (s) { if (first) return; sup = open() ? (s || D.what_if.stops[D.what_if.at]).s : null; lay(); if (sup) light(null); }
			});
		}
	});

	/* ---- every payment, balance or value by date, in a pop-up that scrolls; each opens to be corrected in its place ---- */
	function list(tab, pts) {
		var body = el('div', 'dl-b list k-list'), page = el('div'), heads = pts ? null : el('div', 'mp-seg k-tabs', [['payments', ledger.payments.label], ['balances', ledger.balances.label]].map(function (t) { return el('button', 'mp-seg-i' + (t[0] === tab ? ' on' : ''), t[1], { type: 'button', 'aria-pressed': t[0] === tab, go: function () { reopen = 0; list(t[0]); } }); }), { role: 'group', 'aria-label': 'Show' });
		function year(name, said) { page.appendChild(el('div', 'k-yr', [el('b', '', name), el('span', 'mp-foot mp-ink2', said || '')])); }
		function line(a, b, n, tone, more, edits) {
			var kids = [el('span', '', [el('b', '', a), el('span', 'mp-foot mp-ink2', b)]), el('span', 'k-n', [el('b', tone, n), more || null])];
			if (!edits || !A.admin) { page.appendChild(el('div', 'k-row', kids)); return; }
			kids.push(icon('pencil', 's')); page.appendChild(el('button', 'k-row', kids, { type: 'button', 'aria-label': plain('Correct the ' + edits.amount.label.charAt(0).toLowerCase() + edits.amount.label.slice(1) + ', ' + n), go: function () { reopen = body.scrollTop; correct(edits, function () { list(tab); }); } }));
		}
		if (tab === 'payments') { page.appendChild(el('p', 'mp-foot mp-ink2 k-p', bits(ledger.payments.history.sub) + '. ' + bits(ledger.payments.history.foot) + '.')); ledger.payments.history.years.forEach(function (y) { year(y.label, bits(y.said)); y.rows.forEach(function (r) { line(r.day, r.what, money(r.fig), 'way-' + r.way, null, r.edits); }); }); }
		else if (tab === 'balances') { var at = ''; page.appendChild(el('p', 'mp-foot mp-ink2 k-p', section('curve').foot)); ledger.balances.rows.forEach(function (r) { if (r.under !== at) { at = r.under; year(at); } line(bits(r.title).replace(' ' + at, ''), bits(r.note), money(r.fig), '', el('span', 'mp-foot ' + (r.gain.up ? 'mp-up' : 'mp-dq'), money(r.gain.fig)), r.edits); }); }
		else if (tab === 'years') pts.slice(1).reverse().forEach(function (p, i) { var a = pts[pts.length - 2 - i], n = p.v - a.v; line('To ' + p.label, 'from ' + a.label, (n < 0 ? '−' : '+') + pounds(n), '', el('span', 'mp-foot mp-ink2', 'to ' + pounds(p.v))); });
		else { var was = ''; pts.slice().reverse().forEach(function (p) { var y = p.label.slice(-4); if (y !== was) { was = y; year(y); } line(p.label.slice(0, -5), p.note, pounds(p.v)); }); }
		body.appendChild(page); var whole = heads ? el('div', 'k-wrap', [heads, body]) : body; P.open(tab === 'values' ? 'Every value' : pts ? 'What each year added' : ledger.title, whole); body.scrollTop = reopen; reopen = 0;
	}
	function correct(edits, back) {
		var field = function (e, v) { var i = el('input', '', null, { type: 'text', autocomplete: 'off', inputmode: e.kind === 'amount' ? 'decimal' : 'text' }); i.value = v; return [i, el('label', 'k-f', [el('span', 'mp-foot mp-ink2', e.kind === 'amount' ? 'Amount' : 'Date'), i])]; };
		var a = field(edits.amount, P.hidden ? '' : edits.amount.current), d = field(edits.day, edits.day.current), f = el('form', 'dl-b', [a[1], d[1], el('p', 'mp-foot mp-ink2', edits.amount.note), el('div', 'dl-a', [el('button', 'mp-btn mp-btn-tinted', 'Cancel', { type: 'button', go: back }), el('button', 'mp-btn mp-btn-primary', 'Save', { type: 'submit' })])]);
		f.addEventListener('submit', function (e) { e.preventDefault(); back(); }); P.open('Correct: ' + edits.amount.label, f, a[0]);
	}

	/* ---- how the yearly rate is worked out: the app's own steps, one payment put through them, and every payment ---- */
	function how() {
		var w = working, b = el('div', 'dl-b k-how'), step = 0;
		if (w.lead) b.appendChild(el('p', 'k-lead', bits(w.lead))); if (w.intro) b.appendChild(el('p', '', w.intro));
		(w.steps || []).forEach(function (s) {
			var at = el('div', 'k-st', [el('h3', '', [el('i', '', String(++step)), s.title])]); if (s.text.length) at.appendChild(el('p', '', bits(s.text)));
			if (s.formula) at.appendChild(el('p', 'k-fx', [s.formula.worth + ' = payment × (1 + rate)', el('sup', '', 'years in')]));
			if (s.examples) { var out = el('div', 'k-ex'), pick = function (i) { var e = s.examples[i]; P.empty(out); [[e.label, money(e.paid), 'on ' + e.on], ['Years in', e.years, e.counted], ['Growth', '× ' + e.growth, '(1 ' + e.sign + ' ' + e.rate + ') to the power ' + e.years], [w.steps[0].formula ? w.steps[0].formula.worth : 'Worth today', money(e.worth), e.note || '']].forEach(function (r) { out.appendChild(el('div', '', [el('span', 'mp-foot mp-ink2', r[0]), el('b', '', r[1]), el('span', 'mp-foot mp-ink2', r[2])])); }); K.$$('button', seg).forEach(function (n, j) { n.classList.toggle('on', i === j); n.setAttribute('aria-pressed', i === j); }); }, seg = el('div', 'mp-seg', s.examples.map(function (e, i) { return el('button', 'mp-seg-i', e.name, { type: 'button', go: function () { pick(i); } }); }), { role: 'group', 'aria-label': 'Which payment' }); at.appendChild(seg); at.appendChild(out); pick(0); }
			if (s.tries) at.appendChild(el('div', 'k-try', s.tries.map(function (t) { return el('div', t.fits ? 'fit' : '', [el('b', '', t.rate), P.hidden ? null : el('i', 'gt', el('i', '', null, { css: 'width:' + t.bar })), el('span', 'n', money(t.fig)), el('span', 'mp-foot', P.hidden ? t.hidden : bits([t.note]))]); })));
			b.appendChild(at);
		});
		if (w.payments) { var L = w.payments, t = el('div', 'k-tb', [el('div', 'h', L.heads.map(function (h) { return el('span', '', h); }))].concat(L.rows.map(function (r) { return el('div', '', [el('span', '', r.day), el('span', 'way-' + r.way, (r.way === 'out' ? '−' : '') + money(r.paid)), el('span', '', r.span), el('span', '', money(r.worth))]); }), [el('div', 'f', [el('b', '', L.total.label), el('b', '', money(L.total.paid)), el('span'), el('b', '', money(L.total.worth))])])), box = el('details', 'k-all', [el('summary', '', L.label)]); box.appendChild(t); b.appendChild(box); }
		if (w.note) b.appendChild(el('p', 'mp-foot mp-ink2', w.note));
		if (w.offer) { b.appendChild(el('button', 'mp-btn mp-btn-tinted k-say', [icon('chat'), w.offer.label], { type: 'button' })); b.appendChild(el('p', 'mp-foot mp-ink2', w.offer.note)); }
		P.open(w.title, b); K.$('.k-how').scrollTop = 0;
	}
})();
