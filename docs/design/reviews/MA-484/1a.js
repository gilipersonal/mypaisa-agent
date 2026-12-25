/* MA-483, 1a Turn the leaf over: the payout pressed opens where it stands, and only that one */
(function () {
	'use strict';
	var $ = K.$, $$ = K.$$, card = $('.hm-pay'), page = $('.mp-reveal'), open = null, MOVE = 380;
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	var live = el('p', 'sr-only'); live.setAttribute('role', 'status'); page.parentNode.insertBefore(live, page);
	var days = $$('.hm-day', card), parts = $$('.hm-strip u', card), items = [];

	/* each row becomes a button; each leaf gets its other side */
	days.forEach(function (day) {
		var cells = $$('[data-testid="mp.home.payout"]', day), first = items.length, leaf = $('.hm-leaf', day);
		cells.forEach(function (cell, i) {
			var a = $('.hm-row', cell), b = el('button', a.className + ' t1-row'), it = { of: [K.payouts[items.length]], day: day, cell: cell, press: b };
			b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.dataset.testid = a.dataset.testid;
			while (a.firstChild) b.appendChild(a.firstChild);
			a.replaceWith(b); cell.classList.add('t1-cell'); if (!i) cell.classList.add('t1-first');
			b.addEventListener('click', function () { set(open === it ? null : it); });
			items.push(it);
		});
		var one = items[first], p = one.of[0], back = el('span', 'hm-sheet t1-back');
		back.appendChild(el('em', '', p.day.replace(/ \d{4}$/, ''))); back.appendChild(el('b', '', p.days)); back.appendChild(el('small', '', 'days'));
		$('.hm-pad', day).appendChild(back);
		/* a day two deposits share: its leaf opens the two together, with their sum */
		var whole = one;
		if (cells.length > 1) { whole = { of: items.slice(first).map(function (x) { return x.of[0]; }), day: day, cell: $('.hm-body', day), press: leaf, all: true }; whole.cell.classList.add('t1-cell'); }
		leaf.removeAttribute('aria-pressed'); leaf.setAttribute('aria-expanded', 'false');
		leaf.setAttribute('aria-label', p.day + ', in ' + p.days + ' days. ' + (whole.all ? 'Show what the ' + cells.length + ' deposits pay together' : 'Show this payout'));
		leaf.addEventListener('click', function () { set(open && open.day === day && (open === whole || !whole.all) ? null : whole); });
	});

	function chevron() { return $('.hm-on svg', card).cloneNode(true); }
	function story(it) {
		var p = it.of[0], add = function (k) { return it.of.reduce(function (s, x) { return s + x[k]; }, 0); }, s = el('div', 't1-story');
		s.setAttribute('role', 'region'); s.setAttribute('aria-label', it.all ? 'Both payouts on ' + p.day : 'About this payout'); s.id = 't1-story';
		s.appendChild(el('p', 't1-what', (it.all ? it.of.length + ' deposits together, each for ' : '') + (it.all ? '1 yr' : '1 yr deposit') + ' at ' + p.rate + (it.all || $('.hm-by', it.press) ? '' : ', ' + p.whose)));
		var sum = el('dl', 't1-sum');
		[['put', 'put in'], ['+'], ['earned', 'earned by then'], ['='], ['gets', 'pays out']].forEach(function (x) {
			if (!x[1]) return sum.appendChild(el('span', '', x[0]));
			var d = el('div'); d.appendChild(el('dt', '', x[1])); d.appendChild(el('dd', '', K.pounds(add(x[0])))); sum.appendChild(d);
		});
		s.appendChild(sum);
		var t = el('div', 't1-time'), line = el('div', 't1-line'), run = el('div', 't1-run'), ends = el('div', 't1-ends');
		t.style.setProperty('--gone', p.gone / p.term);
		line.appendChild(el('i')); run.appendChild(el('b', '', 'Today')); run.appendChild(el('i'));
		[[p.opened, 'opened'], [p.day, 'pays out']].forEach(function (x) { var e = el('span'); e.appendChild(el('b', '', x[0])); e.appendChild(document.createTextNode(x[1])); ends.appendChild(e); });
		t.appendChild(run); t.appendChild(line); t.appendChild(ends); s.appendChild(t);
		var acts = el('div', 't1-acts'), rec = el('a', 't1-act', it.all ? 'Open Deposits' : 'Open this deposit'), see = el('button', 't1-act', 'See Home in Mar 2027');
		rec.href = '#'; rec.appendChild(chevron()); see.type = 'button'; see.addEventListener('click', march);
		acts.appendChild(rec); acts.appendChild(see); s.appendChild(acts);
		return s;
	}

	/* where everything stands now, mid-move or not */
	function places() {
		var m = new Map();
		$$('.mp-card, .mp-hero', page).forEach(function (n) { if (!n.closest('.hm-pay') || n === card) m.set(n, n.getBoundingClientRect()); });
		$$('.hm-day, .t1-cell, .hm-same, .t1-row, .hm-leaf', card).forEach(function (n) { m.set(n, n.getBoundingClientRect()); });
		return m;
	}
	function set(it, quiet) {
		var was = places(), old = open, press = (it || old || {}).press, y = press && press.getBoundingClientRect().top;
		K.stop(); $$('.t1-gone', card).forEach(function (n) { n.remove(); });
		var gone = old && old.story, ghostTop = 0;
		if (old) {
			ghostTop = gone.offsetTop;
			old.day.classList.remove('t1-open'); old.cell.classList.remove('t1-on'); old.press.removeAttribute('aria-controls');
			$$('[aria-expanded]', old.day).forEach(function (n) { n.setAttribute('aria-expanded', 'false'); });
			gone.remove(); gone.removeAttribute('id');
		}
		open = it;
		if (it) {
			it.day.classList.add('t1-open'); if (!it.all) it.cell.classList.add('t1-on');
			it.story = story(it); it.cell.appendChild(it.story);
			it.story.style.marginLeft = Math.round(it.day.getBoundingClientRect().left - it.cell.getBoundingClientRect().left) + 'px';
			it.press.setAttribute('aria-expanded', 'true'); it.press.setAttribute('aria-controls', 't1-story');
			if ($$('.t1-cell .t1-row', it.day).length === 1) $('.hm-leaf', it.day).setAttribute('aria-expanded', 'true');
		}
		parts.forEach(function (u, i) { u.classList.toggle('in', !!it && it.of.indexOf(K.payouts[i]) >= 0); });
		live.textContent = it ? K.pounds(it.of.reduce(function (s, x) { return s + x.gets; }, 0)) + ' on ' + it.of[0].day + ', in ' + it.of[0].days + ' days.' : old ? 'Closed.' : '';
		/* what was pressed stays under the finger; only what would be hidden below comes up */
		var sc = K.scroller;
		if (press && sc && !quiet) {
			sc.scrollTop += press.getBoundingClientRect().top - y;
			if (it) {
				var floor = innerHeight - (K.device === 'iphone' ? 122 : K.device === 'phone' ? 88 : 24), r = it.day.getBoundingClientRect(), roof = K.device === 'desk' ? 24 : K.device === 'iphone' ? 174 : 24;
				if (r.bottom > floor) sc.scrollTop += Math.min(r.bottom - floor, Math.max(0, r.top - roof));
			}
		}
		if (quiet || K.reduced()) return;
		move(was, it, old, gone, ghostTop);
	}
	function move(was, it, old, gone, ghostTop) {
		var now = places(), shift = new Map(), go = { easing: K.ease.sheet };
		function dy(n) { var a = was.get(n), b = now.get(n); return a && b && b.height ? a.top - b.top : 0; }
		now.forEach(function (b, n) {
			var a = was.get(n); if (!a || !b.height) return;
			var up = n.parentElement; while (up && !now.has(up)) up = up.parentElement;
			var d = dy(n) - (up ? dy(up) : 0), grew = b.height - a.height, keys = [{}, {}];
			if (Math.abs(d) > 0.5) { keys[0].transform = 'translateY(' + d + 'px)'; keys[1].transform = 'none'; }
			if (n.matches('.mp-card') && grew > 1) { keys[0].clipPath = 'inset(0 0 ' + grew + 'px 0 round 20px)'; keys[1].clipPath = 'inset(0 0 0 0 round 20px)'; }
			if (it && n === it.day && grew > 1) { keys[0].clipPath = 'inset(-10px -12px ' + grew + 'px -12px)'; keys[1].clipPath = 'inset(-10px -12px 0px -12px)'; }
			if (Object.keys(keys[0]).length) K.play(n, keys, MOVE, go);
		});
		if (gone) {
			gone.classList.add('t1-gone'); gone.style.top = ghostTop + 'px'; old.cell.appendChild(gone); gone.setAttribute('aria-hidden', 'true'); gone.inert = true;
			K.play(gone, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], MOVE, { easing: K.ease.sheet, fill: 'both' }).then(function () { gone.remove(); });
			if (!it || it.day !== old.day) turn(old.day, false);
		}
		if (!it) return;
		if (!old || it.day !== old.day) turn(it.day, true);
		K.play(it.story, [{ clipPath: 'inset(0 -12px 100% -12px)' }, { clipPath: 'inset(0 -12px 0 -12px)' }], MOVE, go);
		var g = it.of[0].gone / it.of[0].term, slow = { easing: K.ease.smooth, delay: 60 };
		K.play($('.t1-line i', it.story), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(' + g + ')' }], 720, slow);
		K.play($('.t1-run', it.story), [{ transform: 'translateX(0%)' }, { transform: 'translateX(' + g * 100 + '%)' }], 720, slow);
		parts.forEach(function (u) { if (u.classList.contains('in')) K.play(u, [{ transform: 'scaleX(0)' }, { transform: 'none' }], K.ms.base); });
	}
	/* the leaf turns over: the date on one side, the days left on the other */
	function turn(day, over) {
		var o = { easing: K.ease.spring }, f = $('.hm-face', day), b = $('.t1-back', day);
		K.play(f, over ? [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }] : [{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }], 560, o);
		K.play(b, over ? [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }] : [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], 560, o);
	}

	/* See Home in that month: the page as the app draws it then, and back to the same payout */
	var today = null;
	function amount(n) { return Number(n.textContent.replace(/[^\d]/g, '')); }
	function figures(at) { return $$('.hm-big, .hm-stats dd, .hm-figs dd', at); }
	function march() {
		var frag = K.state('at-march'), then = frag && $('.mp-reveal', frag); if (!then) return;
		K.stop(); $$('.t1-gone', card).forEach(function (n) { n.remove(); });
		var from = figures(page).map(amount); today = { nodes: Array.prototype.slice.call(page.childNodes), top: K.scroller.scrollTop };
		page.replaceChildren.apply(page, Array.prototype.slice.call(then.childNodes));
		roll(from); K.scroller.scrollTop = 0;
		live.textContent = 'Home in March 2027.';
		var all = $$('button', page).filter(function (n) { return n.textContent.trim() === 'Back to today'; });
		all.forEach(function (n) { n.addEventListener('click', function () { back(true); }); }); if (all[0]) all[0].focus({ preventScroll: true });
		var dock = $('.hm-dock', page), ctl = $('.hm-ctl', page);
		if (dock && ctl) { dock.classList.remove('on'); new IntersectionObserver(function (e) { dock.classList.toggle('on', !e[e.length - 1].isIntersecting && ctl.getBoundingClientRect().bottom < 200); }).observe(ctl); }
	}
	function roll(from) { figures(page).forEach(function (n, i) { var to = amount(n); if (from[i] !== undefined && from[i] !== to) K.roll(n, from[i], to, K.pounds, 600); }); }
	function back(moving) {
		if (!today) return; K.stop();
		var t = today; today = null; page.replaceChildren.apply(page, t.nodes); K.scroller.scrollTop = t.top;
		live.textContent = 'Back to today.';
		if (moving && open) open.press.focus({ preventScroll: true });
	}

	addEventListener('keydown', function (e) {
		if (e.key !== 'Escape') return;
		if (today) return back(true);
		if (open) { var p = open.press; set(null); p.focus({ preventScroll: true }); }
	});
	function show() {
		var sc = K.scroller, r = card.getBoundingClientRect(); if (!sc) return;
		sc.scrollTop += r.top - (K.device === 'iphone' ? 174 : K.device === 'phone' ? 72 : Math.max(24, (innerHeight - r.height) / 3));
	}
	K.onPlay(function () { back(); if (open) set(null, true); show(); K.later(function () { set(items[2]); }, 450); });
	show(); addEventListener('load', function () { if (!open) show(); });
})();
