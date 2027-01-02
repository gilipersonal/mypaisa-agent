/* MA-502, option 2a, Ask the picture: Assets. What the ring of islands does with an answer. A kind that holds none of what was asked for sinks into the mist with 0 on its plate; one that does
   comes forward and rises; when all of it stands on one island the picture goes near, and only what fits is clear of the mist, lit and named.
   The page itself (../MA-497/3a) is not changed: its world is asked through window.S3, and what it does not offer is reached from here (each marked "no hook"). */
(function () {
	'use strict';
	if (K.page !== 'assets' || !window.S3 || !S3.w || !window.Ask) return;
	var A = K.all.assets, S = A.summary, HM = K.all.home.page, el = U.el, sv = U.sv, root = document.documentElement, hash = location.hash, G = {}, all = [], base = {};
	var stage = K.$('[data-host="stage"]'), host = K.$('[data-host="world"]'), pick = K.$('[data-host="pick"]'), status = K.$('[data-host="status"]');
	A.groups.forEach(function (g) { if (!g.rows.length) return; G[g.id] = g; g.rows.forEach(function (r) { all.push(r); base[r.id] = r; }); });
	var order = U.kinds().map(function (k) { return k.id; }), trial = hash.indexOf('many') > 0 ? 200 : hash.indexOf('few') > 0 ? 4 : 0;
	root.classList.toggle('q-calm', K.reduced());

	/* ================= what each record answers to ================= */
	var MEM = HM.picks[0].whose.members, joint = {}, MON = 'january february march april may june july august september october november december'.split(' ');
	/* whose a joint record is, worked out as the page does it: a member whose part of a kind is more than their own records come to has a part in its joint ones */
	MEM.forEach(function (m) { var p = HM.picks.filter(function (x) { return x.id === m.id; })[0]; if (!p) return; p.own.kinds.forEach(function (k) { var id = k.id.split(':')[1], own = 0; if (!G[id]) return; G[id].rows.forEach(function (r) { if (r.about.indexOf(m.label) === 0) own += U.worth(r); }); joint[m.label + id] = +k.fig.amount > own + 2; }); });
	function both(r) { return /^Joint|^Being built/.test(r.about); }
	function soon(r) { var l = r.tags.liquidity; return l === 'liquid' || l === 'marketable' ? 'liquid' : l === 'fixed_term' ? 'fixed' : 'locked'; }
	function gbp(r) { return r.fig.currency === A.currency ? r.fig : r.alt || r.fig; }
	/* what each record is, as its picture has it (MA-503's list; the app's records will say so themselves). Its name, the words people use for one, and why it was found when its name does not say */
	var SORTS = new Map([
		['house', ['Houses', 'house home bungalow', 'House']], ['flat', ['Flats', 'flat flats apartment apartments', 'Flat']], ['villa', ['Villas', 'villa villas', 'Villa']], ['plot', ['Land', 'land plot plots', 'Land']], ['building', ['Being built', 'being built construction handover', 'Being built']],
		['workplace_pension', ['Workplace pensions', 'workplace work employer', 'Workplace pension']], ['sipp', ['SIPPs', 'sipp personal pension', 'SIPP']], ['nps', ['NPS', 'nps national pension system', 'National pension']],
		['investment_account', ['ISAs and accounts', 'isa stocks shares account', 'Investment account']], ['share', ['Shares', 'shares stocks equity equities company companies', 'Shares']], ['mutual_fund', ['Mutual funds', 'funds mutual mf', 'Mutual fund']], ['oeic', ['UK funds', 'funds oeic isa', 'Fund']], ['etf', ['ETFs', 'etf etfs funds tracker trackers index', 'ETF']], ['commodity', ['Metals', 'metal metals commodity commodities etc', 'Metal']],
		['fixed_deposit', ['Fixed deposits', 'fd fds td tds fixed term deposits safe', 'Fixed deposit']], ['fixed_saver', ['Fixed savers', 'fixed saver savers bond', 'Fixed saver']], ['mis', ['Monthly income', 'mis monthly income scheme post office', 'Monthly income']], ['kvp', ['KVP', 'kvp kisan vikas patra certificate', 'Certificate']], ['ppf', ['PPF', 'ppf public provident fund passbook', 'Provident fund']], ['life_policy', ['Life policies', 'life insurance policy policies endowment lic', 'Life policy']], ['ulip', ['ULIPs', 'ulip life insurance policy policies linked', 'Life policy with funds']], ['rent_deposit', ['Tenancy deposits', 'rent rental tenancy landlord', 'Tenancy deposit']],
		['savings_account', ['Bank accounts', 'bank account accounts savings current', '']], ['cash', ['Cash pots', 'pot pots wallet', '']]
	]);
	/* one of them is told wrongly there: a fund whose id begins as the provident fund's does */
	function what(r) { var t = window.TYPES && TYPES.get(r.id), k = t && t.type; if (r.kind === 'investments' && k === 'ppf') k = 'mutual_fund'; return SORTS.has(k) ? k : null; }
	function land(r) { var t = window.TYPES && TYPES.get(r.id); return t && t.country || (r.fig.currency === 'INR' ? 'IN' : 'UK'); }
	function form(r) { var q = SORTS.get(what(r)); return q ? [[q[1]], q[2]] : null; }
	function facts(r) {
		var f = [], t = r.tags, w = t.when || '', d = r.when, m;
		MEM.forEach(function (p) { if (r.about.indexOf(p.label) !== 0 && both(r) && joint[p.label + r.kind]) f.push({ words: [p.label], why: 'May be part ' + p.label + '\u2019s' }); }); f.push({ words: [r.about] }); if (both(r)) f.push({ words: ['joint shared both'] });
		f.push(r.fig.currency === 'GBP' ? { words: ['uk britain british pounds gbp'], why: r.about.indexOf('UK') >= 0 ? '' : 'In the UK' } : { words: ['india indian rupees inr abroad'], why: r.about.indexOf('India') >= 0 ? '' : 'In India' });
		if (d) { m = MON[+d.slice(5, 7) - 1]; f.push({ words: [d.slice(0, 4), m, 'matures maturing maturity ends ending pays due'], why: (t.liquidity === 'locked_in' ? 'Locked until ' : 'Matures ') + m[0].toUpperCase() + m.slice(1, 3) + ' ' + d.slice(0, 4) }); }
		else if (/^until \d+$/.test(w)) f.push({ words: [w.slice(6), 'opens retire'], why: 'Opens at ' + w.slice(6) });
		f.push({ liquid: { words: ['liquid ready today spend'], why: 'Ready today' }, marketable: { words: ['can sell sold liquid marketable'], why: 'Can be sold' }, fixed_term: { words: ['fixed term'], why: 'Fixed term' }, locked_in: { words: ['locked'], why: d ? 'Locked until ' + MON[+d.slice(5, 7) - 1][0].toUpperCase() + MON[+d.slice(5, 7) - 1].slice(1, 3) + ' ' + d.slice(0, 4) : /^until/.test(w) ? 'Locked ' + w : 'Locked, no date' }, illiquid: { words: ['locked illiquid'], why: 'Locked, months to sell' } }[t.liquidity]);
		var x = form(r); if (x) f.push({ words: x[0], why: r.name.toLowerCase().indexOf(x[1].toLowerCase()) >= 0 ? '' : x[1] }); return f;
	}
	var SAY = {
		property: { words: ['properties house houses home homes flat flats real estate building'], own: ['house houses home homes real estate'] }, pensions: { words: ['pension retirement sipp nps'], own: ['retirement'] },
		investments: { words: ['shares stocks funds mutual equity isa etf'], own: [] }, deposits: { words: ['fd fds td tds fixed term deposit mis ppf policy policies'], own: [] }, cash: { words: ['money bank savings account accounts'], own: ['money'] }
	};

	/* ---- the pictures: the thing itself, as it stands on its island (MA-503), and for a kind a small island with the thing that most of it is in ---- */
	var drawn = new Map();
	function dark() { return root.classList.contains('t-dark'); }
	function flat(type, px, o) { if (!window.Flat || !window.Things || !Things.of(type) || !Things.of(type).flat) return null; return Flat.draw(type, Object.assign({ size: px, small: px < 100, night: dark() }, o)); }
	function step(v, n) { return v == null ? null : Math.round(Math.max(0, Math.min(1, v)) * n) / n; }
	/* drawn once for each that looks the same, and copied: there may be 200 rows */
	function thing(r, px) {
		var k = what(r), q = U.rec(r), o = { country: land(r), full: U.hidden ? null : step(q.full, 12), up: step(q.up, 10), down: step(q.down, 10), lock: q.lock || undefined, form: k === 'commodity' && r.name.toLowerCase().indexOf('silver') >= 0 ? 'silver' : undefined, hidden: U.hidden || undefined }, key = [k, px, dark(), JSON.stringify(o)].join('|');
		if (!drawn.has(key)) { var n = k && flat(k, px, o); if (!n) return rock(r.kind, px); drawn.set(key, n); } return drawn.get(key).cloneNode(true);
	}
	/* the island a kind is, with its thing on it. Once the page's own small islands carry the new things, they are used as they are (MA-503's flat/small.js) */
	function rock(id, px) {
		var n = U.isle(id, px * 0.94), best = null, by = {}, kids, t; if (n.querySelector('svg, [fill^="#"]')) return n;
		G[id].rows.forEach(function (r) { var k = what(r); if (!k) return; by[k] = (by[k] || 0) + U.worth(r); if (!best || by[k] > by[best.k]) best = { k: k, r: r }; }); t = best && flat(best.k, 92, { country: land(best.r) }); if (!t) return n;
		kids = Array.prototype.slice.call(n.childNodes); kids.slice(6).forEach(function (x) { x.remove(); }); n.setAttribute('viewBox', '-51 -92 102 142'); n.setAttribute('width', px * 0.9); n.setAttribute('height', px * 1.25); t.setAttribute('x', -46); t.setAttribute('y', -87); n.appendChild(t); return n;
	}

	var recs = all.map(function (r) { var n = G[r.kind].noun.one; return { id: r.id, base: r.id, type: r.kind, sort: what(r) ? 's.' + what(r) : null, tag: n[0].toUpperCase() + n.slice(1).replace(' account', ''), name: r.name, who: r.about, fig: U.fig(gbp(r)), n: U.worth(r), facts: facts(r), tile: function (px) { return thing(r, px || 46); } }; });
	/* #many and #few: this list made longer and shorter; the picture keeps the records it has */
	if (trial) recs = trial < 5 ? recs.slice(0, trial) : recs.concat(recs, recs).slice(0, trial).map(function (r, i) { var c = Object.assign({}, r); if (i >= all.length) { c.id += '_x' + i; c.name += ', ' + (1 + Math.floor(i / all.length)); } return c; });
	var B = {}; recs.forEach(function (r) { B[r.id] = r.base; });
	var types = order.map(function (id) { var g = G[id], n = recs.filter(function (r) { return r.type === id; }).length; return { id: id, name: g.name, count: n, noun: n === 1 ? g.noun.one : g.noun.many, fig: trial ? U.fig({ amount: Math.round(recs.filter(function (r) { return r.type === id; }).reduce(function (s, r) { return s + r.n; }, 0)), currency: A.currency }) : U.fig(g.total), n: +g.total.amount, words: SAY[id] ? SAY[id].words : [], own: SAY[id] ? SAY[id].own : [], tile: function (px) { return rock(id, px || 46); } }; });
	/* and every sort there is within them, each by its own picture: in the order of the five, and never by what they come to, so that hiding amounts has nothing to hide here */
	order.forEach(function (id) {
		var l = []; SORTS.forEach(function (q, k) { var own = recs.filter(function (r) { return r.type === id && r.sort === 's.' + k; }), n = own.reduce(function (s, r) { return s + r.n; }, 0); if (own.length) l.push({ id: 's.' + k, of: id, name: q[0], count: own.length, noun: own.length === 1 ? G[id].noun.one : G[id].noun.many, fig: own.length === 1 ? own[0].fig : U.fig({ amount: Math.round(n), currency: A.currency }), n: n, words: [q[1]], own: [], tile: function (px) { var r = base[own.slice().sort(function (x, y) { return y.n - x.n; })[0].base]; return flat(k, px || 46, { country: land(r) }) || rock(id, px || 46); } }); });
		l.forEach(function (t) { types.push(t); });
	});

	/* what they come to, in the page's own figures where it has added that very set up; else the rows' own pounds, to the pound */
	function sum(a) {
		var l = a.recs, one, ks = Object.keys(a.by).filter(function (k) { return a.by[k]; }); if (!l.length) return null; if (trial) return U.fig({ amount: Math.round(l.reduce(function (s, r) { return s + r.n; }, 0)), currency: A.currency }); if (l.length === all.length) return U.fig(S.hero.total);
		if (ks.length === 1 && l.length === G[ks[0]].rows.length) return U.fig(G[ks[0]].total);
		one = S.hero.parts.filter(function (p) { var m = all.filter(function (r) { return soon(r) === p.id; }); return m.length === l.length && l.every(function (r) { return soon(base[r.base]) === p.id; }); })[0]; if (one) return U.fig(one.fig);
		one = MEM.filter(function (m) { var o = function (r) { return r.about.indexOf(m.label) === 0 || (both(r) && !!joint[m.label + r.kind]); }; return all.filter(o).length === l.length && l.every(function (r) { return o(base[r.base]); }); })[0]; if (one) return U.fig(one.fig);
		/* a joint one stands here whole, and the page does not say how much of it is one person's: no sum is better than a wrong one */
		if (l.some(function (r) { return (r.why || '').indexOf('May be part') >= 0; })) return null;
		return U.fig({ amount: Math.round(l.reduce(function (s, r) { return s + r.n; }, 0)), currency: A.currency });
	}

	/* ================= the picture's answer ================= */
	var w = null, real = null, last = null, lab = null, was = null, room = null, now = null, aim = null, timer = 0, goal = null;
	/* the page pads its world as it likes; while he searches the room is ours, and what the page last asked for is kept for afterwards (no hook) */
	function hook(x) { w = x; real = x.pad; x.pad = function (p, ms) { last = p; if (!ask || !ask.on) real(p, ms); }; x.on('frame', function () { if (mist.m > 0.004 || mist.to > 0) mist.draw(); }); x.on('pick', function (p) { if (!ask || !ask.on || !p) return; if (p.record && base[p.record]) ask.choose(p.record); else if (p.kind) ask.pick(p.kind); }); }
	function wide() { return !ask.phone; }
	function pads() { var W = stage.clientWidth, H = stage.clientHeight, side = W < 1000 ? 346 : 384; return wide() ? { top: W < 1000 && pick ? Math.max(190, Math.round(pick.getBoundingClientRect().bottom - stage.getBoundingClientRect().top) + 18) : 122, right: side, bottom: 34, left: 0 } : { top: 50, right: 0, bottom: Math.max(0, H - (room || 200)) + 6, left: 0 }; }
	function names() { if (lab) return; lab = U.labels(w, [], { box: function () { var p = pads(); return [8, p.top - (wide() ? 14 : 4), host.clientWidth - p.right - 8, host.clientHeight - p.bottom + (wide() ? 14 : 0)]; }, lead: function () { return goal && goal.kind || w.front; } }); lab.node.classList.add('q-labs'); }

	/* the mist: the sky's own colours laid over the picture, and open round whatever fits. Things that fit come up out of it; it is still once they have */
	var mist = (function () {
		var c = document.createElement('canvas'), x = c.getContext('2d'), probe = el('i', 'q-probe'), M = { m: 0, to: 0, node: c }, open = {}, raf = 0, sky = null; c.className = 'q-mist'; c.setAttribute('aria-hidden', 'true');
		M.ink = function () { stage.appendChild(probe); sky = ['--u-sky-a', '--u-sky-b'].map(function (v) { probe.style.color = 'var(' + v + ')'; return getComputedStyle(probe).color; }); probe.remove(); };
		M.set = function (thick, clear, ms) { if (!c.isConnected) host.insertBefore(c, host.firstChild ? host.firstChild.nextSibling : null); if (!sky) M.ink(); M.to = thick; Object.keys(open).forEach(function (id) { if (!clear[id]) open[id].to = 0; }); var n = 0; Object.keys(clear).forEach(function (id) { var o = open[id] || (open[id] = { v: M.m > 0.02 ? 0 : 1, to: 1 }); o.to = 1; }); var from = {}, m0 = M.m, t0 = performance.now(), T = K.reduced() ? 0 : ms || 340; Object.keys(open).forEach(function (id) { from[id] = open[id].v; }); cancelAnimationFrame(raf); (function tick(t) { var p = T ? Math.min(1, Math.max(0, (t || t0) - t0) / T) : 1, e = 1 - Math.pow(1 - p, 3); M.m = m0 + (thick - m0) * e; Object.keys(open).forEach(function (id) { open[id].v = from[id] + (open[id].to - from[id]) * e; if (p === 1 && !open[id].to) delete open[id]; }); M.draw(); if (p < 1) raf = requestAnimationFrame(tick); })(); };
		M.draw = function () {
			var W = host.clientWidth, H = host.clientHeight, w2 = Math.ceil(W / 2), h2 = Math.ceil(H / 2); if (c.width !== w2 || c.height !== h2) { c.width = w2; c.height = h2; } x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w2, h2); if (M.m < 0.004) return;
			var g = x.createLinearGradient(0, 0, 0, h2); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); x.globalAlpha = M.m; x.fillStyle = g; x.fillRect(0, 0, w2, h2); x.globalCompositeOperation = 'destination-out';
			Object.keys(open).forEach(function (id) { var a = w.at(id), b = a && a.box, v = open[id].v; if (!b || a.seen === false || v < 0.01) return; var kind = !!G[id], rx = ((b.r - b.l) / 2 * (kind ? 1.08 : 1.05) + (kind ? 5 : 15)) / 2, ry = ((b.b - b.t) / 2 * (kind ? 1.08 : 1.05) + (kind ? 5 : 15)) / 2; x.save(); x.translate((b.l + b.r) / 4, (b.t + b.b) / 4 + (1 - v) * 8); x.scale(rx * (0.55 + 0.45 * v), ry * (0.55 + 0.45 * v)); var q = x.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'black'); q.addColorStop(0.66, 'black'); q.addColorStop(1, 'transparent'); x.globalAlpha = v; x.fillStyle = q; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); });
			x.globalAlpha = 1;
		};
		M.forget = function () { cancelAnimationFrame(raf); M.m = M.to = 0; open = {}; }; return M;
	})();

	/* the five up there say how many of each fit, in place of what each comes to */
	function counts(by) { K.$$('.tab', pick).forEach(function (t) { var b = K.$('b', t), n = by[t.dataset.kind] || 0; if (!b.q2) b.q2 = Array.prototype.slice.call(b.childNodes); b.textContent = String(n); t.classList.toggle('nil', !n); }); }
	function uncount() { K.$$('.tab', pick).forEach(function (t) { var b = K.$('b', t); t.classList.remove('nil'); if (b.q2) { b.textContent = ''; b.q2.forEach(function (n) { b.appendChild(n); }); b.q2 = null; } }); }
	function short(r) { if (r.kind === 'deposits' && r.tags.when) return r.tags.when; var n = r.name.replace(/ \([^)]*\)/g, '').split(' \u00b7 ')[0]; return r.kind === 'cash' || r.kind === 'pensions' ? n + ' \u00b7 ' + r.about.split(' \u00b7 ')[0] : n; }
	function kindOf(x) { return x.type || x.of || x.id; }
	function some(k) { var seen = {}; return now.recs.filter(function (r) { if (r.type !== k || seen[r.base]) return false; seen[r.base] = true; return true; }); }

	/* where the picture should be for this answer: all of it on one island is worth going near; anything else is the ring, with the island that holds most in front */
	function plan(a) { var ks = order.filter(function (k) { return a.by[k]; }); if (!a.typed || !ks.length) return { kind: null, near: false }; ks.sort(function (x, y) { return a.by[y] - a.by[x]; }); if (aim && G[kindOf(aim)] && a.by[kindOf(aim)]) return { kind: kindOf(aim), near: ks.length === 1 }; return { kind: ks[0], near: ks.length === 1 }; }
	function plates() {
		if (!lab || !now) return; var g = goal, l;
		if (g.near) { l = some(g.kind); if (aim && B[aim.id]) l = l.filter(function (r) { return r.base === B[aim.id]; }).concat(l.filter(function (r) { return r.base !== B[aim.id]; })); lab.set(l.filter(function (r) { return r.n > 0 || r.base === (aim && B[aim.id]); }).slice(0, wide() ? 5 : 3).map(function (r) { var b = base[r.base]; return { id: r.base, kind: b.kind, name: short(b), fig: r.fig, tone: U.tone(b.kind), small: true, on: !!aim && B[aim.id] === r.base, up: 14, say: r.name + ', ' + U.plain(r.fig), go: function () { ask.choose(r.id); } }; })); return; }
		l = order.slice().sort(function (x, y) { return (now.by[y] || 0) - (now.by[x] || 0); }); lab.set(l.map(function (k) { var n = now.by[k] || 0; return { id: k, kind: k, name: G[k].name, fig: String(n), tone: n ? U.tone(k) : 'k-stone q-nil', small: !n, on: n && goal.kind === k && !!aim, up: 4, say: G[k].name + ', ' + n + (now.typed ? ' that fit' : ''), go: function () { ask.pick(k); } }; }));
	}
	function look(ms) {
		var g = goal, lift = {}, size = {}, some1 = now.typed && now.recs.length; order.forEach(function (k) { lift[k] = now.typed && now.by[k] ? 1 : 0; size[k] = !some1 || now.by[k] ? 1 : 0.62; }); w.part(some1 && !g.near ? size : null, 340); real(pads(), ms);
		if (g.near) { if (w.front !== g.kind || w.level !== 1) w.near(g.kind, ms ? { ms: ms } : undefined); } else { if (w.level) w.near(null, ms ? { ms: ms } : undefined); if (g.kind && w.front !== g.kind) w.go(g.kind, { ms: ms || 520 }); } w.month({ lift: g.near ? {} : lift }, 340); clearOf();
	}
	function clearOf() { var c = {}; if (!now.typed) { mist.set(0, {}, 260); return; } if (goal.near) some(goal.kind).slice(0, 40).forEach(function (r) { c[r.base] = 1; }); else order.forEach(function (k) { if (now.by[k]) c[k] = 1; }); mist.set(goal.near ? 0.5 : 0.7, c); }
	/* in the letter's own frame: what is lit, what is clear of the mist, the names and the counts. The turn of the ring waits a moment, so that quick typing does not make it swing about */
	function answer(a) {
		now = a; aim = null; goal = plan(a); var in1 = {}, some1 = a.typed && a.recs.length < recs.length; a.recs.forEach(function (r) { in1[r.base] = 1; }); names(); w.light(some1 ? function (id, kind) { return kind == null && G[id] ? !!a.by[id] : !!in1[id]; } : null);
		counts(a.by); plates(); clearTimeout(timer); clearOf(); timer = setTimeout(function () { if (ask.on) look(K.reduced() ? 0 : 520); }, K.reduced() ? 0 : 110);
	}
	/* the arrow keys: the ring turns to the answer they rest on, and its name comes first */
	function point(x) { if (!now) return; aim = x.key && (x.key[0] === 't' || x.key[0] === 'r') ? x : null; goal = now.typed ? plan(now) : { kind: aim ? kindOf(aim) : null, near: false }; plates(); clearTimeout(timer); timer = setTimeout(function () { if (ask.on) look(420); }, 60); }

	/* ================= in, and out again ================= */
	function tidy() { clearTimeout(timer); w.light(null); w.part(null, 240); w.month({ lift: {} }, 240); if (lab) { lab.free(); lab = null; } mist.set(0, {}, 260); uncount(); if (status) status.removeAttribute('aria-live'); now = aim = goal = null; room = null; if (last) real(last, 420); }
	/* its own names again (no hook: the page sets them only when what is in front has changed, so its filter is put on and taken off, in one frame) */
	function plain() { var r = G[w.front] && G[w.front].rows[0], q = r && '[data-soon="' + soon(r) + '"]', f = document.activeElement; if (!q) return; for (var i = 0; i < 2; i++) { var b = K.$(q); if (b) b.click(); } if (f && f.isConnected && f !== document.activeElement) f.focus({ preventScroll: true }); }
	function sheet() { return K.$('.sht-stand > .sht.s-sh') || K.$('.sht-stand > .sht'); }
	function lay() { var s = sheet(); return s && s.parentNode; }
	function settle(q) { var n = 0; (function wait() { var b = K.$$(q).filter(function (x) { return x.getClientRects().length; })[0]; if (b) b.focus({ preventScroll: true }); else if (n++ < 20) setTimeout(wait, 30); })(); }

	hook(S3.w); var make = U.world; U.world = function (o) { var x = make(o); hook(x); mist.forget(); lab = null; return x; };
	var ask = window.Ask({
		page: 'assets', ask: 'Find an asset', one: 'asset', many: 'assets', kinds: 'The five kinds', sorts: 'What is in them', ground: 'Every island', types: types, recs: recs, stage: stage, sheet: sheet,
		words: function (n, t) { U.words(n, t); return n; }, hidden: function () { return U.hidden; }, sum: sum, say: U.say,
		open: function () { was = { level: w.level, front: w.front, rec: w.level === 2 ? (K.$('.s-hd.is-rec') ? w.thing : null) : null, tall: sheet() ? sheet().dataset.at : null }; if (was.rec && typeof was.rec === 'object') was.rec = was.rec.record || was.rec.id; if (status) status.setAttribute('aria-live', 'off'); },
		answer: answer, point: point,
		close: function () { var x = was || {}; tidy(); if (x.rec && base[x.rec]) S3.near(x.rec); else { w.near(x.front || w.front); } plain(); },
		type: function (id) { if (!G[id]) return false; /* a sort within a kind has no place of its own on this page: the picture goes near, with only those clear, and the list stands in the search */ tidy(); w.near(id); plain(); }, arrive: function (id) { if (ask.phone) { S3.to('half'); var h = K.$('.s-hd .nm'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } else settle('[data-host="pick"] [data-kind="' + id + '"]'); },
		rec: function (id) { tidy(); S3.near(B[id]); settle('.s-open[data-open]'); },
		spot: function (x) { var a = w.at(x.base || x.id), b = a && a.box, h = host.getBoundingClientRect(); return b && a.seen !== false ? { x: h.left + (b.l + b.r) / 2, y: h.top + (b.t + b.b) / 2, h: b.b - b.t } : null; },
		stage0: function () { return K.scroller ? K.scroller.getBoundingClientRect().top : 0; }, half: function () { var s = sheet(), l = lay(), S1 = l.clientHeight, gap = s.offsetTop; return gap + (S1 - gap) - Math.min(S1 - gap - 90, Math.round(S1 * 0.5)); }, bar: function () { var l = lay(); return parseFloat(getComputedStyle(l.firstElementChild || l).getPropertyValue('--clear')) || parseFloat(l.style.getPropertyValue('--clear')) || 0; },
		raise: function () { S3.to('half'); }, room: function (px) { room = px; if (px != null && ask && ask.on && w) real(pads(), K.reduced() ? 0 : 340); }, lower: function () { if (was && was.tall && was.tall !== 'half') S3.to(was.tall); }
	});
	window.Q2 = ask;

	/* a press on one of the five, while he searches, is a choice */
	pick.addEventListener('click', function (e) { var t = e.target.closest('[data-kind]'); if (!ask.on || !t) return; e.preventDefault(); e.stopPropagation(); ask.pick(t.dataset.kind); }, true);
	/* one search on the page: the card's own way to "Find one of 30" is the list of them now, and its field is not needed */
	if (!ask.gone) { root.classList.add('q-one'); var fix = function () { K.$$('.s-bd .s-all').forEach(function (b) { b.childNodes.forEach(function (n) { if (n.nodeType !== 3) return; var t = n.data; if (t.indexOf('Find one of ') === 0) n.data = 'See all ' + t.slice(12); else if (t === 'Search and filter') n.data = 'Filter'; }); }); }; new MutationObserver(fix).observe(stage, { childList: true, subtree: true }); var sb = K.$('.s-bd'); if (sb) new MutationObserver(fix).observe(sb, { childList: true, subtree: true }); fix(); }
	U.eye(function () { recs.forEach(function (r) { r.fig = U.fig(gbp(base[r.base])); }); ask.again(); }); K.onPlay(function () { if (ask.on) ask.close({ stay: true }); ask.mount(); });
	var lit = dark(), lamp = new MutationObserver(function () { if (lit === dark()) return; lit = dark(); mist.ink(); if (mist.m > 0.004) mist.draw(); ask.again(); }); lamp.observe(root, { attributes: true, attributeFilter: ['class'] });
	/* the page's own room for the picture, asked for once more now that it can be heard */
	dispatchEvent(new Event('resize'));
})();
