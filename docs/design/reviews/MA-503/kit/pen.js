/* MA-503: the flat twin of a thing, for a phone with no 3D, for data saver, and small: pickers, rows and cards. The colours are the 3D ones (stuff.js), worked out the same way,
   so the two never part.  Flat.draw(type, { variant, tone, night, small, size, ...facts }) -> an <svg> `size` px wide and high, the thing's feet on its lower edge.
   A maker draws with the pen `f` in a box 100 wide and 100 high: x from -50 to 50, y from -100 (top) to 0 (its feet). f.small is true under 64 px: fewer, bolder shapes, no line thinner than 4. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg';
	var DAY = { c1: '#C2381F', c2: '#2453C9', c3: '#1D7A3E', c4: '#8A5300', c5: '#6B3FB8', navy: '#1C2E4D', stone: '#4A5872', sand: '#DCC9A6', leaf: '#4C8C4A', cream: '#FFF1E2', ink: '#13213A', glass: '#22355A', gold: '#E0A43A', water: '#5FB8C9', white: '#FFFAF3' };
	var DARK = { c1: '#D8492C', c2: '#3F6FE0', c3: '#2F9A57', c4: '#B4761A', c5: '#8156D2', navy: '#40598C', stone: '#8D99AE', sand: '#3A4766', leaf: '#3F8060', cream: '#E9DDD6', ink: '#0C1526', glass: '#FFD27A', gold: '#F6BC4F', water: '#3F8FB0', white: '#EFE7E4' };
	var STEP = { dark: ['#0B1224', 0.42], deep: ['#0F1A33', 0.2], base: ['#FFFFFF', 0], lit: ['#FFE9D2', 0.2], pale: ['#FFF4E8', 0.48], wash: ['#FFF8F0', 0.74] };
	function lin(h) { return [1, 3, 5].map(function (i) { var v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); }
	function hex(c) { return '#' + c.map(function (v) { v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2); }).join(''); }
	function mix(a, b, t) { var x = lin(a), y = lin(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
	/* col('c5', 'deep', night): the tone at a step, as S.c gives it */
	function col(name, step, night) { var all = night ? DARK : DAY, h = Object.prototype.hasOwnProperty.call(all, name) ? all[name] : name, m = STEP[step || 'base']; return m && m[1] ? mix(h, m[0], m[1]) : h; }
	function Pen(root, tone, night, small) {
		var f = { night: !!night, small: !!small, tone: tone }, at = root;
		/* a colour: 'tone', 'tone-deep', 'gold', 'cream', 'c2-pale', or a hex from f.mix */
		f.c = function (k) { if (k[0] === '#') return k; var q = k.split('-'); return col(q[0] === 'tone' ? tone : q[0], q[1], night); };
		f.mix = function (a, b, t) { return mix(f.c(a), f.c(b), t); };
		function put(name, o, fill, line, wide) { var n = document.createElementNS(NS, name); Object.keys(o).forEach(function (k) { n.setAttribute(k, o[k]); }); n.setAttribute('fill', fill ? f.c(fill) : 'none'); if (line) { n.setAttribute('stroke', f.c(line)); n.setAttribute('stroke-width', wide || 2); n.setAttribute('stroke-linejoin', 'round'); n.setAttribute('stroke-linecap', 'round'); } at.appendChild(n); return n; }
		f.path = function (fill, d, line, wide) { return put('path', { d: d }, fill, line, wide); };
		f.line = function (line, d, wide) { return put('path', { d: d }, null, line, wide || 2); };
		f.rect = function (fill, x, y, w, h, r, line, wide) { return put('rect', { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), rx: r || 0 }, fill, line, wide); };
		f.oval = function (fill, x, y, rx, ry, line, wide) { return put('ellipse', { cx: x, cy: y, rx: rx, ry: ry === undefined ? rx : ry }, fill, line, wide); };
		f.group = function (transform, go) { var was = at, g = document.createElementNS(NS, 'g'); g.setAttribute('transform', transform); at.appendChild(g); at = g; go(); at = was; return g; };
		return f;
	}
	window.Flat = {
		col: col, mix: mix, pen: Pen,
		draw: function (type, o) {
			o = o || {}; var s = document.createElementNS(NS, 'svg'), size = o.size || 96, t = window.Things.of(type, o.variant), g = document.createElementNS(NS, 'g');
			s.setAttribute('viewBox', '-52 -102 104 104'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.appendChild(g);
			if (t && t.flat) t.flat(Pen(g, o.tone || window.Things.tone(type), !!o.night, o.small === undefined ? size < 64 : o.small), o); return s;
		}
	};
})();
