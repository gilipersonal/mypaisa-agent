/* 2c, It answers your finger. Nothing moves until it is touched: a bar's part swells and names itself, a held row shows what is
   inside it, the total turns into the next currency, the segmented control's thumb slides. */
(function () {
	'use strict';
	var K = window.K, $ = K.$, $$ = K.$$, D = K.data, P = D.page, body = document.body;
	function quiet() { document.documentElement.classList.toggle('fx-calm', K.reduced()); }
	quiet(); addEventListener('hashchange', quiet);

	/* the kit's iPhone frame does not scroll by itself; a finger must still be able to scroll the page */
	if (K.device === 'iphone' && K.scroller) { K.scroller.style.overflowY = 'auto'; K.scroller.style.scrollbarWidth = 'none'; }

	/* ---- small helpers ---- */
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function put(at) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) at.appendChild(arguments[i]); return at; }
	var SIGN = { GBP: '£', INR: '₹', USD: '$', EUR: '€' };
	function money(f) { if (!f) return ''; var n = Math.round(+f.amount); return (n < 0 ? '−' : '') + (SIGN[f.currency] || '') + Math.abs(n).toLocaleString(f.currency === 'INR' ? 'en-IN' : 'en-GB'); }
	function pounds(l) { return l.fig && l.fig.currency === 'GBP' ? l.fig : l.alt || l.fig; }
	function num(l) { var f = pounds(l); return f ? +f.amount : 0; }
	function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
	function text(n) { return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; }
	var live = put(body, el('p', 'sr-only')).lastChild; live.setAttribute('role', 'status');
	function speak(s) { if (live.textContent !== s) live.textContent = s; }
	/* where the reader can see: under the island and above the tab bar on the iPhone */
	function room() {
		if (K.device === 'iphone') return { l: 10, r: 392, t: 62, b: 874 - 114 };
		if (K.device === 'phone') return { l: 10, r: innerWidth - 10, t: 8, b: innerHeight - 84 };
		return { l: 12, r: innerWidth - 12, t: 8, b: innerHeight - 12 };
	}

	/* ---- the readout that follows the finger ---- */
	var say = el('div', 'mp fx-say'), sayName = el('span'), sayRow = el('span'), sayFig = el('b'), sayShare = el('em'), sayTip = el('i');
	say.setAttribute('aria-hidden', 'true'); put(say, sayName, put(sayRow, sayFig, sayShare), sayTip); body.appendChild(say);
	function tell(x, top, bottom, name, fig, more, touch) {
		sayName.textContent = name; sayFig.textContent = fig || ''; sayShare.textContent = more || '';
		var v = room(), w = say.offsetWidth, h = say.offsetHeight, gap = touch ? 26 : 14;
		var left = clamp(x - w / 2, v.l, v.r - w), y = top - h - gap, under = y < v.t;
		if (under) y = bottom + gap;
		say.classList.toggle('under', under);
		say.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(y) + 'px)';
		sayTip.style.transform = 'translateX(' + Math.round(clamp(x - left - 6, 12, w - 24)) + 'px) rotate(45deg)';
		say.classList.add('in');
	}
	function hush() { say.classList.remove('in'); }

	/* ---- the bars ---- */
	var bars = [];
	function swell(bar, i) {
		bar.parts().forEach(function (p, j) {
			var gap = i < 0 ? 9 : Math.abs(j - i), w = p.el.offsetWidth || 1;
			p.el.classList.add('fx-part');
			p.el.classList.toggle('fx-on', gap === 0); p.el.classList.toggle('fx-near', gap === 1);
			if (!bar.ring) p.el.style.transform = gap === 0 ? 'scale(' + Math.max(1, 12 / w) + ',' + bar.tall + ')' : gap === 1 ? 'scale(1,' + (1 + (bar.tall - 1) * 0.35) + ')' : '';
			(p.rows || []).forEach(function (r) { r.classList.toggle('fx-row', gap === 0); });
		});
		bar.now = i;
	}
	/* the part under x; a sliver counts as at least 16 px, so a finger can stop on it */
	function under(bar, x) {
		var list = bar.parts(), r = bar.node.getBoundingClientRect(), ws = list.map(function (p) { return Math.max(16, p.el.offsetWidth); });
		var all = ws.reduce(function (a, b) { return a + b; }, 0), at = clamp((x - r.left) / r.width, 0, 0.9999) * all, i = 0;
		while (i < ws.length - 1 && at >= ws[i]) at -= ws[i++];
		return i;
	}
	function show(bar, i, x, touch) {
		var p = bar.parts()[i]; if (!p) return;
		if (bar.now !== i) { swell(bar, i); speak(p.name + ', ' + p.fig + (p.more ? ', ' + p.more : '')); }
		if (bar.ring) return bar.ring(p);
		var r = bar.node.getBoundingClientRect(), grow = r.height * (bar.tall - 1);
		tell(x, r.top - (bar.middle ? grow / 2 : grow), r.bottom, p.name, p.fig, p.more, touch);
	}
	function rest(bar) { if (bar.now >= 0) { swell(bar, -1); if (bar.ring) bar.ring(null); } hush(); }
	function restAll() { bars.forEach(rest); lines.forEach(function (l) { l(); }); hush(); }
	function track(node, move, end, press) {
		var from = null;
		node.addEventListener('pointerdown', function (e) { from = { x: e.clientX, y: e.clientY }; move(e); });
		node.addEventListener('pointermove', move);
		node.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') end(); });
		node.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') end(); if (from && press && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 8) press(e); from = null; });
		node.addEventListener('pointercancel', function () { from = null; end(); });
	}
	function addBar(bar) {
		if (!bar.node) return; bar.now = -1; bars.push(bar);
		track(bar.node, function (e) { var i = bar.at ? bar.at(e) : under(bar, e.clientX); if (i < 0) rest(bar); else show(bar, i, e.clientX, e.pointerType === 'touch'); }, function () { rest(bar); },
			function () { var p = bar.parts()[bar.now]; if (p && p.rows && p.rows[0] && bar.pick) pick(p.rows[0]); });
		swell(bar, -1);
	}
	/* a short press picks the part, as the app does today */
	function pick(row) { var was = row.classList.contains('on'); $$('.' + row.classList[0] + '.on').forEach(function (n) { n.classList.remove('on'); n.setAttribute('aria-pressed', 'false'); }); row.classList.toggle('on', !was); row.setAttribute('aria-pressed', String(!was)); }

	/* Assets and Debts: the one bar, and the lists that name its parts */
	var owner = false, chart = D.summary && D.summary.chart;
	function sw() { return chart.switches[owner ? 1 : 0]; }
	function same(row, label) { return text($('.mp-w6', row)).replace(/ · \d+$/, '') === label; }
	function chartParts() {
		var segs = $$('.pc-bar .pc-seg'), rows = $$('.pc-lrow'), also = $$('.l5-kth');
		return sw().parts.slice(0, segs.length).map(function (p, i) {
			return { el: segs[i], name: p.label, fig: money(p.fig), more: p.shareText, rows: rows.filter(function (r) { return same(r, p.label); }).concat(also.filter(function (r) { return same(r, p.label); })) };
		});
	}
	function addChart() { bars = bars.filter(function (b) { return b.id !== 'chart'; }); addBar({ id: 'chart', node: $('.pc-bar'), tall: 1.34, pick: true, parts: chartParts }); }
	if (chart) addChart();

	/* Home: ours and owed, the payouts, the ring */
	if (P) {
		var two = $('.hm-two');
		if (two) {
			var ours = el('b'), owed = el('b'), m0 = P.months[0]; ours.style.flex = String(1 - m0.owedShare); owed.style.flex = String(m0.owedShare); put(two, ours, owed);
			addBar({ node: two, tall: 1.9, middle: true, parts: function () { return [{ el: ours, name: 'Ours, the net worth', fig: money(m0.net), more: m0.oursPct }, { el: owed, name: 'Owed', fig: money(m0.owed), more: m0.owedPct }]; } });
			[ours, owed].forEach(function (n) { n.style.transformOrigin = '50% 50%'; });
		}
		var strip = $('.hm-strip');
		if (strip) addBar({
			node: strip, tall: 2.5, middle: true, parts: function () {
				var row = $$('.hm-days .hm-row'); return $$('i', strip).slice(0, P.payouts.items.length).map(function (n, i) { var p = P.payouts.items[i], r = row[i] && row[i].closest('.hm-day'); return { el: n, name: p.place, fig: money(p.gets), more: p.day, rows: r ? [r] : [] }; });
			}
		});
		var ring = $('.hm-ring'), mid = ring && $('.hm-mid', ring);
		if (mid) {
			var midSpan = $('span', mid), midB = $('b', mid), midWas = [text(midSpan), text(midB)], midFig = put(mid, el('small')).lastChild, kinds = P.picks[0].own.kinds;
			addBar({
				node: ring, tall: 1, parts: function () { var arcs = $$('.hm-arc', ring), rows = $$('.hm-kr'); return kinds.slice(0, arcs.length).map(function (k, i) { return { el: arcs[i], name: k.label, fig: money(k.fig), more: k.pct, rows: [rows[i]] }; }); },
				at: function (e) {
					var r = ring.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < r.width * 0.2) return -1;
					var a = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1, i = 0; while (i < kinds.length - 1 && a > kinds[i].share) a -= kinds[i++].share; return i;
				},
				ring: function (p) { midSpan.textContent = p ? p.name : midWas[0]; midB.textContent = p ? p.more : midWas[1]; midFig.textContent = p ? p.fig : ''; }
			});
		}
	}

	/* ---- the lines: a rule and a knob under the finger, the month and its figure above it ---- */
	var lines = [];
	function addLine(box, count, at, tellAt, own) {
		if (!box) return;
		var rule = el('div', 'fx-rule'), knob = el('u'), i = -1; rule.appendChild(knob); rule.hidden = true; if (!own) { box.style.position = 'relative'; box.appendChild(rule); }
		function go(k, x, touch) {
			i = clamp(k, 0, count - 1); var r = box.getBoundingClientRect(), p = at(i);
			if (own) own(i); else { rule.hidden = false; rule.style.transform = 'translateX(' + p.x * r.width + 'px)'; knob.style.transform = 'translateY(' + (1 - p.y) * r.height + 'px)'; }
			var t = tellAt(i); tell(x == null ? r.left + p.x * r.width : x, r.top + (1 - p.y) * r.height - 8, r.top + (1 - p.y) * r.height + 8, t[0], t[1], t[2], touch); speak(t.join(' ')); box.setAttribute('aria-valuenow', i); box.setAttribute('aria-valuetext', t.join(' '));
		}
		function off() { if (i < 0) return; i = -1; rule.hidden = true; if (own) own(0); box.setAttribute('aria-valuenow', 0); hush(); }
		track(box, function (e) { var r = box.getBoundingClientRect(); go(Math.round((e.clientX - r.left) / r.width * (count - 1)), e.clientX, e.pointerType === 'touch'); }, off);
		box.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (d) { e.preventDefault(); go(Math.max(0, i) + d); } });
		box.addEventListener('blur', off); lines.push(off);
	}
	if (P && $('.hm-plot')) {
		var plot = $('.hm-plot'), cur = $('.hm-cur', plot), up = $('.hm-up', plot), nowText = $('[data-testid="mp.home.month"]'), dOwed = $('[data-testid="mp.home.owed"]'), dNet = $('[data-testid="mp.home.net"]'), hero = $('.hm-panel');
		var loanV = $$('.hm-loan').map(function (n) { var v = $('.hm-v', n); return { v: v, was: text(v), bar: $('.hm-bar i', n) }; });
		addLine(plot, P.months.length, function (i) { return { x: i / (P.months.length - 1), y: P.months[i].up }; }, function (i) { return [P.months[i].label, money(P.months[i].owed), 'owed']; }, function (i) {
			var m = P.months[i]; if (hero) hero.classList.add('hm-still');
			cur.style.transform = 'translateX(' + i / (P.months.length - 1) * 100 + '%)'; up.style.transform = 'translateY(' + (1 - m.up) * 100 + '%)';
			nowText.textContent = m.label; dOwed.textContent = money(m.owed); dNet.textContent = money(m.net);
			loanV.forEach(function (l, j) { var a = P.loans[j].left, v = a[Math.min(i, a.length - 1)]; if (!v) return; if (l.v.firstChild && l.v.firstChild.nodeType === 3) l.v.firstChild.data = money(v.fig); else l.v.textContent = money(v.fig); if (l.bar) l.bar.style.transform = 'translateX(' + (v.share - 1) * 100 + '%)'; });
		});
	}
	var run = D.summary && D.summary.runoff;
	if (run) addLine($('.rc-box'), run.months.length, function (i) { var v = run.value[i]; return { x: Array.isArray(v) ? v[0] : v.x, y: Array.isArray(v) ? v[1] : v.y }; }, function (i) { return [run.months[i].label, money(run.months[i].left), 'still owed']; });

	/* ---- hold a row: what is inside it, drawn from what the page holds ---- */
	function split(title, list) {
		var all = list.reduce(function (a, l) { return a + num(l); }, 0), box = el('div'), bar = el('div', 'fx-split'), keys = el('div', 'fx-keys'); if (!all) return null;
		list.forEach(function (l) { var i = el('i'); i.style.flex = String(num(l) / all); bar.appendChild(i); put(keys, put(el('span'), el('u'), document.createTextNode(l.label), el('b', '', money(pounds(l))))); });
		return put(box, el('h4', '', title), bar, keys);
	}
	function lines3(title, list) {
		var top = Math.max.apply(null, list.map(num)), box = put(el('div'), el('h4', '', title));
		list.slice(0, 4).forEach(function (l) { var r = put(el('div', 'fx-line'), el('span', '', l.label || l.name), el('b', '', money(pounds(l)))), i = el('i'); i.style.width = Math.max(1.5, num(l) / top * 100) + '%'; put(r, i); box.appendChild(r); });
		return box;
	}
	/* a loan's own months, from the schedule the page already has */
	function curve(shares, from, to) {
		var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'), b = document.createElementNS(NS, 'line'), n = shares.length - 1;
		s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'fx-curve');
		p.setAttribute('d', shares.map(function (v, i) { return (i ? 'L' : 'M') + (i / n * 100).toFixed(2) + ' ' + ((1 - v) * 96 + 2).toFixed(2); }).join(''));
		b.setAttribute('x1', 0); b.setAttribute('x2', 100); b.setAttribute('y1', 99); b.setAttribute('y2', 99); s.appendChild(b); s.appendChild(p);
		return put(el('div'), s, put(el('div', 'fx-ends'), el('span', '', from), el('span', '', to)));
	}
	function falls(shares, labels, now, end) {
		var last = shares.findIndex(function (v) { return v <= 0.0005; }), cut = last > 0 ? shares.slice(0, last + 1) : shares, half = cut.findIndex(function (v) { return v <= 0.5; }), out = [curve(cut, now + ' today', end)];
		if (half > 0 && half < cut.length - 3) out.push(el('p', '', 'Half of it is paid by ' + labels[half] + '.')); return out;
	}
	function facts(p) {
		return (p.lists || []).map(function (l) { var f = l.lines.filter(function (x) { return x.fig; }); return f.length > 1 && l.kind === 'fact' ? split(l.title, f) : f.length ? lines3(l.title, l.lines) : null; });
	}
	var HOLD = '.hm-loan, .hm-days .hm-row, .hm-kr, .hm-wr, .l5-kth, .pc-lrow, a.rr';
	function inside(row) {
		var i, p, q, name;
		if (row.matches('.hm-loan')) {
			p = P.loans[$$('.hm-loan').indexOf(row)]; if (!p) return null; q = p.left.map(function (l) { return l.share; });
			var flat = q[q.length - 1] > 0.9;
			return { name: p.name, fig: money(p.left[0].fig), note: (p.payment ? money(p.payment) + (p.payment.post || '') + ', ' : '') + p.ends.replace(/^E/, p.payment ? 'e' : 'E'), parts: flat ? [curve(q, money(p.left[0].fig) + ' today', 'stays as it is')] : falls(q, P.months.map(function (m) { return m.label; }), money(p.left[0].fig), p.endLabel) };
		}
		if (row.matches('.hm-row')) {
			i = $$('.hm-days .hm-row').indexOf(row); p = P.payouts.items[i]; if (!p) return null;
			var bar = el('div', 'fx-split'), all = P.payouts.total;
			P.payouts.items.forEach(function (x, j) { var n = el('i', j === i ? 'now' : j > i ? 'off' : 'fx-in'); n.style.flex = x.gets.amount; bar.appendChild(n); });
			return { name: p.name, fig: money(p.gets), note: p.whose + ', ' + p.day + ', ' + p.wait, parts: [put(el('div'), el('h4', '', i ? 'With the ' + (i === 1 ? 'one' : i) + ' before it' : 'The first of ' + P.payouts.items.length), bar, el('p', '', i ? money(p.soFar) + ' of ' + money(all) + ' has paid out by then' : money(all) + ' in all, once the other ' + (P.payouts.items.length - 1) + ' pay out'))] };
		}
		if (row.matches('.hm-kr, .hm-wr')) {
			name = text($('.hm-n', row)); var a = P.picks[0], k = a.own.kinds.concat(a.whose.members, a.whose.countries).filter(function (x) { return x.label === name; })[0]; q = k && P.picks.filter(function (x) { return x.id === k.id; })[0]; if (!q) return null;
			return { name: name, fig: money(k.fig), note: k.pct + ' of what we own', parts: row.matches('.hm-kr') ? [split('Whose', q.whose.members.filter(num)), split('Where', q.whose.countries.filter(num)), lines3('Largest first', q.largest.rows.slice(0, 3))] : [lines3('Largest first', q.largest.rows.slice(0, 4))] };
		}
		name = text($('.mp-w6', row)).replace(/ · \d+$/, ''); p = (row.matches('.pc-lrow') ? sw() : chart.switches[0]).parts.filter(function (x) { return x.label === name; })[0]; if (!p) return null;
		var out = [], id = p.id;
		if (run && !(owner && row.matches('.pc-lrow'))) {
			q = run.months.map(function (m) { var l = m.loans.filter(function (x) { return x.id === id; })[0]; return l ? +l.fig.amount : 0; }); var top = Math.max.apply(null, q);
			if (top > 0 && q[q.length - 1] <= top * 0.02) { var gone = q.findIndex(function (v) { return v <= 0; }); out = falls(q.map(function (v) { return v / top; }), run.months.map(function (m) { return m.label; }), money(p.fig), gone > 0 ? run.months[gone].label : run.months[q.length - 1].label); }
		}
		return { name: p.label, fig: money(p.fig), note: p.sub || p.head || p.shareText, parts: out.concat(facts(p).filter(function (x, j) { return x && !(p.lists[j].title === 'Payment'); })) };
	}
	var peek = null;
	function fold() {
		if (!peek) return; var p = peek; peek = null; p.row.classList.remove('fx-up', 'fx-down'); if (!p.row.classList.contains('hm-loan')) p.row.removeAttribute('aria-expanded');
		if (K.reduced()) return p.card.remove();
		var a = p.card.animate([{ clipPath: 'inset(-30px -30px -30px -30px round 18px)', transform: p.at }, { clipPath: p.shut, transform: p.at }], { duration: 170, easing: K.ease.out, fill: 'forwards' }); a.onfinish = a.oncancel = function () { p.card.remove(); };
	}
	function unfold(row, x) {
		if (peek && peek.row === row) return; fold(); var s = inside(row); if (!s) return row.classList.remove('fx-down');
		hush(); bars.forEach(function (b) { if (!b.ring) rest(b); });
		var card = el('div', 'mp fx-peek'); put(card, put(el('header'), el('span', '', s.name), el('b', '', s.fig)), el('p', '', s.note)); s.parts.forEach(function (n) { if (n) card.appendChild(n); });
		card.setAttribute('aria-hidden', 'true'); body.appendChild(card);
		var v = room(), q = row.getBoundingClientRect(), pad = row.matches('.hm-loan, .hm-row, a.rr') ? 9 : 0, r = { left: q.left - pad, right: q.right + pad, top: q.top - pad, bottom: q.bottom + pad, width: q.width + 2 * pad }, desk = K.device === 'desk', w = desk ? 340 : Math.min(r.width, v.r - v.l), left, top, shut;
		card.style.width = w + 'px'; var h = card.offsetHeight, tallest = desk ? v.b - v.t : Math.max(v.b - r.bottom, r.top - v.t) - 12;
		/* on a phone the row stays in sight: the last part is left out when there is no room for it */
		while (h > tallest && card.children.length > 3) { card.lastChild.remove(); h = card.offsetHeight; }
		if (desk && r.right + 14 + w <= v.r) { left = r.right + 14; top = clamp(r.top - 6, v.t, v.b - h); shut = 'inset(0 100% 0 0 round 18px)'; }
		else if (desk && r.left - 14 - w >= v.l) { left = r.left - 14 - w; top = clamp(r.top - 6, v.t, v.b - h); shut = 'inset(0 0 0 100% round 18px)'; }
		else { left = clamp(desk && x ? x - w / 2 : r.left, v.l, v.r - w); var below = r.bottom + 10 + h <= v.b || v.b - r.bottom > r.top - v.t; top = below ? Math.min(r.bottom + 10, Math.max(r.bottom + 6, v.b - h)) : Math.max(v.t, r.top - 10 - h); shut = below ? 'inset(0 0 100% 0 round 18px)' : 'inset(100% 0 0 0 round 18px)'; }
		var at = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)'; card.style.transform = at;
		row.classList.remove('fx-down'); row.classList.add('fx-up'); peek = { row: row, card: card, at: at, shut: shut };
		K.play(card, [{ clipPath: shut, transform: at }, { clipPath: 'inset(-30px -30px -30px -30px round 18px)', transform: at }], 280, { easing: K.ease.sheet });
		$$('.fx-split i, .fx-line i', card).forEach(function (n, i) { K.play(n, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 300, { delay: 60 + Math.min(i, 8) * 22 }); });
		speak('Inside ' + s.name + ': ' + s.fig + ', ' + s.note + '. ' + $$('.fx-keys span, .fx-line, .fx-ends, .fx-peek p + div > p', card).map(function (n) { return Array.prototype.map.call(n.childNodes, function (c) { return c.textContent; }).filter(Boolean).join(' '); }).join(', '));
	}
	var timer = 0, hold = null, eat = false;
	function rowOf(t) { return t && t.closest ? t.closest(HOLD) : null; }
	function calm() { clearTimeout(timer); if (hold) hold.row.classList.remove('fx-down'); hold = null; }
	function dress() { $$(HOLD).forEach(function (r) { r.classList.add('fx-hold'); var b = r.matches('button,a') ? r : $('a.hm-open', r); if (b) { b.setAttribute('aria-keyshortcuts', 'Space'); b.setAttribute('draggable', 'false'); } }); }
	dress();
	document.addEventListener('pointerdown', function (e) {
		eat = false; var row = rowOf(e.target); calm(); if (!row || e.button || (e.target.closest('.hm-pill') && row.matches('.hm-loan'))) return;
		if (peek && peek.row === row && e.pointerType === 'mouse') { eat = false; return; }
		hold = { row: row, x: e.clientX, y: e.clientY }; var x = e.clientX;
		row.classList.add('fx-down'); timer = setTimeout(function () { eat = true; unfold(row, x); }, 450);
	});
	document.addEventListener('pointermove', function (e) {
		if (hold && !eat) { if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 8) calm(); return; }
		if (e.pointerType !== 'mouse' || e.buttons) return;
		/* a mouse at rest on a row: the part swells at once, the preview comes when it stays still */
		var row = rowOf(e.target), x = e.clientX; answer(row); clearTimeout(timer);
		if (peek && row !== peek.row) fold();
		if (row && !peek) timer = setTimeout(function () { unfold(row, x); }, 600);
	});
	['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function (e) { var held = eat; calm(); if (held || n === 'pointercancel') fold(); if (held && e.pointerType !== 'mouse') answer(null); }); });
	document.documentElement.addEventListener('pointerleave', function () { calm(); fold(); answer(null); });
	document.addEventListener('touchmove', function (e) { if (peek && eat) e.preventDefault(); }, { passive: false });
	document.addEventListener('contextmenu', function (e) { if (rowOf(e.target) && (hold || peek)) e.preventDefault(); });
	document.addEventListener('click', function (e) { if (eat) { eat = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
	(K.scroller || window).addEventListener('scroll', function () { if (!eat) { calm(); fold(); hush(); } }, { passive: true });
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape') { calm(); fold(); restAll(); return; }
		if (e.key !== ' ') return; var row = rowOf(document.activeElement); if (!row || document.activeElement.matches('.hm-pill')) return;
		e.preventDefault(); if (e.repeat) return; if (peek && peek.row === row) fold(); else unfold(row);
	});
	document.addEventListener('keyup', function (e) { if (e.key === ' ' && rowOf(document.activeElement) && !document.activeElement.matches('.hm-pill')) e.preventDefault(); });
	document.addEventListener('focusout', function () { if (peek && !eat) fold(); });
	/* the row under the mouse answers in its bar */
	var lit = null;
	function answer(row) {
		if (row === lit) return; lit = row;
		bars.forEach(function (b) { var i = -1; if (row) b.parts().forEach(function (p, j) { if ((p.rows || []).some(function (r) { return r === row || r.contains(row); })) i = j; }); if (i >= 0) { swell(b, i); if (b.ring) b.ring(b.parts()[i]); } else if (b.now >= 0 && !b.node.matches(':hover')) { swell(b, -1); if (b.ring) b.ring(null); } });
	}

	/* ---- the total turns into the next currency: only the digits that change ---- */
	function turn(node, to) {
		var from = text(node), up = K.reduced(); node.textContent = to; if (up || from === to) return;
		node.setAttribute('aria-label', to); node.textContent = '';
		for (var i = 0; i < to.length; i++) {
			var c = to[i], k = from.length - to.length + i, o = i === 0 ? from[0] : k > 0 ? from[k] : '', col = el('span', 'fx-col'), reel = el('span', '', c); col.appendChild(reel); node.appendChild(col);
			if (c !== o) { reel.appendChild(el('span', '', o || '\u00a0')); K.play(reel, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 320, { delay: (to.length - 1 - i) * 12, easing: K.ease.smooth }); }
		}
		var mine = (node.fxTurn = (node.fxTurn || 0) + 1); setTimeout(function () { if (node.fxTurn === mine) { node.textContent = to; node.removeAttribute('aria-label'); } }, 540);
	}
	function shown(node) { return node.getAttribute('aria-label') || text(node); }
	var big = $('.hm-big'), ccy = $('.hm-ccy'), cash = 'GBP';
	if (big && P) {
		var figs = {}, was = {}; P.total.figs.forEach(function (f) { figs[f.currency] = f; }); var btns = $$('button', ccy);
		btns.forEach(function (b) { was[b.dataset.currency] = { kids: Array.prototype.slice.call(b.childNodes), aria: b.getAttribute('aria-label') }; });
		var setCash = function (c) {
			var old = shown(big), to = money(figs[c].fig), size = parseFloat(getComputedStyle(big).fontSize); if (c === cash) return; big.textContent = old; cash = c;
			big.style.setProperty('--n', to.length); big.classList.toggle('long', to.length > 12); var now = parseFloat(getComputedStyle(big).fontSize);
			turn(big, to); K.play(big, [{ transformOrigin: '0 50%', transform: 'scale(' + size / now + ')' }, { transformOrigin: '0 50%', transform: 'none' }], 340);
			btns.forEach(function (b) {
				var mine = b.dataset.currency, back = mine === c, w = was[mine]; b.textContent = ''; b.classList.toggle('fx-was', back);
				if (back) { put(b, el('b', '', money(figs.GBP.fig)), el('small', '', 'back to pounds')); b.setAttribute('aria-label', 'Show the total in pounds: ' + money(figs.GBP.fig)); K.play(b, [{ transform: 'scale(0.96)' }, { transform: 'none' }], 240); }
				else { w.kids.forEach(function (n) { b.appendChild(n); }); b.setAttribute('aria-label', w.aria); }
			});
			speak('Total wealth ' + to);
		};
		ccy.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setCash(b.dataset.currency === cash ? 'GBP' : b.dataset.currency); });
	}
	var bigr = $('.bigr'), swapBack = null;
	if (bigr) {
		var lead = $('.mp-num-hero', bigr), alt = $('.mp-hl', bigr), pair = [text(lead), text(alt)], flipped = false, btn = el('button', 'fx-swap'); btn.type = 'button';
		bigr.parentNode.insertBefore(btn, bigr); btn.appendChild(bigr);
		var name = function () { btn.setAttribute('aria-label', shown(lead) + '. Show it in ' + (flipped ? 'pounds' : 'rupees')); };
		var swap = function () {
			flipped = !flipped; var a = pair[flipped ? 1 : 0], b = pair[flipped ? 0 : 1], w = bigr.parentNode.parentNode.clientWidth - 40; lead.textContent = shown(lead); alt.textContent = shown(alt); turn(lead, a); turn(alt, b);
			lead.style.fontSize = ''; if (lead.scrollWidth > w) lead.style.fontSize = Math.floor(parseFloat(getComputedStyle(lead).fontSize) * w / lead.scrollWidth) + 'px'; name(); speak(a);
		};
		btn.addEventListener('click', swap); name(); swapBack = function () { if (flipped) swap(); };
	}

	/* ---- the thumb slides, and can be dragged; the bar cuts itself again ---- */
	var seg = $('.pc-segc'), choose = null;
	if (seg && chart) {
		var opts = $$('.mp-seg-i', seg), thumb = el('span', 'fx-thumb'), card = seg.closest('.pc'), first = null, drag = null, state = K.states().filter(function (s) { return s === 'owner' || s === 'member'; })[0];
		seg.classList.add('fx-seg'); seg.insertBefore(thumb, seg.firstChild); thumb.style.width = 'calc((100% - ' + (4 + 2 * (opts.length - 1)) + 'px) / ' + opts.length + ')';
		choose = function (i) {
			opts.forEach(function (o, j) { o.classList.toggle('on', i === j); o.setAttribute('aria-pressed', String(i === j)); }); thumb.classList.remove('fx-drag'); thumb.style.transform = 'translateX(calc(' + i * 100 + '% + ' + i * 2 + 'px))';
			if (owner === (i === 1)) return; rest(bars.filter(function (b) { return b.id === 'chart'; })[0]); fold();
			var cuts = $$('.pc-seg', card).map(function (n) { return n.getBoundingClientRect(); });
			if (i === 1) { var other = K.state(state), sec = other && (other.querySelector('.pc') || other); if (!sec) return; var c2 = sec.querySelector('.pc-cols'), l2 = sec.querySelector('.pc-cht'); first = [$('.pc-cols', card), $('.pc-cht', card)]; first[0].replaceWith(c2); if (l2) first[1].replaceWith(l2); }
			else { $('.pc-cols', card).replaceWith(first[0]); $('.pc-cht', card).replaceWith(first[1]); }
			owner = i === 1; addChart(); dress(); hint();
			$$('.pc-seg', card).forEach(function (n, j) { var b = n.getBoundingClientRect(), a = cuts[j] || { left: b.right, width: 1 }; K.play(n, [{ transformOrigin: '0 0', transform: 'translateX(' + (a.left - b.left) + 'px) scaleX(' + a.width / b.width + ')' }, { transformOrigin: '0 0', transform: 'none' }], 340); });
			speak(sw().hidden);
		};
		seg.addEventListener('click', function (e) { var i = opts.indexOf(e.target.closest('.mp-seg-i')); if (i >= 0) choose(i); });
		seg.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, i: owner ? 1 : 0, on: false }; });
		seg.addEventListener('pointermove', function (e) { if (!drag || (e.pointerType === 'mouse' && !e.buttons)) { drag = null; return; } var d = e.clientX - drag.x, w = thumb.offsetWidth + 2; if (Math.abs(d) > 6) { drag.on = true; thumb.classList.add('fx-drag'); } if (drag.on) { drag.at = clamp(drag.i * w + d, 0, w * (opts.length - 1)); thumb.style.transform = 'translateX(' + drag.at + 'px)'; } });
		addEventListener('pointerup', function () { if (drag && drag.on) { eat = true; choose(Math.round(drag.at / (thumb.offsetWidth + 2))); setTimeout(function () { eat = false; }, 60); } drag = null; });
		addEventListener('pointercancel', function () { if (drag && drag.on) choose(owner ? 1 : 0); drag = null; });
	}
	/* one short line says what the bar and the rows do */
	function hint() { var l = $('.pc-cht p'); if (l && chart) l.textContent = sw().line + ' ' + (K.device === 'desk' ? 'Run along the bar. Rest on a row, or press Space, to look inside.' : 'Run a finger along the bar. Hold a row to look inside.'); }
	hint();
	var who = $('.hm-who .hm-sub span'); if (who) who.textContent = K.device === 'desk' ? 'Tap a bar to see only that part. Rest on it to look inside.' : 'Tap a bar to see only that part. Hold it to look inside.';

	/* a short press on a row does what it does today */
	document.addEventListener('click', function (e) {
		var r = e.target.closest('.pc-lrow, .hm-kr, .hm-wr'); if (r) { fold(); pick(r); return; }
		var k = e.target.closest('.l5-kth'); if (!k || !chart) return; fold(); clearTimeout(timer);
		var part = chart.switches[0].parts.filter(function (p) { return same(k, p.label); })[0], box = $('.l5-kinds'), openNow = k.getAttribute('aria-expanded') === 'true'; if (!part || !box) return;
		if (!box.fxRest) box.fxRest = Array.prototype.slice.call(box.childNodes);
		var s = openNow ? null : K.state('open-' + part.id), from = s && (s.querySelector('.l5-kinds') || null); box.textContent = '';
		(from ? Array.prototype.slice.call(from.childNodes) : box.fxRest).forEach(function (n) { box.appendChild(n); }); dress(); lit = null;
		var again = $$('.l5-kth', box).filter(function (n) { return same(n, part.label); })[0]; if (again) again.focus({ preventScroll: true });
	});

	K.onPlay(function () { calm(); fold(); restAll(); if (setCash && cash !== 'GBP') setCash('GBP'); if (swapBack) swapBack(); if (choose) choose(0); if (K.scroller) K.scroller.scrollTop = 0; });
})();
