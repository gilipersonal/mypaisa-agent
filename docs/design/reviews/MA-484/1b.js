/* MA-483, option 1b, Step forward: the payout you press opens alone. Its own calendar leaf grows from its place on the
   card into a large page; a flick, the arrows or the arrow keys turn the page to the next payout; closing sends it home. */
(function () {
	'use strict';
	var list = K.payouts, desk = K.device === 'desk', iphone = K.device === 'iphone';
	var MONTHS = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
	var spots = [], S = null, today = null;

	function make(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function icon(d) {
		var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
		s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'sf-ic'); p.setAttribute('d', d); s.appendChild(p); return s;
	}
	function button(cls, label, d) { var b = make('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); b.appendChild(icon(d)); return b; }
	function parts(p) { var d = p.day.split(' '); return { d: d[0], m: d[1], y: d[2] }; }
	function first(i) { return i === 0; }

	/* one page of the pad */
	function page(i) {
		var d = parts(list[i]), f = make('span', 'sf-page' + (list[i].on === list[0].on ? ' sf-next' : ''));
		f.append(make('em', '', d.m), make('b', '', d.d), make('small', '', d.y)); return f;
	}

	/* the card: every row, and every leaf, opens its own payout */
	function wire() {
		var i = 0; spots = [];
		K.$$('.hm-pay .hm-day').forEach(function (day) {
			var leaf = K.$('.hm-leaf', day), start = i;
			K.$$('[data-testid="mp.home.payout"]', day).forEach(function (cell) {
				var row = K.$('.hm-row', cell), me = i++;
				row.setAttribute('aria-haspopup', 'dialog');
				row.addEventListener('click', function (e) { e.preventDefault(); open(me, row); });
				spots[me] = { leaf: leaf, row: row };
			});
			var n = i - start, p = list[start];
			leaf.removeAttribute('aria-pressed'); leaf.setAttribute('aria-haspopup', 'dialog');
			leaf.setAttribute('aria-label', p.day + ', ' + p.wait + '. Open ' + (n > 1 ? 'the first of ' + n + ' payouts that day' : 'this payout'));
			leaf.addEventListener('click', function () { open(start, leaf); });
		});
	}
	function out(i) {
		K.$$('.sf-out').forEach(function (n) { n.classList.remove('sf-out'); });
		if (i != null) spots[i].leaf.classList.add('sf-out');
	}
	/* the big page's copy that flies between the card and the pop-up */
	function flier(i, at) {
		var c = make('div', 'mp sf-pad k-over sf-fly'); c.setAttribute('aria-hidden', 'true'); c.append(page(i), make('i', 'sf-ring'), make('i', 'sf-ring'));
		c.style.width = at.width + 'px'; c.style.height = at.height + 'px'; c.style.left = at.left + 'px'; c.style.top = at.top + 'px';
		document.body.appendChild(c); return c;
	}
	function from(small, big) { return 'translate(' + (small.left - big.left) + 'px,' + (small.top - big.top) + 'px) scale(' + small.width / big.width + ',' + small.height / big.height + ')'; }
	function small(i) { return K.$('.hm-face', spots[i].leaf).getBoundingClientRect(); }

	function build() {
		var s = { layer: make('div', 'mp sf-layer'), scrim: make('div', 'sf-scrim'), box: make('div', 'sf-box') };
		s.box.setAttribute('role', 'dialog'); s.box.setAttribute('aria-modal', 'true'); s.box.setAttribute('aria-labelledby', 'sf-place'); s.box.tabIndex = -1;
		var head = make('div', 'sf-head'); s.count = make('p', 'sf-count mp-num');
		s.shut = button('sf-round sf-shut', 'Close', 'M18 6 6 18M6 6l12 12'); head.append(s.count, s.shut);
		s.stage = make('div', 'sf-stage'); s.pad = make('div', 'sf-pad'); s.pad.setAttribute('aria-hidden', 'true');
		s.prev = button('sf-round', 'The payout before', 'm15 18-6-6 6-6'); s.next = button('sf-round', 'The next payout', 'm9 18 6-6-6-6');
		s.stage.append(s.prev, s.pad, s.next);
		s.text = make('div', 'sf-text');
		s.gets = make('p', 'sf-gets mp-num'); s.place = make('h2', 'sf-place'); s.place.id = 'sf-place'; s.who = make('p', 'sf-who');
		var sum = make('dl', 'sf-sum'), a = make('div'), b = make('div');
		s.put = make('dd', 'mp-num'); s.earned = make('dd', 'mp-num sf-up'); s.rate = make('dt');
		a.append(make('dt', '', 'Put in'), s.put); b.append(s.rate, s.earned); sum.append(a, b);
		var time = make('div', 'sf-time'), track = make('div', 'sf-track'), ends = make('div', 'sf-ends');
		s.fill = make('i'); track.appendChild(s.fill); s.left = make('b'); s.opened = make('span'); ends.append(s.opened, s.left); time.append(track, ends);
		s.text.append(s.gets, s.place, s.who, sum, time);
		var acts = make('div', 'sf-acts'); s.rec = make('a', 'mp-btn mp-btn-tinted', 'Open the deposit'); s.rec.href = '#';
		s.see = make('button', 'mp-btn mp-btn-plain'); s.see.type = 'button'; acts.append(s.rec, s.see);
		s.live = make('p', 'sr-only'); s.live.setAttribute('aria-live', 'polite');
		if (!desk) s.box.appendChild(make('div', 'sf-grab'));
		s.box.append(head, s.stage, s.text, acts, s.live); s.layer.append(s.scrim, s.box);
		s.shut.addEventListener('click', shut); s.scrim.addEventListener('click', shut);
		s.prev.addEventListener('click', function () { go(-1); }); s.next.addEventListener('click', function () { go(1); });
		s.see.addEventListener('click', function () { shut(); later(); });
		drag(s);
		return s;
	}

	/* everything the pop-up says about one payout; figures land by rolling from the one before */
	function fill(i, was) {
		var p = list[i], o = was == null ? null : list[was], d = parts(p), same = list.filter(function (x) { return x.on === p.on; });
		S.count.textContent = (i + 1) + ' of ' + list.length;
		S.place.textContent = p.place + ' '; S.place.appendChild(make('small', '', p.digits));
		S.who.textContent = p.whose + (same.length > 1 ? ' · ' + (same.indexOf(p) + 1) + ' of ' + same.length + ' that day' : '');
		S.rate.textContent = 'Earned at ' + p.rate; S.opened.textContent = 'Opened ' + p.opened; S.left.textContent = p.days + ' days left';
		S.see.textContent = 'See Home in ' + MONTHS[d.m];
		[['gets', p.gets], ['put', p.put], ['earned', p.earned]].forEach(function (f) { if (o) K.roll(S[f[0]], o[f[0]], f[1], K.pounds, 420); else S[f[0]].textContent = K.pounds(f[1]); });
		S.fill.style.transform = 'scaleX(' + p.gone / p.term + ')';
		S.prev.setAttribute('aria-disabled', String(first(i))); S.next.setAttribute('aria-disabled', String(i === list.length - 1));
		if (o) K.later(function () { if (S) S.live.textContent = (i + 1) + ' of ' + list.length + '. ' + p.day + ', ' + p.place + ', pays ' + K.pounds(p.gets) + '.'; }, 450);
		S.at = i; out(i);
		if (document.activeElement && document.activeElement.getAttribute('aria-disabled') === 'true') S.box.focus({ preventScroll: true });
	}

	function open(i, opener) {
		if (S) { if (S.closing) finish(); else return; }
		K.stop();
		var start = small(i);
		S = build(); S.opener = opener; S.began = i; S.pad.append(page(i), make('i', 'sf-ring'), make('i', 'sf-ring')); fill(i);
		document.body.appendChild(S.layer);
		var rest = document.getElementById('device') || K.$('.mp-app') || K.$('main'); S.rest = rest; rest.setAttribute('inert', '');
		S.box.focus({ preventScroll: true });
		if (S.box.scrollHeight > S.box.clientHeight + 1) S.box.classList.add('sf-long');
		var end = S.pad.getBoundingClientRect(), ms = 440;
		K.play(S.scrim, [{ opacity: 0 }, { opacity: 1 }], 240);
		K.play(S.box, desk ? [{ opacity: 0, transform: 'translateY(14px) scale(0.97)' }, { opacity: 1, offset: 0.2 }, { opacity: 1, transform: 'none' }] : [{ transform: 'translateY(100%)' }, { transform: 'none' }], desk ? 220 : 360, { easing: desk ? K.ease.smooth : K.ease.sheet });
		if (K.reduced()) return;
		var f = flier(i, end);
		K.play(S.pad, [{ opacity: 0 }, { opacity: 0 }], ms);
		K.play(f, [{ transform: from(start, end) }, { transform: 'none' }], ms, { easing: K.ease.spring, fill: 'both' }).then(function () { f.remove(); });
		K.play(S.fill, [{ transform: 'scaleX(0)' }, { transform: S.fill.style.transform }], 520, { delay: 120 });
	}

	/* a page turns over its binding: forward, the old one lifts away; back, the earlier one comes down over it */
	function go(by, tilt) {
		if (!S || S.closing) return;
		var was = S.at, i = was + by;
		if (i < 0 || i >= list.length) { K.play(S.text, [{ transform: 'none' }, { transform: 'translateX(' + -8 * by + 'px)' }, { transform: 'none' }], 220); return; }
		K.stop(); clean();
		var turn = list[was].on !== list[i].on, old = K.$('.sf-page:not(.k-turn)', S.pad);
		fill(i, was);
		K.play(S.fill, [{ transform: 'scaleX(' + list[was].gone / list[was].term + ')' }, { transform: S.fill.style.transform }], 420);
		K.play(S.text, [{ transform: 'translateX(' + 26 * by + 'px)' }, { transform: 'none' }], 300);
		if (!turn) return;
		var fresh = page(i); S.pad.replaceChild(fresh, old);
		if (K.reduced()) return;
		if (by > 0) {
			old.classList.add('sf-turn', 'k-turn'); S.pad.appendChild(old);
			K.play(old, [{ transform: 'rotateX(' + (tilt || 0) + 'deg)' }, { transform: 'rotateX(96deg)' }], 380, { easing: 'cubic-bezier(0.45, 0, 0.7, 0.6)', fill: 'both' }).then(function () { old.remove(); });
		} else {
			old.classList.add('sf-under', 'k-turn'); S.pad.insertBefore(old, fresh); fresh.classList.add('sf-turn');
			K.play(fresh, [{ transform: 'rotateX(96deg)' }, { transform: 'none' }], 420, { easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }).then(function () { old.remove(); fresh.classList.remove('sf-turn'); });
		}
	}
	function clean() {
		K.$$('.k-turn', S.pad).forEach(function (n) { n.remove(); });
		K.$$('.sf-page', S.pad).forEach(function (n) { n.classList.remove('sf-turn'); n.style.transform = ''; });
		S.text.style.transform = '';
	}

	/* the leaf goes back to its own day on the card, and the focus with it */
	function shut(how) {
		if (!S || S.closing) return;
		var dy = typeof how === 'number' ? how : 0;
		K.stop(); clean();
		var i = S.at, big = S.pad.getBoundingClientRect(), me = S;
		S.closing = true; S.box.style.transform = '';
		S.rest.removeAttribute('inert');
		var to = i === S.began ? S.opener : spots[i].row;
		var r = spots[i].leaf.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 110) spots[i].leaf.scrollIntoView({ block: 'center' });
		to.focus({ preventScroll: true });
		if (K.reduced()) { finish(); return; }
		var home = small(i), f = flier(i, big); S.pad.style.visibility = 'hidden'; S.layer.style.pointerEvents = 'none';
		Promise.all([
			K.play(f, [{ transform: 'none' }, { transform: from(home, big) }], 380, { easing: K.ease.smooth, fill: 'both' }),
			K.play(S.scrim, [{ opacity: 1 }, { opacity: 0 }], 260, { fill: 'both' }),
			K.play(S.box, desk ? [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.97)' }] : [{ transform: 'translateY(' + dy + 'px)' }, { transform: 'translateY(100%)' }], desk ? 160 : 280, { easing: K.ease.sheet, fill: 'both' })
		]).then(function () { if (S === me) finish(); f.remove(); });
	}
	function finish() { if (!S) return; S.rest.removeAttribute('inert'); S.layer.remove(); S = null; out(null); K.$$('.sf-fly').forEach(function (n) { n.remove(); }); }

	function keys(e) {
		if (!S || S.closing) return;
		if (e.key === 'Escape') { e.preventDefault(); shut(); }
		else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(1); }
		else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
		else if (e.key === 'Tab') {
			var all = K.$$('button:not([aria-disabled="true"]), a[href]', S.box), a = document.activeElement, one = all[0], end = all[all.length - 1];
			if (e.shiftKey && (a === one || !all.includes(a))) { e.preventDefault(); end.focus(); } else if (!e.shiftKey && a === end) { e.preventDefault(); one.focus(); }
		}
	}

	/* a finger or the mouse: sideways lifts the page and turns it, down puts the sheet away */
	function drag(s) {
		var d = null;
		s.box.addEventListener('pointerdown', function (e) {
			if (s.closing || e.button || e.target.closest('button, a')) return;
			d = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, way: '' };
		});
		s.box.addEventListener('pointermove', function (e) {
			if (!d || e.pointerId !== d.id) return;
			var x = e.clientX - d.x, y = e.clientY - d.y;
			if (!d.way) {
				if (Math.max(Math.abs(x), Math.abs(y)) < 8) return;
				d.way = Math.abs(x) > Math.abs(y) ? 'x' : (desk ? 'none' : 'y');
				if (d.way !== 'none') { K.stop(); clean(); s.box.setPointerCapture(d.id); }
			}
			if (d.way === 'x') {
				var by = x < 0 ? 1 : -1, i = s.at + by, can = i >= 0 && i < list.length, turn = can && list[i].on !== list[s.at].on, top = K.$('.sf-page:not(.k-turn)', s.pad);
				s.text.style.transform = K.reduced() ? '' : 'translateX(' + x * (can ? 0.14 : 0.06) + 'px)';
				d.tilt = turn && by > 0 ? Math.min(62, -x * 0.42) : 0;
				var under = K.$('.sf-under', s.pad);
				if (d.tilt && !under) { under = page(i); under.classList.add('sf-under', 'k-turn'); s.pad.insertBefore(under, top); }
				if (top && !K.reduced()) { top.classList.toggle('sf-turn', !!d.tilt); top.style.transform = d.tilt ? 'rotateX(' + d.tilt + 'deg)' : ''; }
			}
			if (d.way === 'y') s.box.style.transform = 'translateY(' + (y > 0 ? y : y * 0.12) + 'px)';
		});
		function up(e) {
			if (!d || e.pointerId !== d.id) return;
			var x = e.clientX - d.x, y = e.clientY - d.y, t = Math.max(1, e.timeStamp - d.t), was = d; d = null;
			if (e.type === 'pointercancel') { x = 0; y = 0; }
			if (was.way === 'x') {
				if (Math.abs(x) > 56 || (Math.abs(x) > 20 && Math.abs(x) / t > 0.4)) go(x < 0 ? 1 : -1, was.tilt);
				else {
					var top = K.$('.sf-page:not(.k-turn)', s.pad); clean();
					if (was.tilt) K.play(top, [{ transform: 'rotateX(' + was.tilt + 'deg)' }, { transform: 'none' }], 220);
					K.play(s.text, [{ transform: 'translateX(' + x * 0.14 + 'px)' }, { transform: 'none' }], 220);
				}
			}
			if (was.way === 'y') {
				if (y > 110 || (y > 24 && y / t > 0.5)) shut(y);
				else { s.box.style.transform = ''; K.play(s.box, [{ transform: 'translateY(' + (y > 0 ? y : y * 0.12) + 'px)' }, { transform: 'none' }], 260); }
			}
		}
		s.box.addEventListener('pointerup', up); s.box.addEventListener('pointercancel', up);
	}

	/* Home on the payout's month, as the app draws it; its own buttons bring today back */
	function hero() { return K.$('[data-testid="mp.home.hero"]'); }
	function later() {
		var t = K.state('at-march'), h = t && t.querySelector('[data-testid="mp.home.hero"]'); if (!h || today) return;
		today = hero(); today.replaceWith(h); K.scroller.scrollTop = 0;
		h.addEventListener('click', function (e) { if (e.target.closest('.hm-back, .hm-step')) back(); });
	}
	function back() { if (today) { hero().replaceWith(today); today = null; } }

	function show() {
		var c = K.$('.hm-pay'), r = c.getBoundingClientRect(), t = K.scroller.getBoundingClientRect().top;
		K.scroller.scrollTop += r.top - t - (desk ? 90 : iphone ? 110 : 70);
	}
	document.addEventListener('keydown', keys);
	wire(); show(); requestAnimationFrame(show); addEventListener('load', show);
	K.onPlay(function () { finish(); back(); show(); K.later(function () { if (!S) open(2, spots[2].row); }, 350); });
})();
