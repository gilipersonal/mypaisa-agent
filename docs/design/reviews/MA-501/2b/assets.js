/* MA-501, option 2b on Assets: the records as Find reads them, their pictures, and the way from an answer to the picture.
   The pictures are MA-503's, one for each type of record: small and flat in a row, large and in 3D on an island of its own (Things.isle) on a card. The five tiles carry the page's own whole islands, copied as the world builds them with window.Models.
   One small renderer draws them all, still, while nobody is waiting; with no 3D their flat twins stand in. */
(function () {
	'use strict';
	var HERE = (document.currentScript && document.currentScript.src) || location.href, K = window.K, U = window.U, S3 = window.S3, Find = window.Find, KINDS = ['property', 'pensions', 'investments', 'deposits', 'cash'], NOW = K.all.today || '2026-12-02', trial = (location.hash.match(/many|few/) || [''])[0];

	/* ================= the pictures ================= */
	/* what is drawn: { k } a kind's whole island, or { k, type, country, form } one type's thing on an island of its own, in the kind's colour */
	var Pics = (function () {
		var got = {}, T = null, ren = null, cam = null, scene = null, lamp = null, lampOf = null, SIDE = 720, holders = [], line = [], busy = 0, flat = K.flat(), kept = {}, soon = [], most = {};
		KINDS.forEach(function (k) { var was = window.Models && window.Models[k]; if (was) window.Models[k] = function (S, o) { var out = was(S, o); try { var all = out.node.clone(true); all.position.set(0, 0, 0); all.rotation.set(0, 0, 0); all.scale.set(1, 1, 1); got[k] = { S: S, all: all, tone: o.tone }; kept = {}; clearTimeout(got.t); got.t = setTimeout(again, 60); } catch (e) { if (window.console) console.warn('Find: no picture of ' + k, e); } return out; }; });
		if (!flat) import(new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href).then(function (m) { T = m; ren = new T.WebGLRenderer({ antialias: true, alpha: true }); ren.setPixelRatio(1); ren.setSize(SIDE, SIDE, false); ren.setClearColor(0, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; cam = new T.PerspectiveCamera(20, 1, 1, 200); scene = new T.Scene(); again(); }).catch(function () { flat = true; again(); });
		function name(q, n) { return [q.k, q.type || '', q.country || '', q.form || '', n].join('|'); }
		function edges(node, b) { var v = new T.Vector3(); node.traverse(function (m) { var p = m.geometry && m.geometry.attributes.position; if (p) for (var i = 0; i < p.count; i += 2) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).project(cam); b[0] = Math.min(b[0], v.x); b[1] = Math.max(b[1], v.x); b[2] = Math.min(b[2], v.y); b[3] = Math.max(b[3], v.y); } }); return b; }
		/* fills its square. box: where the thing itself stands in it, in shares */
		function draw(q, n) {
			var G = got[q.k], key = name(q, n); if (kept[key]) return kept[key]; if (!G || !ren) return null; var hold = new T.Group(), c = document.createElement('canvas'), what, top = 0, turn = 0; c.width = c.height = n;
			if (q.type) { var I = window.Things.isle(G.S, q.type, { country: q.country, form: q.form, tone: window.Things.tone(q.type) }); what = I.node.children[1]; hold.add(I.node); top = I.top; turn = -0.36; } else { what = G.all.clone(true); hold.add(what); }
			if (lampOf !== G.S) { scene.clear(); lamp = G.S.light(scene, 6); lampOf = G.S; } scene.add(hold); var at = { x: 0, y: top * 0.4, z: 0 }; lamp.set(0.25, at);
			var d = 40, P = q.type ? 0.26 : 0.32, L = lamp.sun.shadow.camera; L.left = L.bottom = -6; L.right = L.top = 6; L.updateProjectionMatrix();
			cam.position.set(at.x + Math.sin(turn) * Math.cos(P) * d, at.y + Math.sin(P) * d, at.z + Math.cos(turn) * Math.cos(P) * d); cam.near = d * 0.4; cam.far = d * 2; cam.lookAt(at.x, at.y, at.z); cam.clearViewOffset(); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); hold.updateMatrixWorld(true);
			var w = edges(what, [9, -9, 9, -9]), b = q.type ? edges(hold, w.slice()) : w, s = Math.max(b[1] - b[0], b[3] - b[2]) * 1.03, x0 = (b[0] + b[1]) / 2 - s / 2, y1 = (b[2] + b[3]) / 2 + s / 2; cam.setViewOffset(1000, 1000, (x0 + 1) * 500, (1 - y1) * 500, s * 500, s * 500);
			ren.render(scene, cam); var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(ren.domElement, 0, 0, SIDE, SIDE, 0, 0, n, n); scene.remove(hold); if (q.type) what.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); c.box = { l: (w[0] - x0) / s, r: (w[1] - x0) / s, t: (y1 - w[3]) / s, b: (y1 - w[2]) / s }; return (kept[key] = c);
		}
		function side(px) { return Math.round(px * Math.min(2, window.devicePixelRatio || 1)); }
		function copy(c) { var m = document.createElement('canvas'); m.width = m.height = c.width; m.getContext('2d').drawImage(c, 0, 0); m.box = c.box; return m; }
		function fill(h) {
			var q = h._q, c = flat ? null : draw(q, side(q.px)); if (!c && !flat) return false; while (h.firstChild) h.firstChild.remove(); 
			h.appendChild(c ? copy(c) : Find.island(q.type ? [q] : most[q.k], window.Things.tone((q.type ? q : most[q.k][0]).type))); return true;
		}
		function work() { busy = 0; var t = performance.now(); while (line.length && performance.now() - t < 7) fill(line.shift()); if (line.length) busy = requestAnimationFrame(work); }
		var spent = 0, frame = 0;
		/* what has been drawn is there at once; the rest is drawn a few milliseconds a frame, so a letter never waits for a picture */
		function put(h, q, px, tone) {
			h._q = Object.assign({ px: px, tone: tone }, q); if (holders.indexOf(h) < 0) holders.push(h); if (!frame) frame = requestAnimationFrame(function () { frame = spent = 0; }); var t = performance.now(), ready = flat || kept[name(q, side(px))]; if ((ready || spent < 6) && fill(h)) { spent += performance.now() - t; return; }
			if (line.indexOf(h) < 0) line.push(h); if (!busy) busy = requestAnimationFrame(work);
		}
		/* the world was built again (night, or hidden amounts): every picture is drawn again; and those not asked for yet are drawn while nobody is waiting */
		function again() { if (!flat && (!ren || KINDS.some(function (k) { return !got[k]; }))) return; line = holders.filter(function (h) { return h._q; }); if (line.length && !busy) busy = requestAnimationFrame(work); if (!flat) idle(); }
		function idle() { var wide = window.Sheet.wide(), ahead = KINDS.map(function (k) { return [{ k: k }, wide ? 220 : 150]; }).concat(soon.map(function (q) { return [q, wide ? 300 : 150]; })), ask = window.requestIdleCallback || function (f) { return setTimeout(function () { f({ timeRemaining: function () { return 6; } }); }, 60); }; idle.n = (idle.n || 0) + 1; var me = idle.n; ask(function go(d) { if (me !== idle.n) return; while (ahead.length && d.timeRemaining() > 4) { var a = ahead.shift(); draw(a[0], side(a[1])); if (d.timeRemaining() < 5) break; } if (ahead.length) ask(go); }); }
		return { put: put, big: function (q) { var c = flat ? null : draw(q, window.Sheet.wide() ? 720 : 560); return c && copy(c); }, flat: function () { return flat; }, soon: function (l, m) { soon = l; most = m; } };
	})();

	/* ================= the records, as they are looked for ================= */
	/* the words people use for a type: words find the type and each of its records, narrow finds the type and only the records that are it; nearby is offered when nothing is found */
	var TYPES = [
		{ id: 'property', name: 'Property', one: 'home', many: 'homes', words: ['property', 'house', 'home', 'real estate'], nearby: ['land', 'plot'] },
		{ id: 'deposits', name: 'Deposits', one: 'deposit', many: 'deposits', words: ['deposit'], nearby: ['bond', 'certificate'] },
		{ id: 'pensions', name: 'Pensions', one: 'pension', many: 'pensions', words: ['pension', 'retirement'], nearby: ['annuity'] },
		{ id: 'investments', name: 'Investments', one: 'investment', many: 'investments', words: ['investment'], nearby: ['crypto', 'gold'] },
		{ id: 'cash', name: 'Cash', one: 'account', many: 'accounts', words: ['cash', 'bank account'], nearby: ['money'] }
	], SUBS = [ /* the finer types: each has a picture of its own (MA-503). A picture's word is here only where people do say it: a passbook, a wallet */
		['house', 'property', 'Houses', 'House', 'house', 'houses', ['detached', 'terrace', 'semi']], ['flat', 'property', 'Flats', 'Flat', 'flat', 'flats', ['apartment']], ['villa', 'property', 'Villas', 'Villa', 'villa', 'villas', ['bungalow']], ['plot', 'property', 'Land', 'Land', 'plot', 'plots', ['land', 'plot']], ['building', 'property', 'Being built', 'Being built', 'home being built', 'homes being built', ['building', 'construction']],
		['workplace_pension', 'pensions', 'Workplace pensions', 'Workplace pension', 'pension', 'pensions', ['work', 'employer', 'company']], ['sipp', 'pensions', 'SIPPs', 'SIPP', 'pension', 'pensions', ['personal', 'self invested']], ['nps', 'pensions', 'NPS', 'NPS', 'pension', 'pensions', ['national']],
		['share', 'investments', 'Shares', 'Share', 'holding', 'holdings', ['stock', 'equity']], ['mutual_fund', 'investments', 'Mutual funds', 'Mutual fund', 'fund', 'funds', ['fund', 'sip']], ['oeic', 'investments', 'UK funds', 'UK fund', 'fund', 'funds', ['fund', 'oeic', 'unit trust']], ['etf', 'investments', 'ETFs', 'ETF', 'ETF', 'ETFs', ['tracker', 'exchange traded']], ['commodity', 'investments', 'Metals', 'Silver', 'holding', 'holdings', ['metal', 'bullion', 'commodity']], ['investment_account', 'investments', 'Investment accounts', 'Investment account', 'account', 'accounts', ['brokerage']],
		['fixed_deposit', 'deposits', 'Fixed deposits', 'Fixed deposit', 'deposit', 'deposits', ['fd', 'td', 'term deposit']], ['fixed_saver', 'deposits', 'Fixed savers', 'Fixed saver', 'saver', 'savers', ['fixed rate']], ['mis', 'deposits', 'Monthly income', 'Monthly income', 'scheme', 'schemes', ['mis', 'scheme']], ['kvp', 'deposits', 'KVP', 'KVP', 'certificate', 'certificates', ['kisan vikas patra']], ['ppf', 'deposits', 'PPF', 'PPF', 'account', 'accounts', ['provident', 'passbook'], ['fund', 'public']], ['life_policy', 'deposits', 'Life policies', 'Life policy', 'policy', 'policies', ['insurance', 'endowment']], ['ulip', 'deposits', 'ULIPs', 'ULIP', 'policy', 'policies', ['insurance', 'unit linked']], ['rent_deposit', 'deposits', 'Rent deposits', 'Rent deposit', 'deposit', 'deposits', ['tenancy', 'rental']],
		['savings_account', 'cash', 'Savings accounts', 'Savings account', 'account', 'accounts', ['saving', 'passbook']], ['cash', 'cash', 'Cash pots', 'Cash pot', 'pot', 'pots', ['pot', 'wallet']]
	].map(function (q) { return { id: q[0], of: q[1], name: q[2], each: q[3], one: q[4], many: q[5], words: q[6], also: q[7] }; }), TAG = { now: 'Liquid now', sell: 'Can be sold', term: 'Fixed term', lock: 'Locked' }, WHO = { Akash: 1, Mashu: 1, Mani: 1, Joint: 1 };
	var kinds = {}; U.kinds().forEach(function (k) { kinds[k.id] = k; }); TYPES.forEach(function (t) { t.tone = (kinds[t.id] || {}).tone; t.total = trial || !kinds[t.id] ? null : kinds[t.id].total; }); TYPES = TYPES.filter(function (t) { return kinds[t.id]; }).sort(function (a, b) { return kinds[b.id].total - kinds[a.id].total; });

	/* who holds it: what follows the name's dot when it is not a person, else what other names begin with */
	var all = [], held = {}, begins = {}; K.all.assets.groups.forEach(function (g) { g.rows.forEach(function (r) { var p = r.name.split(' \u00b7 '), t = p.length > 1 ? p[p.length - 1] : '', ab = r.about.split(' \u00b7 '); all.push([g.id, r, t, ab]); if (t && !WHO[t]) held[t] = 1; else if (g.id === 'deposits') { var two = r.name.split(' ').slice(0, 2).join(' '); begins[two] = (begins[two] || 0) + 1; } }); }); Object.keys(begins).forEach(function (b) { if (begins[b] > 2) held[b] = 1; });
	var rows = all.map(function (x) {
		var k = x[0], r = x[1], tail = x[2], ab = x[3], name = tail ? r.name.slice(0, -tail.length - 3) : r.name, who = WHO[ab[0]] ? ab[0] : WHO[tail] ? tail : '', holder = tail && !WHO[tail] ? tail : ab[2] || (k === 'investments' ? '' : Object.keys(held).filter(function (h) { return name.indexOf(h + ' ') === 0; })[0]) || '';
		var where = ab.indexOf('India') >= 0 ? 'India' : ab.indexOf('UK') >= 0 ? 'UK' : r.fig.currency === 'INR' ? 'India' : 'UK', wrap = ab.filter(function (w) { return w === 'ISA' || w === 'GIA'; })[0] || '', q = r.tags.liquidity, on = r.when || '', y = on ? +on.slice(0, 4) : 0, m = on ? +on.slice(5, 7) - 1 : null, hand = /handover (\d{4})/.exec(r.about), date = y ? Find.month(y, m) : '';
		if (hand) { y = +hand[1]; m = null; on = hand[1] + '-12'; } var ends = date ? 'Matures ' + date : hand ? 'Handover ' + hand[1] : '', tags = [], extra = [], low = r.name.toLowerCase();
		if (q === 'liquid') tags.push({ id: 'now', words: 'liquid now instant', say: 'Liquid now' }); if (q === 'marketable') tags.push({ id: 'now', words: 'liquid now', say: 'Liquid now' }, { id: 'sell', words: 'sell sold marketable', say: 'Can be sold' }); if (q === 'fixed_term') tags.push({ id: 'term', words: 'fixed term', say: 'Fixed term' }); if (q === 'locked_in') tags.push({ id: 'lock', words: 'locked', say: r.tags.when === 'no date' ? 'Locked, no date on record' : 'Locked ' + r.tags.when }); if (q === 'illiquid') tags.push({ id: 'lock', words: 'locked illiquid slow', say: 'Slow to sell' });
		var P = r.fig.currency === 'GBP' ? r.fig : r.alt || r.fig;
		/* a type the picture's own list has under another kind (a fund whose name reads as PPF) is told by this one */
		var known = (window.TYPES && window.TYPES.get(r.id)) || {}, sub = SUBS.some(function (t) { return t.id === known.type && t.of === k; }) ? known.type : k === 'investments' ? (/fund/.test(low) ? 'mutual_fund' : 'share') : '', form = /silver/.test(low) ? 'silver' : undefined;
		return { id: r.id, of: r.id, type: k, sub: sub, country: known.country, form: form, name: name, held: holder, who: who, where: where, line: wrap, year: y, month: m, on: on, ends: ends, state: tags.length ? tags[tags.length - 1].say : '', tags: tags, extra: extra, worth: +P.amount, say: U.fig(P), facts: [['Whose', [who || 'Not on record', where].join(', ')], date ? ['Matures', date] : hand ? ['Handover', hand[1]] : q === 'locked_in' ? ['Locked', r.tags.when] : q === 'illiquid' ? ['To sell', 'Slow'] : q === 'marketable' ? ['Can be sold', 'Any day'] : ['Can be used', 'Now']] };
	});
	/* the design's own trials: 4 records, or 200 made of copies that lead to the record they were made from */
	if (trial === 'few') rows = rows.filter(function (r) { return ['home', 'ppf'].indexOf(r.id) >= 0 || r.name === 'TCS' || r.name === 'Harbour pot'; }); if (trial === 'many') for (var i = 0, n = rows.length; rows.length < 200; i++) { var c = Object.assign({}, rows[i % n]); c.id += '_x' + i; c.name += ' ' + (i < n ? 2 : 3); rows.push(c); } if (rows.length <= 5) return;

	SUBS = SUBS.filter(function (t) { return rows.some(function (r) { return r.sub === t.id; }); });
	/* what a type is drawn from: its own thing, standing where its records do when they are all in one country */
	var drawn = {}; SUBS.forEach(function (t) { var l = rows.filter(function (r) { return r.sub === t.id; }); t.tone = (kinds[t.of] || {}).tone; drawn[t.id] = { k: t.of, type: t.id, country: l.every(function (r) { return r.country === l[0].country; }) ? l[0].country : undefined, form: l[0].form }; });
	function art(item) { var t = item.type, r = item.row; return r ? (r.sub ? { k: r.type, type: r.sub, country: r.country, form: r.form } : { k: r.type }) : t.f === 'sub' ? drawn[t.id] : { k: t.id }; }
	/* with no 3D a kind's tile shows its first three finer types: always the same ones, so that they say nothing of the amounts */
	var most = {}; TYPES.forEach(function (t) { most[t.id] = SUBS.filter(function (k) { return k.of === t.id && rows.some(function (r) { return r.sub === k.id; }); }).slice(0, 3).map(function (k) { return drawn[k.id]; }); });
	Pics.soon(SUBS.map(function (t) { return drawn[t.id]; }), most);
	var stage = U.host('stage'), world = U.host('world'), year = +NOW.slice(0, 4);
	function current() { var t = K.$('[aria-selected="true"]', U.host('pick')); return t && t.dataset.kind; }
	/* from the picture's own px to the screen's, whatever the screen is doing meanwhile */
	function onScreen(b, box) { var h = world.getBoundingClientRect(), k = h.width / (world.clientWidth || 1), s = (b.b - b.t) / (box.b - box.t); return { x: h.left + k * ((b.l + b.r) / 2 - s * (box.l + box.r) / 2), y: h.top + k * (b.b - s * box.b), w: k * s }; }
	function open_() { var a = K.$('[data-open]', stage) || K.$('.s-sh [data-open]'); return a; }

	window.Finder = Find({
		page: 'assets', year: year, one: 'asset', many: 'assets', hint: 'Find an asset, a type, a bank, a year', brief: 'Find an asset, type, bank or year', see: 'See it on the picture', types: TYPES, subs: SUBS, rows: rows, stage: stage,
		facets: [
			{ id: 'type', narrow: true, of: function (r) { return r.type; }, name: function (v) { return kinds[v].label; } },
			{ id: 'sub', narrow: true, of: function (r) { return r.sub; }, name: function (v) { var t = SUBS.filter(function (x) { return x.id === v; })[0]; return t ? t.count === 1 ? t.each : t.name : ''; } },
			{ id: 'year', title: 'When it ends', narrow: true, order: 'up', of: function (r) { return r.year ? String(r.year) : ''; }, name: function (v) { return +v === year ? 'This year' : v; } },
			{ id: 'tag', title: 'How soon', order: ['now', 'sell', 'term', 'lock'], of: function (r) { return r.tags.map(function (t) { return t.id; }); }, name: function (v) { return TAG[v]; } },
			{ id: 'who', title: 'Whose', narrow: true, of: function (r) { return r.who; }, name: function (v) { return v; } },
			{ id: 'where', title: 'Where', narrow: true, of: function (r) { return r.where; }, name: function (v) { return v; } },
			{ id: 'held', title: 'Who holds it', least: 2, of: function (r) { return r.held; }, name: function (v) { return v; } }
		],
		/* what is not an asset may be a debt: the way there is offered, not guessed at */
		over: function (q) { return q.some(function (w) { return ['mortgage', 'loan', 'debt', 'emi', 'owe', 'borrow', 'credit'].indexOf(w) >= 0; }) ? { say: 'Loans and cards are on Debts.', go: 'Look on Debts', href: '2b-debts-' + K.device + '.html#' + (document.documentElement.classList.contains('t-dark') ? 'dark' : 'light') } : null; },
		words: U.words, plain: U.plain, say: U.say, eye: U.eye, hidden: function () { return U.hidden; }, ask: function () { var a = K.$('[data-testid="mp.page.ask"]') || K.$('.askp'); if (a) a.click(); },
		paint: function (n, t) { ['c1', 'c2', 'c3', 'c4', 'c5'].forEach(function (c) { n.classList.toggle('k-' + c, c === t.tone); }); n.classList.add('i-k'); },
		pic: function (h, item, px) {
			var q = art(item); if (px > 100 || !q.type) return Pics.put(h, q, px, kinds[q.k].tone); while (h.firstChild) h.firstChild.remove(); h.appendChild(Find.small(q.type, q));
		},
		small: function (v) { return Find.small(v, drawn[v]); },
		copy: function (h, item) { var q = art(item); if (Pics.flat()) { var s = h.firstChild && h.firstChild.cloneNode(true); if (s) { s.setAttribute('width', 420); s.setAttribute('height', 420); s.style.cssText = 'width:100%;height:100%'; } return s; } var c = Pics.big(q); return c && Find.turn(h, c); },
		ready: function (item) { if (item.row) setTimeout(function () { Pics.big(art(item)); }, 120); },
		at: function (item, c) { var a = S3.w && S3.w.at && S3.w.at(item.type ? item.type.id : item.row.of); return a && a.size && a.box ? onScreen(a.box, (c && c.box) || { l: 0.06, r: 0.94, t: 0, b: 1 }) : null; },
		light: function (ids, l) {
			S3.w.light(ids ? function (id) { return !!ids[id]; } : null); if (!l) return; if (S3.w.level === 2) S3.back(); if (l.some(function (r) { return r.type === current(); })) return;
			/* none of them is on the island in front: the one with the most of them comes to the front */
			var n = {}, best = null; l.forEach(function (r) { n[r.type] = (n[r.type] || 0) + 1; if (!best || n[r.type] > n[best]) best = r.type; }); var b = best && K.$('[data-kind="' + best + '"]', U.host('pick')); if (b) b.click();
		},
		go: function (r, land) {
			function there() { land(function () { var a = open_(); if (a) a.focus({ preventScroll: true }); }); } S3.near(r.of); if (!Pics.flat()) return there();
			/* the flat picture turns to the type first and lets the record go on the way: it is asked again once it is there */
			setTimeout(function () { if (!open_()) S3.near(r.of); there(); }, K.reduced() ? 60 : 420);
		},
		island: function (t, land) { var level = K.$('.is-near', document) || S3.w.level === 2; if (level) S3.back(); if (current() !== t.id) { var b = K.$('[data-kind="' + t.id + '"]', U.host('pick')); if (b) b.click(); } if (!window.Sheet.wide()) S3.to('half'); land(function () { var b = K.$('[data-kind="' + t.id + '"]', U.host('pick')); if (b) b.focus({ preventScroll: true }); }); }
	});
	/* the card's own finder gives way to this one: its button opens the search on the type in front */
	document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-all]'); if (!b || !stage.contains(b) && !b.closest('.s-sh, .sht')) return; e.preventDefault(); e.stopPropagation(); window.Finder.type(current()); }, true);
	if (!window.Sheet.wide()) Find.redraw();
})();
