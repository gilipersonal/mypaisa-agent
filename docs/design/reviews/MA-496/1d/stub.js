/* MA-496, option 1d: stand-ins for Isle, Ridge and Sky, so the pages can be laid out before the real ones are there. They answer the contract in kit/blend.md with plain shapes. Not shipped */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', INK = { c1: '#C2381F', c2: '#2453C9', c3: '#1D7A3E', c4: '#8A5300', c5: '#6B3FB8' };
	function sv(name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); (kids || []).forEach(function (c) { n.appendChild(c); }); return n; }
	function tone(t) { return INK[t] || '#1C2E4D'; }
	function ears() { var on = {}; return { on: function (k, f) { (on[k] = on[k] || []).push(f); }, say: function (k, v) { (on[k] || []).slice().forEach(function (f) { f(v); }); } }; }
	if (!window.Isle) {
		var draw = function (what, t, size) { var n = sv('svg', { viewBox: '0 0 100 100', width: size, height: size, 'aria-hidden': 'true' }, [sv('path', { d: 'M14 54H86L66 74 50 92 34 74Z', fill: tone(t), opacity: 0.75 }), sv('rect', { x: 32, y: 22, width: 36, height: 32, rx: 4, fill: tone(t) })]); n.setAttribute('data-what', what); return n; };
		window.Isle = { ready: Promise.resolve(), picture: draw, live: function (o) { var n = draw(o.what, o.tone, o.size); return { node: n, turn: function () {}, sun: function () {}, night: function () {}, px: function (s) { n.setAttribute('width', s); n.setAttribute('height', s); }, hook: { x: 0.5, y: 0.92 }, free: function () { n.remove(); } }; } };
	}
	if (!window.Ridge) {
		window.Ridge = function (o) {
			var e = ears(), r = { t: o.now, on: e.on, lifted: null }, t0 = o.t[0], t1 = o.t[o.t.length - 1], host = o.host, svg = null, off = {}, down = false, pad = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, o.pad);
			function W() { return host.clientWidth; } function base() { return o.height - 40; }
			function sums() { return o.t.map(function (_, i) { return o.sheets.reduce(function (a, s) { return a + (off[s.id] ? 0 : s.v[i]); }, 0); }); }
			var most = Math.max.apply(null, sums()) || 1, tall = o.height * 0.5;
			r.x = function (m) { var a = pad.left, w = W() - pad.left - pad.right - 60, n = o.near; if (n && n.t > t0 && n.t < t1) return m <= n.t ? a + w * n.share * (m - t0) / (n.t - t0) : a + w * (n.share + (1 - n.share) * (m - n.t) / (t1 - n.t)); return a + w * (m - t0) / (t1 - t0); };
			r.y = function (m) { var s = sums(), i = Math.max(0, Math.min(s.length - 1, Math.round(m - t0))); return base() - s[i] / most * tall; };
			r.foot = function (id) { var k = (o.marks || []).filter(function (q) { return q.id === id; })[0]; return k ? { x: r.x(k.t), y: r.y(k.t) } : { x: r.x(t1), y: base() }; };
			function paint() {
				if (svg) svg.remove(); svg = sv('svg', { width: W(), height: o.height, 'aria-hidden': 'true', style: 'position:absolute;left:0;bottom:0;touch-action:pan-y' }); var under = o.t.map(function () { return 0; });
				svg.appendChild(sv('circle', { cx: r.x(t1), cy: base(), r: 34, fill: '#F6BC4F' })); svg.appendChild(sv('rect', { x: 0, y: base(), width: W(), height: 40, fill: '#5FB8C9' }));
				o.sheets.forEach(function (s) { if (off[s.id]) return; var d = '', back = ''; o.t.forEach(function (m, i) { var x = r.x(m).toFixed(1); back = ' L' + x + ' ' + (base() - under[i] / most * tall).toFixed(1) + back; under[i] += s.v[i]; d += (i ? ' L' : 'M') + x + ' ' + (base() - under[i] / most * tall).toFixed(1); }); svg.appendChild(sv('path', { d: d + back + 'Z', fill: tone(s.tone) })); });
				if (o.walker !== false) svg.appendChild(sv('circle', { cx: r.x(r.t), cy: r.y(r.t) - 9, r: 9, fill: '#13213A', stroke: '#fff', 'stroke-width': 2 })); host.insertBefore(svg, host.firstChild); e.say('frame');
			}
			r.go = function (m) { var was = r.t; r.t = Math.max(t0, Math.min(t1, Math.round(m))); if (r.t !== was) e.say('move', r.t); paint(); return Promise.resolve(); };
			r.fold = function (id, on) { off[id] = on; paint(); }; r.lift = function (id) { r.lifted = id ? { id: id, times: 8 } : null; paint(); }; r.hide = r.dark = function () {}; r.fit = paint; r.free = function () { if (svg) svg.remove(); };
			host.addEventListener('pointerdown', function (q) { var y = q.clientY - host.getBoundingClientRect().top; down = y > host.clientHeight - o.height * 0.55; });
			host.addEventListener('pointermove', function (q) { if (!down) return; var x = q.clientX - host.getBoundingClientRect().left, best = t0; o.t.forEach(function (m) { if (Math.abs(r.x(m) - x) < Math.abs(r.x(best) - x)) best = m; }); r.go(best); });
			window.addEventListener('pointerup', function () { if (down) { down = false; e.say('let', r.t); } });
			paint(); return r;
		};
		window.Ridge.small = function (o) { var most = o.most || 1, d = 'M0 ' + o.height, n = o.t.length; o.t.forEach(function (_, i) { d += ' L' + (i / (n - 1) * o.width).toFixed(1) + ' ' + (o.height - o.sheets.reduce(function (a, s) { return a + s.v[i]; }, 0) / most * o.height).toFixed(1); }); return sv('svg', { width: o.width, height: o.height, 'aria-hidden': 'true' }, [sv('path', { d: d + ' L' + o.width + ' ' + o.height + 'Z', fill: tone(o.sheets[0] && o.sheets[0].tone) })]); };
	}
	if (!window.Sky) {
		window.Sky = function (o) {
			var e = ears(), L = o.isles, at = {}, box = document.createElement('div'), s = { front: o.front || L[0].id, on: e.on }, off = {}, x0 = null; box.style.cssText = 'position:absolute;inset:0 0 45% 0;touch-action:pan-y'; o.host.appendChild(box);
			var nodes = L.map(function (q) { var n = window.Isle.live({ what: q.what, tone: q.tone, size: 120 }).node; n.style.cssText = 'position:absolute;left:0;top:0;transition:transform 400ms'; box.appendChild(n); return n; });
			function i() { return L.findIndex(function (q) { return q.id === s.front; }); }
			function place() { var c = i(), W = box.clientWidth; L.forEach(function (q, k) { var d = k - c, z = d ? 0.55 : 1, x = W * 0.6 + d * Math.min(150, W * 0.34), y = box.clientHeight * 0.5 - (off[q.id] ? 24 : 0); at[q.id] = { x: x, y: y, r: 60 * z, front: !d }; nodes[k].style.transform = 'translate(' + (x - 60) + 'px,' + (y - 60) + 'px) scale(' + z + ')'; }); e.say('frame'); }
			s.go = function (to) { var c = i(), k = typeof to === 'number' ? Math.max(0, Math.min(L.length - 1, c + to)) : L.findIndex(function (q) { return q.id === to; }); if (k === c || k < 0) return; s.front = L[k].id; place(); e.say('front', s.front); };
			s.near = function () {}; s.free = function (id, on) { off[id] = on; place(); }; s.at = function (id) { return at[id]; }; s.fit = place; s.free_all = function () { box.remove(); };
			box.addEventListener('pointerdown', function (q) { x0 = q.clientX; }); box.addEventListener('pointerup', function (q) { if (x0 === null) return; var d = q.clientX - x0; x0 = null; if (Math.abs(d) > 30) s.go(d < 0 ? 1 : -1); else e.say('press', s.front); });
			place(); return s;
		};
	}
})();
