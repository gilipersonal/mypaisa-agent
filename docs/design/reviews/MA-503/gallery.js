/* MA-503, the gallery: what stands for what. One card for each type of record, in the order of Assets and then Debts: the thing large on its island, which turns under a finger and the arrow
   keys, and turns once round (its moment of movement with it) when pressed; what stood there before; how it looks in a list; and, where there are two, which one.
   One renderer draws for every card, off screen, and what it drew is copied. Only cards on the screen or about to be are built, one small step at a time; at most three move at once; what has
   been drawn stays drawn. The flat drawing stands until the real one is there, and for good where there is no 3D. What is chosen is kept in this browser and said in words at the foot. */
(function () {
	'use strict';
	var U = window.U, K = window.K, Things = window.Things, Flat = window.Flat, Before = window.Before, el = U.el, root = document.documentElement, HERE = (document.currentScript && document.currentScript.src) || location.href, TAU = Math.PI * 2, SAVED_AS = 'mypaisa-ma503-pictures', NS = 'http://www.w3.org/2000/svg';
	/* each kind and its types; each type's plain name; before: what stood for it until now */
	var KINDS = [
		['Property', 'house', [['house', 'House', 'house'], ['flat', 'Flat', 'flats', 'IN'], ['villa', 'Villa', 'villa'], ['plot', 'Plot of land', 'villa'], ['building', 'Home being built', 'frame']]],
		['Pensions', 'workplace_pension', [['workplace_pension', 'Workplace pension', 'pensions'], ['sipp', 'SIPP', 'pensions'], ['nps', 'National Pension System', 'pensions']]],
		['Investments', 'share', [['share', 'Share', 'investments'], ['mutual_fund', 'Mutual fund', 'investments'], ['oeic', 'UK fund', 'investments'], ['etf', 'ETF', 'investments'], ['commodity', 'Gold or silver', 'investments'], ['investment_account', 'Investment account', 'investments']]],
		['Deposits', 'fixed_deposit', [['fixed_deposit', 'Fixed deposit', 'deposits'], ['fixed_saver', 'Fixed-rate saver', 'deposits'], ['mis', 'Monthly income scheme', 'deposits'], ['kvp', 'Kisan Vikas Patra', 'deposits'], ['ppf', 'PPF', 'deposits'], ['life_policy', 'Life policy', 'deposits'], ['ulip', 'ULIP', 'deposits'], ['rent_deposit', 'Tenancy deposit', 'deposits']]],
		['Cash', 'savings_account', [['savings_account', 'Savings account', 'cash'], ['cash', 'Cash pot', 'cash']]],
		['Debts', 'credit_card', [['mortgage', 'Mortgage', 'debt:house'], ['home_loan', 'Home loan', 'debt:flats'], ['home_loan_building', 'Loan for a home being built', 'debt:frame'], ['car_loan', 'Car loan', 'debt:car'], ['personal_loan', 'Personal loan', 'debt:letter'], ['bnpl', 'Buy now, pay later', 'debt:phone'], ['credit_card', 'Credit card', 'debt:raft'], ['other_loan', 'Other loan', 'debt:parcel']]]
	];
	/* the two pictures of a type in two or three words, and the one the designers would take */
	var TWO = new Map([['plot', ['Fenced plot', 'Map pin', 'a']], ['workplace_pension', ['Rocking chair', 'Deckchairs', 'a']], ['share', ['Office tower', 'Price chart', 'a']], ['mutual_fund', ['Basket', 'Pie chart', 'a']], ['oeic', ['Hamper', 'Pie on an easel', 'a']], ['commodity', ['Pyramid of bars', 'Bars and coins', 'a']], ['investment_account', ['Briefcase', 'Market hall', 'a']],
		['fixed_deposit', ['Safe', 'Certificate', 'a']], ['savings_account', ['Bank branch', 'Money box', 'a']], ['personal_loan', ['Signed paper', 'Envelope', 'a']], ['bnpl', ['Price tags', 'Calendar', 'a']], ['credit_card', ['Card', 'Card machine', 'a']], ['other_loan', ['Sack', 'Coin', 'a']]]);
	var saved = { pick: {}, no: [] }, cards = [], dark = night(), status = U.host('status');
	try { var was = JSON.parse(localStorage.getItem(SAVED_AS) || 'null'); if (was && was.pick && Array.isArray(was.no)) saved = was; } catch (e) { /* kept for this visit only */ }
	function keep() { try { localStorage.setItem(SAVED_AS, JSON.stringify(saved)); } catch (e) { /* kept for this visit only */ } words(); }
	function night() { return root.classList.contains('t-dark'); }
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function named(type) { return TWO.get(type) || ['The first', 'The second', 'a']; }
	function best(type) { return two(type) ? named(type)[2] : 'a'; }
	function two(type) { return Things.variants(type).length > 1; }
	function chosen(type) { var v = Object.prototype.hasOwnProperty.call(saved.pick, type) ? saved.pick[type] : null; return v === 'a' || v === 'b' ? v : null; }
	function first(type) { return two(type) ? chosen(type) || (location.hash.indexOf('b-' + type) > 0 ? 'b' : best(type)) : 'a'; }
	function pictureName(type, v) { return named(type)[v === 'b' ? 1 : 0]; }
	/* one short line: a picture's own words, whole where they fit two lines of a phone, or up to their first stop */
	function line(type, v) { var all = Things.say(type, v).trim(), s = all.length < 84 ? all : all.split(/[:;]/)[0].trim(); return /[.!]$/.test(s) ? s : s + '.'; }
	function tone(type) { return Things.tone(type); }

	/* ================= the flat drawings ================= */
	/* the thing on a flat island of its own: the same sky, the same place on the card as the real one */
	function flatIsle(type, v, land) {
		var s = document.createElementNS(NS, 'svg'), g = document.createElementNS(NS, 'g'), f = Flat.pen(g, tone(type), dark, false), t = Flat.draw(type, { variant: v, country: land, night: dark, size: 118 }); s.setAttribute('viewBox', '-100 -126 200 200'); s.setAttribute('aria-hidden', 'true'); s.appendChild(g);
		f.path('tone', 'M-80 3L-70 21L-50 31L-38 49L-14 53L2 66L18 52L40 45L54 28L74 18L80 3Z'); f.path('tone-deep', 'M2 66L18 52L40 45L54 28L74 18L80 3L40 14L22 30Z'); f.path('tone-lit', 'M-80 3L-70 21L-50 31L-38 49L-24 29L-40 13Z');
		f.path('tone-pale', 'M-80 2L-74 9L-56 12L-44 17L-20 15L4 19L30 15L52 15L70 8L80 2L70 -6L44 -12L6 -15L-38 -13L-68 -7Z'); f.path('tone-wash', 'M-80 1L-70 6L-40 11L0 13L44 10L72 5L80 1L70 -6L44 -12L6 -15L-38 -13L-68 -7Z');
		t.setAttribute('x', -59); t.setAttribute('y', -110.400); s.appendChild(t); return s;
	}
	function flatBefore(c) {
		var q = c.before.split(':'); if (q[0] === 'debt') { var n = Before.isle.picture(q[1] === 'flats' ? 'flats' : q[1], q[1] === 'raft' ? 'hero' : tone(c.type), 62, { night: dark, on: false }); return n; }
		return Before.flat(/^(house|flats|villa|frame)$/.test(q[0]) ? 'property' : q[0], 54, 'k-' + tone(c.type));
	}

	/* ================= the cards ================= */
	function card(kind, t) {
		var c = { type: t[0], name: t[1], before: t[2], land: t[3], turn: 0, t: 1, seen: false, px: 0, far: 1e9 }, k = 'k-' + tone(c.type), has = two(c.type); c.v = first(c.type);
		c.flat = el('span', 'g-flat'); c.canvas = el('canvas', null, null, { 'aria-hidden': 'true' }); c.see = el('button', 'g-see', null, { type: 'button' }); c.was = el('span', 'ph', null, { 'aria-hidden': 'true' }); c.tile = el('span', 'tile', null, { 'aria-hidden': 'true' }); c.say = el('p', 'g-say');
		c.no = el('button', 'g-no', [U.icon('check', 's'), 'Not this one'], { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Not this one: ' + c.name, go: function () { var i = saved.no.indexOf(c.type); if (i < 0) saved.no.push(c.type); else saved.no.splice(i, 1); c.no.setAttribute('aria-pressed', i < 0); keep(); } }); c.no.setAttribute('aria-pressed', saved.no.indexOf(c.type) >= 0);
		c.sky = el('div', 'g-sky', [el('figure', 'g-was', [c.was, el('figcaption', null, 'Before')]), el('figure', 'g-row', [c.tile, el('figcaption', null, 'In a list')]), c.see]); c.see.appendChild(c.flat); c.see.appendChild(c.canvas);
		if (has) c.picks = ['a', 'b'].map(function (v) { var b = el('button', 'g-pick', [el('span', 'ab', v.toUpperCase()), el('span', 'nm', pictureName(c.type, v)), best(c.type) === v ? el('span', 'best', 'our pick') : null], { type: 'button', go: function () { choose(c, v); } }); b.v = v; return b; });
		c.node = el('article', 'g-card i-k ' + k, [c.sky, el('div', 'g-body', [el('div', 'g-top', [el('h3', 'g-name', c.name), c.no]), c.say, has ? el('div', 'g-two', c.picks, { role: 'group', 'aria-label': 'Which picture for ' + c.name }) : null])]); c.node.dataset.type = c.type;
		hold(c); show(c); cards.push(c); return c.node;
	}
	function show(c) {
		var flat = flatIsle(c.type, c.v, c.land); U.empty(c.flat).appendChild(flat); U.empty(c.tile).appendChild(Flat.draw(c.type, { variant: c.v, country: c.land, night: dark, size: 38, small: true })); if (!c.photo) U.empty(c.was).appendChild(flatBefore(c));
		U.put(c.say, line(c.type, c.v)); c.see.setAttribute('aria-label', c.name + '. ' + line(c.type, c.v) + ' Press to turn it round.'); if (c.picks) c.picks.forEach(function (b) { b.setAttribute('aria-pressed', b.v === c.v); });
	}
	function choose(c, v) {
		saved.pick[c.type] = v; keep(); if (status) status.textContent = c.name + ': ' + pictureName(c.type, v).toLowerCase() + '.'; if (v === c.v) return; stop(c); c.v = v; show(c); c.canvas.classList.remove('in'); c.see.classList.remove('is-3d'); c.ready = false; c.again = true; c.turn = 0; icons(); ask();
	}
	function icons() { nav.forEach(function (b) { b.replaceChild(Flat.draw(b.type0, { variant: first(b.type0), night: dark, size: 34, small: true }), b.firstChild); }); }
	/* a finger turns it sideways and the page still scrolls up and down; a press turns it once round */
	function hold(c) {
		var id = null, x0 = 0, x = 0, t = 0, v = 0, held = false, s = c.see;
		s.addEventListener('pointerdown', function (e) { if (e.button) return; id = e.pointerId; x0 = x = e.clientX; t = e.timeStamp; v = 0; held = false; c.moved = false; });
		s.addEventListener('pointermove', function (e) {
			if (e.pointerId !== id) return; if (!held) { if (Math.abs(e.clientX - x0) < 6) return; held = true; c.moved = true; x = e.clientX; s.classList.add('held'); try { s.setPointerCapture(id); } catch (q) { /* a made-up pointer */ } stop(c); }
			var d = (e.clientX - x) * 0.0115, dt = Math.max(1, e.timeStamp - t); v = v * 0.6 + d / dt * 0.4; x = e.clientX; t = e.timeStamp; c.turn += d; if (c.ready) run(c, { held: true });
		});
		function up(e) { if (e.pointerId !== id) return; id = null; s.classList.remove('held'); if (!held) return; held = false; if (c.ready) { if (!K.reduced() && e.timeStamp - t < 80 && Math.abs(v) > 0.0004) run(c, { spin: clamp(v, -0.012, 0.012) }); else rest(c); } }
		s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
		s.addEventListener('click', function () { if (c.moved) { c.moved = false; return; } play(c, true); });
		s.addEventListener('keydown', function (e) { var d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (!d || !c.ready) return; e.preventDefault(); if (K.reduced()) { c.turn += d * TAU / 8; rest(c); } else { stop(c); run(c, { from: c.turn, to: c.turn + d * TAU / 8, ms: 260 }); } });
	}

	/* ================= three.js ================= */
	var LENS = 20, TALL = 4.1, HALF = 3.86, PITCH = 0.25, EYE = 1.02, SIDE = 0.4, FROM = -1.15, N = 15, KEEP = 10, T = null, ren = null, big = 0, cam = null, worlds = {}, made = new Map(), photos = new Map(), mode = 'wait', fine = 1, late = 0;
	function world(dark) {
		var w = worlds[dark ? 'night' : 'day']; if (w) return w; w = { S: window.Stuff(T, dark), scene: new T.Scene(), on: null }; worlds[dark ? 'night' : 'day'] = w;
		var sun = new T.DirectionalLight(dark ? '#D3DCFF' : '#FFF0D8', dark ? 2.5 : 3.1), C = sun.shadow.camera, r = 5.1, sky = new T.HemisphereLight(dark ? '#A9B7EE' : '#D6E1FF', dark ? '#5A5C9C' : '#EFC0A8', dark ? 2.25 : 1.75), fill = new T.DirectionalLight(dark ? '#5B78E8' : '#86A6FF', dark ? 0.7 : 0.75), up = dark ? 0.72 : 0.74;
		sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3; sun.shadow.normalBias = 0.025; sun.shadow.bias = -0.0006; C.left = C.bottom = -r; C.right = C.top = r; C.near = 4; C.far = 28; sun.target.position.set(0, 0.6, 0);
		sun.position.set(Math.sin(0.86) * Math.cos(up), Math.sin(up), Math.cos(0.86) * Math.cos(up)).multiplyScalar(15).add(sun.target.position); fill.position.set(-7, 2.4, 5); w.scene.add(sun, sun.target, sky, fill); return w;
	}
	function eye() { var d = HALF / Math.tan(LENS / 2 * Math.PI / 180); cam.position.set(0, EYE + Math.sin(PITCH) * d, Math.cos(PITCH) * d); cam.near = d - 9; cam.far = d + 9; cam.lookAt(0, EYE, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); }
	function meshes(node) { var out = []; node.traverse(function (m) { if (m.isMesh) out.push(m); }); return out; }
	function drop(e) { e.hold.removeFromParent(); [e.hold].concat(e.keys && e.keys.groups || []).forEach(function (g) { meshes(g).forEach(function (m) { m.geometry.dispose(); }); }); if (e.w.on === e) e.w.on = null; }
	function facts(c) { return { variant: c.v, country: c.land }; }
	function id(c) { return [c.type, c.v, dark].join('|'); }
	function moves(c) { var t = Things.of(c.type, c.v); return !!(t && t.move); }
	/* the island with its thing, kept while it is near */
	function isle(c) {
		var key = id(c), e = made.get(key); if (e) { made.delete(key); made.set(key, e); return e; }
		var w = world(dark), m = Things.isle(w.S, c.type, facts(c)); e = { w: w, hold: new T.Group(), k: m.k, size: Things.size(w.S, c.type, facts(c)), thing: m.node.children[1], at: 1 }; e.fit = Math.min(1, TALL / m.top); e.thing.scale.setScalar(e.fit); e.hold.add(m.node); e.hold.visible = false; w.scene.add(e.hold); made.set(key, e);
		made.forEach(function (old, k) { if (made.size > KEEP && old !== e && !cards.some(function (x) { return (x.run || x.far < 1) && id(x) === k; })) { made.delete(k); drop(old); } }); return e;
	}
	/* a moment of movement is drawn as fifteen pictures of the thing, and every frame between two of them is worked out from both: nothing is built while it plays */
	function step(c, e) {
		var q = e.keys || (e.keys = { groups: [], parts: null, done: false }), i = q.groups.length, g = e.size, k = e.k, S = e.w.S, b = S.build(); b.lit = S.build();
		Things.pour(S, b, c.type, Object.assign(facts(c), { t: i / (N - 1) }), { at: [-(g.x0 + g.x1) / 2 * k, 0, -(g.z0 + g.z1) / 2 * k], k: k }); q.groups.push(Things.done(S, b, c.type)); if (q.groups.length < N) return;
		var mine = meshes(e.thing), all = q.groups.map(meshes), same = all.every(function (l) { return l.length === mine.length && l.every(function (m, j) { return m.geometry.attributes.position.count === mine[j].geometry.attributes.position.count; }); });
		if (same) {
			q.parts = mine.map(function (m, j) {
				var a = m.geometry.attributes.position.array, from = a.length, to = -1; all.forEach(function (l) { var p = l[j].geometry.attributes.position.array, n; for (n = 0; n < from; n++) if (Math.abs(p[n] - a[n]) > 1e-5) { from = n; break; } for (n = a.length - 1; n > to; n--) if (Math.abs(p[n] - a[n]) > 1e-5) { to = n; break; } });
				return to < from ? null : { mesh: m, from: from, p: all.map(function (l) { return l[j].geometry.attributes.position.array.slice(from, to + 1); }), n: all.map(function (l) { return l[j].geometry.attributes.normal.array.slice(from, to + 1); }) };
			}).filter(Boolean); q.groups.forEach(function (x) { meshes(x).forEach(function (m) { m.geometry.dispose(); }); }); q.groups = [];
		} else q.groups.forEach(function (x) { x.visible = false; x.scale.setScalar(e.fit); e.thing.parent.add(x); });
		q.done = true;
	}
	function pose(e, t) {
		var q = e.keys; if (!q || !q.done || e.at === t) return; e.at = t; var x = clamp(t, 0, 1) * (N - 1), i = Math.min(N - 2, Math.floor(x)), f = x - i;
		if (!q.parts) { var near = Math.round(x); q.groups.forEach(function (g, j) { g.visible = j === near; }); e.thing.visible = false; return; }
		q.parts.forEach(function (p) { [['position', p.p], ['normal', p.n]].forEach(function (s) { var at = p.mesh.geometry.getAttribute(s[0]), to = at.array, a = s[1][i], b = s[1][i + 1], n; for (n = 0; n < a.length; n++) to[p.from + n] = a[n] + (b[n] - a[n]) * f; at.needsUpdate = true; }); });
	}
	function paint(canvas, w, e, px, over, view) {
		var n = canvas.width, size = Math.min(1600, Math.round(px * over)); if (size > big) { big = Math.min(1600, Math.ceil(size / 128) * 128); ren.setSize(big, big, false); }
		if (w.on !== e) { if (w.on) w.on.hold.visible = false; e.hold.visible = true; w.on = e; } if (view) cam.setViewOffset(1000, 1000, view[0], view[1], view[2], view[2]); else cam.clearViewOffset();
		ren.setViewport(0, 0, size, size); ren.setScissor(0, 0, size, size); ren.setScissorTest(true); ren.render(w.scene, cam); if (ren.getContext().isContextLost()) throw new Error('the graphics were lost');
		var x = canvas.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.imageSmoothingEnabled = size !== n; x.imageSmoothingQuality = 'high'; x.drawImage(ren.domElement, 0, big - size, size, size, 0, 0, n, n); x.globalCompositeOperation = 'source-over';
	}
	function draw(c, still) {
		if (mode !== '3d') return; try {
			var e = isle(c), side = c.see.clientWidth || 336, n = Math.round(side * Math.min(2, Math.max(1, window.devicePixelRatio || 1))); if (c.canvas.width !== n) c.canvas.width = c.canvas.height = n;
			pose(e, c.t); e.hold.rotation.y = SIDE + c.turn; paint(c.canvas, e.w, e, n, still ? 1.5 : fine); c.shown = id(c); if (!c.see.classList.contains('is-3d')) { c.see.classList.add('is-3d'); K.play(c.canvas, [{ opacity: 0 }, { opacity: 1 }], 200); K.play(c.flat, [{ opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }], 200); }
		} catch (x) { if (window.console) console.warn('gallery: no more 3D, the flat drawings stand in', x); lost(); }
	}
	/* what stood for it until now, from today's own models: a small photograph, taken once and shared by all it stood for */
	function photo(c) {
		var key = c.before + '|' + tone(c.type) + '|' + dark, k = photos.get(key);
		if (!k) {
			k = document.createElement('canvas'); k.width = k.height = 124; photos.set(key, k); var w = world(dark), q = c.before.split(':'), e = { w: w, hold: new T.Group() }, hue = tone(c.type), home = ['house', 'flats', 'tower', 'villa'].indexOf(q[0]), m, one = null, M = Before.models, S = w.S, R = { id: 'one', name: 'One', size: 1, up: 0.25, down: null, built: true, when: null, full: 0.5, lock: false, tag: 'fixed_term' };
			if (q[0] === 'debt') m = M.debt(S, { what: q[1], tone: hue === 'navy' ? 'hero' : hue }); else if (home >= 0 || q[0] === 'frame') { var list = [0, 1, 2, 3].slice(0, Math.max(0, home) + 1).map(function (i) { return Object.assign({}, R, { id: 'h' + i, built: q[0] !== 'frame' }); }); m = M.property(S, { recs: list, r: 3, tone: hue }); one = m.things['h' + Math.max(0, home)]; list.forEach(function (x, i) { if (i !== Math.max(0, home) && m.things[x.id].node) m.things[x.id].node.visible = false; }); }
			else { var o = { recs: [R], r: 3, tone: hue }; switch (q[0]) { case 'pensions': m = M.pensions(S, o); break; case 'investments': m = M.investments(S, o); break; case 'deposits': m = M.deposits(S, o); break; default: m = M.cash(S, o); } one = m.things.one; }
			e.hold.add(m.node); w.scene.add(e.hold); e.hold.rotation.y = one ? 0.3 : SIDE; paint(k, w, e, 124, 3, frame(one, e.hold)); w.on = null; drop(e);
		}
		var v = el('canvas'); v.width = v.height = 124; v.getContext('2d').drawImage(k, 0, 0); U.empty(c.was).appendChild(v); c.photo = key;
	}
	/* the square of the picture that holds the whole, or one thing on it with a little of its ground */
	function frame(one, hold) {
		var v = new T.Vector3(), b = [9, -9, 9, -9], s, x, y; cam.clearViewOffset(); cam.updateProjectionMatrix(); hold.updateMatrixWorld(true); function put() { v.applyMatrix4(hold.matrixWorld).project(cam); b[0] = Math.min(b[0], v.x); b[1] = Math.max(b[1], v.x); b[2] = Math.min(b[2], v.y); b[3] = Math.max(b[3], v.y); }
		if (one) [-1, 1].forEach(function (i) { [-1, 1].forEach(function (j) { [-0.06 * one.h, one.h].forEach(function (h) { v.set(one.at[0] + i * one.r * 0.8, one.at[1] + h, one.at[2] + j * one.r * 0.8); put(); }); }); });
		else meshes(hold).forEach(function (m) { var p = m.geometry.attributes.position, i; for (i = 0; i < p.count; i += 2) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).project(cam); b[0] = Math.min(b[0], v.x); b[1] = Math.max(b[1], v.x); b[2] = Math.min(b[2], v.y); b[3] = Math.max(b[3], v.y); } });
		s = Math.max(b[1] - b[0], b[3] - b[2]) * (one ? 1.24 : 1.02); x = (b[0] + b[1]) / 2; y = (b[2] + b[3]) / 2; return [(x - s / 2 + 1) * 500, (1 - y - s / 2) * 500, s * 500];
	}

	/* ================= what moves ================= */
	var live = [], ticking = false, before = 0;
	function stop(c) { var r = c.run; c.run = null; live = live.filter(function (x) { return x !== c; }); return r; }
	function rest(c) { stop(c); draw(c, true); ask(); }
	function end(c) { var r = stop(c); if (r && r.to !== undefined) c.turn = r.to % TAU; c.t = 1; draw(c, true); }
	function run(c, r) {
		if (live.indexOf(c) < 0) { while (live.length > 2) end(live.filter(function (x) { return !x.run.held; })[0] || live[0]); live.push(c); } r.start = performance.now(); c.run = r; if (r.held) c.t = 1; if (!ticking) { ticking = true; before = 0; requestAnimationFrame(tick); }
	}
	/* once round to its best side, and its moment of movement as its face comes to the front */
	function play(c, pressed) {
		if (!c.ready || mode !== '3d') return; if (K.reduced()) { if (pressed) { c.turn += TAU / 8; rest(c); } return; }
		stop(c); var at = ((c.turn % TAU) + TAU) % TAU, m = moves(c) && made.has(id(c)) && isle(c).keys; if (m && m.done) c.t = 0; run(c, { from: pressed ? at - TAU : FROM, to: 0, ms: pressed ? 1500 : 1150, wait: m && m.done ? (pressed ? 620 : 420) : 0, move: m && m.done ? 1250 : 0 });
	}
	function tick(now) {
		if (before && now - before > 24) late++; else if (late) late -= 0.25; if (late > 6 && fine > 0.55) { fine = Math.max(0.5, fine - 0.25); late = 0; } before = now;
		live.slice().forEach(function (c) {
			var r = c.run, p = now - r.start, over = true; if (r.held) { if (r.at === c.turn) return; r.at = c.turn; draw(c); return; }
			if (r.spin) { var d = Math.min(40, now - (r.last || now)); r.last = now; c.turn += r.spin * d; r.spin *= Math.pow(0.9955, d); over = Math.abs(r.spin) < 0.00012; }
			else { var x = clamp(p / r.ms, 0, 1); c.turn = r.from + (r.to - r.from) * (1 - Math.pow(1 - x, 3)); over = x >= 1; if (r.move) { c.t = clamp((p - r.wait) / r.move, 0, 1); over = over && c.t >= 1; } }
			if (over) { if (r.to !== undefined) c.turn = r.to % TAU; c.t = 1; stop(c); } draw(c, over);
		});
		if (live.length) requestAnimationFrame(tick); else { ticking = false; ask(); }
	}

	/* ================= what is near is made ready, a step at a time ================= */
	var asked = false, working = false, nav = [];
	function ask() { if (asked) return; asked = true; requestAnimationFrame(function () { asked = false; look(); if (!working) { working = true; setTimeout(work, 0); } }); }
	function look() {
		var v = K.scroller ? K.scroller.getBoundingClientRect() : { top: 0, bottom: innerHeight }, top = Math.max(0, v.top), low = Math.min(innerHeight, v.bottom), h = low - top, mid = (top + low) / 2, now = null;
		cards.forEach(function (c) { var b = c.sky.getBoundingClientRect(); c.far = Math.max(0, b.top - low, top - b.bottom) / h; c.off = Math.abs((b.top + b.bottom) / 2 - mid) + b.left * 0.01; c.full = (Math.min(b.bottom, low) - Math.max(b.top, top)) / b.height; if (c.ready && !c.seen && c.full > 0.5 && live.length < 3) { c.seen = true; play(c); } });
		sections.forEach(function (s, i) { if (i === 0 || s.getBoundingClientRect().top < top + h * 0.4) now = s; }); if (K.scroller && K.scroller.scrollTop + K.scroller.clientHeight > K.scroller.scrollHeight - 4 && K.scroller.scrollTop > 0) now = sections[sections.length - 1];
		if (now !== look.on) { look.on = now; nav.forEach(function (b) { var on = b.to === now; b.classList.toggle('on', on); if (on) { b.setAttribute('aria-current', 'true'); var n = b.parentNode, x = b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; if (n.scrollWidth > n.clientWidth) n.scrollTo({ left: x, behavior: K.reduced() ? 'auto' : 'smooth' }); } else b.removeAttribute('aria-current'); }); }
	}
	/* one step for the nearest card that wants one: its island, one of its fifteen pictures, or the photograph of before */
	function work() {
		if (mode !== '3d') { working = false; return; } var near = cards.filter(function (c) { return c.far < 1; }).sort(function (a, b) { return a.off - b.off; }), t = performance.now(), did = false;
		function one() {
			var i, c, e, k; for (i = 0; i < near.length; i++) { c = near[i]; if (c.run) continue; if (c.ready && c.shown === id(c)) continue; e = made.get(id(c)); if (!e) { isle(c); return true; } if (!c.seen && !K.reduced() && moves(c) && !(e.keys && e.keys.done)) { step(c, e); return true; }
				if (c.again && moves(c) && !K.reduced() && !(e.keys && e.keys.done)) { step(c, e); return true; } var fresh = !c.ready; c.ready = true; if (!c.seen && !K.reduced()) { c.turn = FROM; c.t = e.keys && e.keys.done ? 0 : 1; } else c.t = 1; draw(c, true); if (fresh && c.again) { c.again = false; play(c); } else look(); return true; }
			for (i = 0; i < near.length; i++) { c = near[i]; if (!c.photo || c.photo.slice(-4) !== String(dark).slice(-4)) { photo(c); return true; } }
			for (i = 0; i < near.length; i++) { c = near[i]; e = made.get(id(c)); k = moves(c) && !K.reduced() && c.far === 0; if (k && !e) { isle(c); return true; } if (k && !(e.keys && e.keys.done) && !c.run) { step(c, e); return true; } } return false;
		}
		try { do did = one(); while (did && mode === '3d' && performance.now() - t < (live.length ? 3 : 7)); } catch (x) { if (window.console) console.warn('gallery: no more 3D, the flat drawings stand in', x); lost(); }
		if (did && mode === '3d') setTimeout(work, live.length ? 24 : 0); else working = false;
	}
	function lost() { if (mode === 'flat') return; mode = 'flat'; live.forEach(function (c) { c.run = null; }); live = []; cards.forEach(function (c) { c.ready = false; c.photo = null; c.see.classList.remove('is-3d'); show(c); }); if (ren) { try { ren.dispose(); } catch (e) { /* gone already */ } ren = null; } made.clear(); photos.clear(); worlds = {}; }

	/* ================= the page ================= */
	var head = document.getElementById('page-title'), dev = document.getElementById('device'), large = dev && dev.shadowRoot && dev.shadowRoot.querySelector('.largetitle'), sections = [], count = 0, pairs = 0, TITLE = 'What stands for what'; document.title = TITLE;
	KINDS.forEach(function (k, i) {
		var list = k[2].filter(function (t) { return Things.variants(t[0]).length; }); if (!list.length) return; count += list.length; list.forEach(function (t) { if (two(t[0])) pairs++; }); var s = el('section', 'g-kind', [el('h2', null, k[0], { id: 'g-k' + i, tabindex: '-1' }), el('div', 'g-cards', list.map(function (t) { return card(k, t); }))], { 'aria-labelledby': 'g-k' + i }); U.host('all').appendChild(s); sections.push(s);
		/* on a wide page the last row fills the page: the last two, or the last four, stand wider */
		var left = list.length % 3, own = cards.slice(-list.length); if (left) own.slice(left === 2 ? -2 : -4).forEach(function (c) { c.node.classList.add('wide'); });
		var b = el('button', 'g-go i-k k-' + tone(k[1]), [Flat.draw(k[1], { variant: first(k[1]), night: dark, size: 34, small: true }), el('span', null, k[0])], { type: 'button', go: function () { s.scrollIntoView({ behavior: K.reduced() ? 'auto' : 'smooth', block: 'start' }); s.firstChild.focus({ preventScroll: true }); } }); b.to = s; b.type0 = k[1]; nav.push(b); U.host('nav').appendChild(b);
	});
	var sub = count + ' pictures, ' + pairs + ' with a choice'; if (head) { head.textContent = TITLE; var pp = head.parentNode.querySelector('.pp'); if (pp) pp.textContent = sub; } if (large) { large.textContent = TITLE; var tidy = document.createElement('style'); tidy.textContent = '.nav .navr, .pg > .vbar { display: none; } .nav { min-height: 0; height: 0; padding-block: 0; } .largetitle { padding-top: 6px; }'; dev.shadowRoot.appendChild(tidy); }
	function sentence() {
		var pick = [], no = []; cards.forEach(function (c) { var v = chosen(c.type); if (v && two(c.type)) pick.push(c.name + ': ' + pictureName(c.type, v).toLowerCase() + '.'); if (saved.no.indexOf(c.type) >= 0) no.push(c.name); });
		if (!pick.length && !no.length) return 'All as we picked.'; return pick.concat(no.length ? ['Not these: ' + no.join(', ') + '.'] : []).concat('The rest as we picked.').join(' ');
	}
	var copy = el('button', 'g-act main', 'Copy', { type: 'button', go: function () {
		var t = sentence(), done = function () { copy.textContent = 'Copied'; if (status) status.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 1600); }, by = function () { var r = document.createRange(), s = getSelection(); r.selectNodeContents(U.host('words')); s.removeAllRanges(); s.addRange(r); try { if (document.execCommand('copy')) done(); } catch (e) { /* the words are marked: he can copy them himself */ } };
		if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, by); else by();
	} }), over = el('button', 'g-act', 'Start again', { type: 'button', go: function () { saved = { pick: {}, no: [] }; keep(); cards.forEach(function (c) { c.no.setAttribute('aria-pressed', 'false'); var v = best(c.type); if (two(c.type) && c.v !== v) { stop(c); c.v = v; show(c); c.see.classList.remove('is-3d'); c.ready = false; c.turn = 0; c.t = 1; } }); icons(); copy.focus(); ask(); } });
	U.host('acts').appendChild(copy); U.host('acts').appendChild(over);
	function words() { U.host('words').textContent = sentence(); over.hidden = !Object.keys(saved.pick).length && !saved.no.length; } words();

	new MutationObserver(function () { if (night() === dark) return; dark = night(); cards.forEach(function (c) { stop(c); c.photo = null; c.t = 1; if (c.seen) c.turn = c.turn % TAU; show(c); c.see.classList.remove('is-3d'); c.shown = ''; }); icons(); ask(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
	K.onPlay(function () { cards.forEach(function (c) { c.seen = false; }); ask(); });
	(K.scroller || window).addEventListener('scroll', ask, { passive: true }); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', function () { cards.forEach(function (c) { c.shown = ''; }); ask(); });
	addEventListener('hashchange', function () { ask(); });
	if (K.flat()) mode = 'flat'; else import(window.THREE_URL || new URL('../MA-497/kit/vendor/three.module.min.js', HERE).href).then(function (m) {
		T = m; ren = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); ren.setPixelRatio(1); ren.setClearColor(0x000000, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
		ren.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost(); }); cam = new T.PerspectiveCamera(LENS, 1, 1, 100); eye(); mode = '3d'; ask();
	}).catch(function (e) { if (window.console) console.warn('gallery: no 3D here, the flat drawings stand in', e); lost(); });
	look();
})();
