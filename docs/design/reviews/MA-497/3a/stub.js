/* MA-497, option 3a: a stand-in for the world, so the pages can be laid out before it is there. It answers World's whole contract (kit/blend.md) with plain discs. Not shipped */
if (!window.World) window.World = function (o) {
	'use strict';
	var w = { front: o.kinds[0].id, level: 0, thing: null, real: false }, on = {}, turn = 0, host = o.host, pad = { top: 0, right: 0, bottom: 0, left: 0 }, discs = {}, down = null, N = o.kinds.length;
	function say(k, v) { (on[k] || []).forEach(function (f) { f(v); }); }
	function place(ms) {
		var W = host.clientWidth - pad.left - pad.right, H = host.clientHeight - pad.top - pad.bottom;
		o.kinds.forEach(function (k, i) { var a = (i - turn) * Math.PI * 2 / N, z = Math.cos(a), d = discs[k.id], r = Math.max(14, Math.sqrt(k.total) / 9) * (0.8 + 0.2 * z) * (w.level ? 1.5 : 1); d.x = pad.left + W / 2 + Math.sin(a) * W * 0.36; d.y = pad.top + H * (0.5 + 0.12 * z); d.r = r; d.z = z; d.n.style.cssText = 'position:absolute;border-radius:50%;transition:all ' + (ms || 0) + 'ms;width:' + 2 * r + 'px;height:' + r + 'px;left:' + (d.x - r) + 'px;top:' + (d.y - r / 2) + 'px;z-index:' + Math.round(10 + 9 * z) + ';background:var(--mp-chart-' + k.tone.slice(1) + ');opacity:' + (w.level && k.id !== w.front ? 0.25 : 1); });
		say('frame');
	}
	o.kinds.forEach(function (k) { discs[k.id] = { n: document.createElement('i') }; host.appendChild(discs[k.id].n); });
	function near(i) { return ((Math.round(i) % N) + N) % N; }
	w.on = function (k, f) { (on[k] = on[k] || []).push(f); return w; };
	w.go = function (to, x) { var i = typeof to === 'number' ? turn + to : o.kinds.findIndex(function (k) { return k.id === to; }), d = i - turn; if (typeof to !== 'number') { d = ((d + N / 2) % N + N) % N - N / 2; } turn = Math.round(turn + d); w.front = o.kinds[near(turn)].id; w.thing = null; place(x && x.ms === 0 ? 0 : 500); say('front', w.front); setTimeout(function () { say('settle'); }, 520); };
	w.near = function (id) { w.level = id ? (id.record ? 2 : 1) : 0; w.thing = id && id.record || null; if (id && (id.kind || id) !== w.front) w.go(id.kind || id); place(500); };
	w.month = w.part = w.light = w.above = function () {}; w.hide = function () { place(); };
	w.pad = function (p) { Object.assign(pad, p); place(300); };
	w.at = function (id) { var d = discs[id] || discs[w.front]; return { x: d.x, y: d.y - d.r, seen: d.z > -0.3, front: d.z > 0.95 }; };
	w.fit = function () { place(); }; w.free = function () { host.textContent = ''; };
	host.addEventListener('pointerdown', function (e) { down = e.clientX; }); host.addEventListener('pointerup', function (e) { if (down === null) return; var d = e.clientX - down; down = null; if (Math.abs(d) > 30) w.go(d < 0 ? 1 : -1); else say('pick', { kind: w.front }); });
	place(); setTimeout(function () { say('ready'); }, 0); return w;
};
