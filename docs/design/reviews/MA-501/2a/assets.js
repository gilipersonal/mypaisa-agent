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
	function form(r) {
		var id = r.id, has = function (p) { return id.indexOf(p) === 0; };
		if (has('fixed_deposit') || id === 'sbi_fd') return [['fd', 'fds', 'td', 'tds', 'fixed term deposits'], 'Fixed deposit'];
		if (has('mis_')) return [['monthly income scheme', 'post office'], 'Monthly income']; if (has('endowment') || has('lic') || has('ulip')) return [['life insurance policy policies endowment lic'], 'Life policy'];
		if (has('share_') && id !== 'share_1') return [['shares stocks equity equities'], 'Shares']; if (r.kind === 'investments' && id !== 'share_1' && id !== 'infosys') return [['funds mutual mf etf tracker'], 'Fund'];
		if (r.kind === 'cash') return [['bank account accounts current savings'], '']; if (id === 'nps_1') return [['national pension system'], 'National pension']; if (id === 'ppf') return [['public provident fund'], 'Provident fund']; return null;
	}
	function facts(r) {
		var f = [], t = r.tags, w = t.when || '', d = r.when, m;
		MEM.forEach(function (p) { if (r.about.indexOf(p.label) !== 0 && both(r) && joint[p.label + r.kind]) f.push({ words: [p.label], why: 'May be part ' + p.label + '\u2019s' }); }); f.push({ words: [r.about] }); if (both(r)) f.push({ words: ['joint shared both'] });
		f.push(r.fig.currency === 'GBP' ? { words: ['uk britain british pounds gbp'], why: r.about.indexOf('UK') >= 0 ? '' : 'In the UK' } : { words: ['india indian rupees inr abroad'], why: r.about.indexOf('India') >= 0 ? '' : 'In India' });
		if (d) { m = MON[+d.slice(5, 7) - 1]; f.push({ words: [d.slice(0, 4), m, 'matures maturing maturity ends ending pays due'], why: (t.liquidity === 'locked_in' ? 'Locked until ' : 'Matures ') + m[0].toUpperCase() + m.slice(1, 3) + ' ' + d.slice(0, 4) }); }
		else if (/^until \d+$/.test(w)) f.push({ words: [w.slice(6), 'opens retire'], why: 'Opens at ' + w.slice(6) });
		f.push({ liquid: { words: ['liquid ready today spend'], why: 'Ready today' }, marketable: { words: ['can sell sold liquid marketable'], why: 'Can be sold' }, fixed_term: { words: ['fixed term'], why: 'Fixed term' }, locked_in: { words: ['locked'], why: d ? 'Locked until ' + MON[+d.slice(5, 7) - 1].slice(0, 3).replace(/^./, function (c) { return c.toUpperCase(); }) + ' ' + d.slice(0, 4) : /^until/.test(w) ? 'Locked ' + w : 'Locked, no date' }, illiquid: { words: ['locked illiquid'], why: 'Locked, months to sell' } }[t.liquidity]);
		var x = form(r); if (x) f.push({ words: x[0], why: r.name.toLowerCase().indexOf(x[1].toLowerCase()) >= 0 ? '' : x[1] }); return f;
	}
	var SAY = {
		property: { words: ['properties house houses home homes flat flats real estate building'], own: ['house houses home homes real estate'] }, pensions: { words: ['pension retirement sipp nps'], own: ['retirement'] },
		investments: { words: ['shares stocks funds mutual equity isa etf'], own: [] }, deposits: { words: ['fd fds td tds fixed term deposit mis ppf policy policies'], own: [] }, cash: { words: ['money bank savings account accounts'], own: ['money'] }
	};

	/* a record's own small drawing, as the page's list has it (no hook: the page keeps its own to itself) */
	function P(c, d) { return sv('path', { 'class': c, d: d }); }
	function mark(r) {
		var p = r.pic || {}, k, i = G[r.kind].rows.indexOf(r), up;
		if (r.kind === 'property') k = p.kind === 'floors' ? [P('b', 'M7 13h12v13H7z'), P('a', 'M7 13h12M7 17.400h12M7 21.800h12M7 26h12M7 9v17M13 9v17M19 9v17'), P('a', 'M24 27V5M9 6.500h19M24 5l-5 1.500M27 6.500V11')] : /^Home/.test(r.name) ? [P('f', 'M8 15h16v12H8z'), P('g', 'M4.500 16 16 5.500 27.500 16z'), P('c', 'M13.500 20h5v7h-5z'), P('g', 'M21 6h3v6l-3-2.600z')] : i % 2 ? [P('f', 'M8 7h16v20H8z'), P('g', 'M6.500 5h19v3h-19z'), P('c', 'M11 11h3.500v4H11zM17.500 11H21v4h-3.500zM11 18h3.500v4H11zM17.500 18H21v4h-3.500z')] : [P('f', 'M6 12h20v15H6z'), P('g', 'M4.500 12 9 6h14l4.500 6z'), P('c', 'M9 27v-7a3 3 0 0 1 6 0v7zM17 27v-7a3 3 0 0 1 6 0v7z')];
		else if (r.kind === 'pensions') k = [P('f', 'M12 27 13.500 12h5L20 27z'), P('g', 'M12.800 20 13.200 16h5.600l.4 4z'), P('g', 'M11.500 9.500h9V12h-9zM13 6l3-3 3 3z'), P('l', 'M13.500 6h5v3.500h-5z'), P('a', 'M22 7.500 28 5M22 9.500l6 2')];
		else if (r.kind === 'investments') k = [P('g', 'M14.700 18h2.600v9h-2.600z'), P('b', 'M16 3l7 3.500 3 6-2.500 6L16 21l-7.500-2.500L6 12.500l3-6z')];
		else if (r.kind === 'deposits') { up = U.hidden || p.share == null ? null : Math.max(0, Math.min(1, p.share)); k = [P('b', 'M8 10h16v14a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z')]; if (up != null) k.push(sv('rect', { 'class': 'f', x: 8, y: (10 + 17 * (1 - up)).toFixed(1), width: 16, height: (17 * up).toFixed(1), rx: up > 0.9 ? 1 : 0 })); k.push(P('g', 'M6.500 5.500h19V10h-19z')); if (r.tags.liquidity === 'locked_in') k.push(P('c', 'M12 16h8v6.500h-8z'), P('d', 'M13.800 16v-1.800a2.200 2.200 0 0 1 4.400 0V16')); }
		else k = [P('b', 'M4 15h24c0 7-5 11-12 11S4 22 4 15z'), P('f', 'M5.500 18q2.600-2 5.250 0t5.250 0 5.250 0 5.250 0C25.500 23 21.500 26 16 26S6.500 23 5.500 18z'), P('f', 'M16 4c2.600 3.200 3.600 4.800 3.600 6.300a3.600 3.600 0 0 1-7.200 0C12.400 8.800 13.400 7.200 16 4z')];
		return el('span', 'mk tile i-k ' + U.tone(r.kind), sv('svg', { width: 34, height: 34, viewBox: '0 0 32 32', 'aria-hidden': 'true' }, k));
	}

	var recs = all.map(function (r) { var n = G[r.kind].noun.one; return { id: r.id, base: r.id, type: r.kind, tag: n[0].toUpperCase() + n.slice(1).replace(' account', ''), name: r.name, who: r.about, fig: U.fig(gbp(r)), n: U.worth(r), facts: facts(r), tile: function () { return mark(r); } }; });
	/* #many and #few: this list made longer and shorter; the picture keeps the records it has */
	if (trial) recs = trial < 5 ? recs.slice(0, trial) : recs.concat(recs, recs).slice(0, trial).map(function (r, i) { var c = Object.assign({}, r); if (i >= all.length) { c.id += '_x' + i; c.name += ', ' + (1 + Math.floor(i / all.length)); } return c; });
	var B = {}; recs.forEach(function (r) { B[r.id] = r.base; });
	var types = order.map(function (id) { var g = G[id], n = recs.filter(function (r) { return r.type === id; }).length; return { id: id, name: g.name, count: n, noun: n === 1 ? g.noun.one : g.noun.many, fig: trial ? U.fig({ amount: Math.round(recs.filter(function (r) { return r.type === id; }).reduce(function (s, r) { return s + r.n; }, 0)), currency: A.currency }) : U.fig(g.total), n: +g.total.amount, words: SAY[id] ? SAY[id].words : [], own: SAY[id] ? SAY[id].own : [], tile: function () { return U.isle(id, 46); } }; });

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
	function some(k) { var seen = {}; return now.recs.filter(function (r) { if (r.type !== k || seen[r.base]) return false; seen[r.base] = true; return true; }); }

	/* where the picture should be for this answer: all of it on one island is worth going near; anything else is the ring, with the island that holds most in front */
	function plan(a) { var ks = order.filter(function (k) { return a.by[k]; }); if (!a.typed || !ks.length) return { kind: null, near: false }; ks.sort(function (x, y) { return a.by[y] - a.by[x]; }); if (aim && G[aim.type || aim.id] && a.by[aim.type || aim.id]) return { kind: aim.type || aim.id, near: ks.length === 1 }; return { kind: ks[0], near: ks.length === 1 }; }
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
	function point(x) { if (!now) return; aim = x.key && (x.key[0] === 't' || x.key[0] === 'r') ? x : null; goal = now.typed ? plan(now) : { kind: aim ? aim.type || aim.id : null, near: false }; plates(); clearTimeout(timer); timer = setTimeout(function () { if (ask.on) look(420); }, 60); }

	/* ================= in, and out again ================= */
	function tidy() { clearTimeout(timer); w.light(null); w.part(null, 240); w.month({ lift: {} }, 240); if (lab) { lab.free(); lab = null; } mist.set(0, {}, 260); uncount(); if (status) status.removeAttribute('aria-live'); now = aim = goal = null; room = null; if (last) real(last, 420); }
	/* its own names again (no hook: the page sets them only when what is in front has changed, so its filter is put on and taken off, in one frame) */
	function plain() { var r = G[w.front] && G[w.front].rows[0], q = r && '[data-soon="' + soon(r) + '"]', f = document.activeElement; if (!q) return; for (var i = 0; i < 2; i++) { var b = K.$(q); if (b) b.click(); } if (f && f.isConnected && f !== document.activeElement) f.focus({ preventScroll: true }); }
	function sheet() { return K.$('.sht-stand > .sht.s-sh') || K.$('.sht-stand > .sht'); }
	function lay() { var s = sheet(); return s && s.parentNode; }
	function settle(q) { var n = 0; (function wait() { var b = K.$$(q).filter(function (x) { return x.getClientRects().length; })[0]; if (b) b.focus({ preventScroll: true }); else if (n++ < 20) setTimeout(wait, 30); })(); }

	hook(S3.w); var make = U.world; U.world = function (o) { var x = make(o); hook(x); mist.forget(); lab = null; return x; };
	var ask = window.Ask({
		page: 'assets', ask: 'Find an asset', one: 'asset', many: 'assets', kinds: 'The five kinds', ground: 'Every island', types: types, recs: recs, stage: stage, sheet: sheet,
		words: function (n, t) { U.words(n, t); return n; }, hidden: function () { return U.hidden; }, sum: sum, say: U.say,
		open: function () { was = { level: w.level, front: w.front, rec: w.level === 2 ? (K.$('.s-hd.is-rec') ? w.thing : null) : null, tall: sheet() ? sheet().dataset.at : null }; if (was.rec && typeof was.rec === 'object') was.rec = was.rec.record || was.rec.id; if (status) status.setAttribute('aria-live', 'off'); },
		answer: answer, point: point,
		close: function () { var x = was || {}; tidy(); if (x.rec && base[x.rec]) S3.near(x.rec); else { w.near(x.front || w.front); } plain(); },
		type: function (id) { tidy(); w.near(id); plain(); }, arrive: function (id) { if (ask.phone) { S3.to('half'); var h = K.$('.s-hd .nm'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } else settle('[data-host="pick"] [data-kind="' + id + '"]'); },
		rec: function (id) { tidy(); S3.near(B[id]); settle('.s-open[data-open]'); },
		stage0: function () { return K.scroller ? K.scroller.getBoundingClientRect().top : 0; }, half: function () { var s = sheet(), l = lay(), S1 = l.clientHeight, gap = s.offsetTop; return gap + (S1 - gap) - Math.min(S1 - gap - 90, Math.round(S1 * 0.5)); }, bar: function () { var l = lay(); return parseFloat(getComputedStyle(l.firstElementChild || l).getPropertyValue('--clear')) || parseFloat(l.style.getPropertyValue('--clear')) || 0; },
		raise: function () { S3.to('half'); }, room: function (px) { room = px; if (px != null && ask && ask.on && w) real(pads(), K.reduced() ? 0 : 340); }, lower: function () { if (was && was.tall && was.tall !== 'half') S3.to(was.tall); }
	});
	window.Q2 = ask;

	/* a press on one of the five, while he searches, is a choice */
	pick.addEventListener('click', function (e) { var t = e.target.closest('[data-kind]'); if (!ask.on || !t) return; e.preventDefault(); e.stopPropagation(); ask.pick(t.dataset.kind); }, true);
	/* one search on the page: the card's own way to "Find one of 30" is the list of them now, and its field is not needed */
	if (!ask.gone) { root.classList.add('q-one'); var fix = function () { K.$$('.s-bd .s-all').forEach(function (b) { b.childNodes.forEach(function (n) { if (n.nodeType !== 3) return; var t = n.data; if (t.indexOf('Find one of ') === 0) n.data = 'See all ' + t.slice(12); else if (t === 'Search and filter') n.data = 'Filter'; }); }); }; new MutationObserver(fix).observe(stage, { childList: true, subtree: true }); var sb = K.$('.s-bd'); if (sb) new MutationObserver(fix).observe(sb, { childList: true, subtree: true }); fix(); }
	U.eye(function () { recs.forEach(function (r) { r.fig = U.fig(gbp(base[r.base])); }); ask.again(); }); K.onPlay(function () { if (ask.on) ask.close({ stay: true }); ask.mount(); });
	var lamp = new MutationObserver(function () { mist.ink(); if (mist.m > 0.004) mist.draw(); }); lamp.observe(root, { attributes: true, attributeFilter: ['class'] });
	/* the page's own room for the picture, asked for once more now that it can be heard */
	dispatchEvent(new Event('resize'));
})();
