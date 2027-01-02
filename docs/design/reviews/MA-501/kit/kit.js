/* MA-496 (from MA-489): the motion helpers every option shares. Everything moves by transform and opacity, through one player,
   so stopping it at any moment leaves the page true and nothing running. */
(function () {
	'use strict';
	var root = document.documentElement, dev = document.getElementById('device');
	var inside = dev && dev.shadowRoot ? dev.shadowRoot : null;
	var running = [], timers = [], frames = [], again = [];
	var K = (window.K = {
		page: root.dataset.page,
		device: root.dataset.device,
		all: JSON.parse(document.getElementById('data').textContent),
		/* motion.css's curves and times, which a script's animation cannot read */
		ease: {
			smooth: 'cubic-bezier(0.22, 1, 0.36, 1)', snappy: 'cubic-bezier(0.3, 1.25, 0.5, 1)', sheet: 'cubic-bezier(0.32, 0.72, 0, 1)', out: 'cubic-bezier(0.4, 0, 1, 1)',
			spring: 'linear(0, 0.0737 5%, 0.2343 10%, 0.418 15%, 0.5891 20%, 0.7311 25%, 0.8394 30%, 0.9161 35%, 0.9664 40%, 0.9966 45%, 1.0125 50%, 1.0189 55%, 1.0197 60%, 1.0175 65%, 1.0141 70%, 1.0104 75%, 1.0072 80%, 1.0046 85%, 1.0026 90%, 1)'
		},
		ms: { fast: 180, base: 340, slow: 520, count: 750, step: 45 },
		/* what scrolls: the page's main column in a browser, the iPhone's own scroller in the device */
		scroller: inside ? inside.querySelector('.scroll') : document.querySelector('#main')
	});
	K.data = K.all[K.page];
	/* no 3D asked for, or none here: the page draws the same picture flat */
	K.flat = function () { if (location.hash.indexOf('flat') > 0) return true; try { var c = document.createElement('canvas'); return !(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return true; } };
	/* ios.css holds a board's screen still; here a finger or a wheel moves it, as on the phone */
	if (K.device === 'iphone' && K.scroller) { K.scroller.style.overflowY = 'auto'; K.scroller.style.scrollbarWidth = 'none'; }
	K.$ = function (s, at) { return (at || document).querySelector(s); };
	K.$$ = function (s, at) { return Array.prototype.slice.call((at || document).querySelectorAll(s)); };
	K.reduced = function () { return location.hash.indexOf('calm') > 0 || matchMedia('(prefers-reduced-motion: reduce)').matches; };
	/* plays keyframes over what is already drawn; under Reduce Motion nothing starts, so the page is simply right */
	K.play = function (node, keys, ms, more) {
		if (!node || K.reduced()) return Promise.resolve();
		var o = Object.assign({ duration: ms, easing: K.ease.smooth, fill: 'backwards' }, more || {});
		var a = node.animate(keys, o);
		running.push(a);
		return a.finished.then(function () { running = running.filter(function (x) { return x !== a; }); }, function () {});
	};
	K.later = function (go, ms) { if (K.reduced()) return go(); timers.push(setTimeout(go, ms)); };
	K.stop = function () {
		running.splice(0).forEach(function (a) { a.cancel(); });
		timers.splice(0).forEach(clearTimeout); frames.splice(0).forEach(function (f) { f.off = true; if (f.end) f.end(); });
		K.$$('.k-over').forEach(function (n) { n.remove(); });
	};
	/* FLIP: `keyed` lists the pieces as {key: node} before and after `change`; each piece moves from where it was */
	K.flip = function (keyed, change, ms, more) {
		var was = {}, at = keyed();
		Object.keys(at).forEach(function (k) { was[k] = at[k].getBoundingClientRect(); });
		change();
		var now = keyed(), i = 0;
		return Promise.all(Object.keys(now).map(function (k) {
			var a = was[k], n = now[k], b = n.getBoundingClientRect();
			if (!a || !b.width || !b.height) return null;
			var keys = [{ transformOrigin: '0 0', transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')' }, { transformOrigin: '0 0', transform: 'none' }];
			return K.play(n, keys, ms || K.ms.slow, Object.assign({ delay: Math.min(i++, 8) * 18 }, more || {}));
		}));
	};
	/* a figure rolls from one amount to another in its own words; the end is always the exact text */
	K.roll = function (node, from, to, say, ms, delay) {
		if (!node) return;
		if (K.reduced()) { node.textContent = say(to); return; }
		var f = { off: false, end: function () { node.textContent = say(to); } }, start = performance.now() + (delay || 0);
		frames.push(f); node.textContent = say(from);
		(function step(t) {
			if (f.off) return;
			var p = Math.min(1, Math.max(0, (t - start) / (ms || K.ms.count))), e = 1 - Math.pow(1 - p, 4);
			node.textContent = say(p === 1 ? to : from + (to - from) * e);
			if (p < 1) requestAnimationFrame(step); else frames = frames.filter(function (x) { return x !== f; });
		})(performance.now());
	};
	K.pounds = function (n) { return (n < 0 ? '\u2212' : '') + '\u00a3' + Math.round(Math.abs(n)).toLocaleString('en-GB'); };
	/* the page as the app draws it in another state: its nodes, ready to put on the page (data-state names are the files in kit/pages) */
	K.state = function (name) { var t = K.$('template[data-state="' + name + '"]'); return t ? t.content.cloneNode(true) : null; };
	K.states = function () { return K.$$('template[data-state]').map(function (t) { return t.dataset.state; }); };
	/* calls go once when a third of the node has been seen */
	K.seen = function (node, go) {
		if (!node) return;
		var w = new IntersectionObserver(function (all) { if (all.some(function (e) { return e.isIntersecting; })) { w.disconnect(); go(); } }, { threshold: 0.3 });
		w.observe(node);
	};
	/* the round's page asks for the view to play again: go puts the view back to rest and plays its arrival */
	K.onPlay = function (go) { again.push(go); };
	var last = '';
	function read() {
		var h = location.hash, dark = h.indexOf('dark') > 0, play = (h.match(/play\d+/) || [''])[0];
		[root, inside && inside.getElementById('dev')].forEach(function (n) { if (n) { n.classList.toggle('t-dark', dark); n.classList.toggle('t-light', !dark); } });
		if (play !== last) { last = play; if (play) { K.stop(); again.forEach(function (go) { go(); }); } }
	}
	addEventListener('hashchange', read); read();
	document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });
})();
