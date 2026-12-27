/* MA-489, 1b The real thing: the object turns over, its edge answers a finger, its details are corrected where they stand */
(function () {
	'use strict';
	var $ = K.$, $$ = K.$$, d = K.data, rec = $('#rec'), obj = $('.b-obj', rec), book = obj.classList.contains('b-book'), NS = 'http://www.w3.org/2000/svg';
	var TURN = 660, hidden = false;
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function icon(name) { var s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); s.setAttribute('class', 'lc lc-s'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + name); s.appendChild(u); return s; }
	function ib(name, label) { var b = el('button', 'b-ib'); b.type = 'button'; b.setAttribute('aria-label', label); b.appendChild(icon(name)); return b; }
	var live = el('p', 'sr-only'); live.setAttribute('role', 'status'); rec.appendChild(live);
	function calm() { rec.classList.toggle('calm', K.reduced()); } calm(); addEventListener('hashchange', calm);
	function rupees(n) { var s = String(Math.round(n)), t = s.slice(-3), h = s.slice(0, -3); while (h) { t = h.slice(-2) + ',' + t; h = h.slice(0, -2); } return '\u20b9' + t; }
	function mask(t) { return hidden ? '\u2022\u2022\u2022\u2022' : t; }

	/* ---- turning over. The angle runs 0 to 180. A sheet closes on to its left edge and opens from it with its other side; a
	   passbook's page turns about the sewn spine, which stands upright on a laptop and lies across on a phone. Each side is only
	   ever drawn between edge-on and flat, so nothing is seen mirrored. */
	var over = false, front = $(book ? '.b-a2' : '.b-a', obj), back = $(book ? '.b-b1' : '.b-b', obj), still = book ? [$('.b-a1', obj), $('.b-b2', obj)] : [];
	function ease(t) { t = Math.pow(t, 0.82); return t * t * (3 - 2 * t); }
	var going = null;
	function angle() { if (!going) return over ? 180 : 0; var p = Math.min(1, (performance.now() - going.t0) / going.ms); return going.from + (going.to - going.from) * (going.held ? 1 - Math.pow(1 - p, 3) : ease(p)); }
	function turn() {
		var held = obj.contains(document.activeElement), from = angle(), mid = !!going, cell = book ? front.parentNode : null, side = $('.b-side', rec);
		var spine = book && cell.offsetTop > 40, was = [cell ? cell.getBoundingClientRect().top - obj.getBoundingClientRect().top : 0, side.getBoundingClientRect().top - rec.getBoundingClientRect().top];
		going = null; K.stop(); if (open) open(false);
		over = !over; rest();
		var now = $$('.b-ear', obj).filter(function (e) { return !e.closest('[inert]'); })[0];
		if (held && now) now.focus({ preventScroll: true });
		live.textContent = over ? 'Turned over. Key details.' : 'Turned back.';
		if (K.reduced()) return;
		var to = over ? 180 : 0, ms = mid ? Math.max(220, TURN * Math.abs(to - from) / 180) : TURN, n = 36, f = [], b = [], c = [], s = [], w = front.offsetWidth, tall = back.offsetHeight;
		var by = spine ? was[0] - cell.offsetTop : 0, down = was[1] - (side.getBoundingClientRect().top - rec.getBoundingClientRect().top), per = 'perspective(' + (spine ? 3200 : book ? 2600 : 2200) + 'px) ';
		for (var i = 0; i <= n; i++) {
			var p = mid ? 1 - Math.pow(1 - i / n, 3) : ease(i / n), a = from + (to - from) * p, x = Math.min(a, 90), y = Math.max(a, 90) - 180, k;
			if (spine) k = ['50% 0', per + 'rotateX(' + x + 'deg)', '50% 100%', 'translateY(' + (cell.offsetTop + by * (1 - p) - tall) + 'px) ' + per + 'rotateX(' + y + 'deg)'];
			else if (book) k = ['0 50%', per + 'rotateY(' + -x + 'deg)', '100% 50%', per + 'rotateY(' + -y + 'deg)'];
			else k = ['0 50%', per + 'rotateY(' + x + 'deg)', '100% 50%', 'translateX(' + (a <= 90 ? -w : -w * (1 - Math.abs(Math.cos(a * Math.PI / 180)))) + 'px) ' + per + 'rotateY(' + y + 'deg)'];
			f.push({ transformOrigin: k[0], transform: k[1], visibility: 'visible', zIndex: 3 }); b.push({ transformOrigin: k[2], transform: k[3], visibility: 'visible', zIndex: 3 });
			c.push({ transform: 'translateY(' + by * (1 - p) + 'px)' }); s.push({ transform: 'translateY(' + down * (1 - p) + 'px)' });
		}
		var me = going = { from: from, to: to, t0: performance.now(), ms: ms, held: mid }, o = { easing: 'linear' };
		K.play(front, f, ms, o); K.play(back, b, ms, o).then(function () { if (going === me) going = null; });
		still.forEach(function (n) { K.play(n, [{ visibility: 'visible' }, { visibility: 'visible' }], ms, o); });
		if (by) K.play(cell, c, ms, o);
		if (Math.abs(down) > 1) K.play(side, s, ms, o);
	}
	function rest() {
		obj.classList.toggle('over', over);
		$$(book ? '.b-a1, .b-a2' : '.b-a', obj).forEach(function (n) { n.inert = over; });
		$$(book ? '.b-b1, .b-b2' : '.b-b', obj).forEach(function (n) { n.inert = !over; });
	}
	$$('.b-ear', obj).forEach(function (b) { b.addEventListener('click', turn); });
	/* a flick across it turns it too */
	var at = null, flicked = false;
	obj.addEventListener('pointerdown', function (e) { flicked = false; at = e.pointerType === 'touch' && !e.target.closest('input') ? [e.clientX, e.clientY] : null; });
	obj.addEventListener('pointerup', function (e) { if (!at) return; var x = e.clientX - at[0], y = e.clientY - at[1]; at = null; if (Math.abs(x) > 48 && Math.abs(x) > 2 * Math.abs(y)) { flicked = true; setTimeout(function () { flicked = false; }, 300); turn(); } });
	obj.addEventListener('click', function (e) { if (flicked) { flicked = false; e.preventDefault(); e.stopPropagation(); } }, true);

	/* ---- key details: copied, or corrected where they stand */
	$$('.b-copy', rec).forEach(function (b) {
		b.addEventListener('click', function () {
			var row = b.closest('.b-kd'), say = b.getAttribute('aria-label');
			try { navigator.clipboard.writeText($('.b-v', row).textContent).catch(function () {}); } catch (e) { /* no clipboard here */ }
			b.replaceChildren(icon('ok')); b.setAttribute('aria-label', 'Copied'); live.textContent = 'Copied.';
			K.play(b.firstChild, [{ transform: 'scale(0.5)' }, { transform: 'none' }], 220, { easing: K.ease.spring });
			setTimeout(function () { b.replaceChildren(icon('copy')); b.setAttribute('aria-label', say); }, 1600);
		});
	});
	var open = null;
	function correct(pen) {
		if (open) open(false);
		var row = pen.closest('[data-k]'), v = $('.b-v', row), money = row.classList.contains('b-bal'), kept = $$('.b-v, .b-ib, .b-alt', row), form = el('form', 'b-form'), input = el('input'), line = el('u'), yes = ib('ok', 'Save'), no = ib('x', 'Cancel');
		yes.type = 'submit'; input.value = row.classList.contains('none') ? '' : v.textContent; input.setAttribute('aria-label', row.dataset.k); input.autocomplete = 'off'; if (money) input.inputMode = 'numeric';
		[input, yes, no, line].forEach(function (n) { form.appendChild(n); });
		kept.forEach(function (n) { n.hidden = true; });
		(money ? row : $('dd', row)).appendChild(form); input.focus({ preventScroll: true }); input.select();
		K.play(line, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 240);
		open = function (save) {
			open = null; form.remove(); kept.forEach(function (n) { n.hidden = false; });
			var t = input.value.trim();
			if (save && t && t !== v.textContent) {
				if (money) $('[data-amt]', v).textContent = t; else v.textContent = t;
				row.classList.remove('none'); live.textContent = row.dataset.k + ' corrected.';
				K.play(v, [{ transform: 'translateY(5px)' }, { transform: 'none' }], 260, { easing: K.ease.spring });
			}
			pen.focus({ preventScroll: true });
		};
		form.addEventListener('submit', function (e) { e.preventDefault(); open(true); });
		no.addEventListener('click', function () { open(false); });
	}
	$$('.b-pen', rec).forEach(function (p) { p.addEventListener('click', function () { correct(p); }); });
	var more = $('.b-more', rec);
	/* a laptop's page has the room: they are on it once the page is turned */
	if (more && rec.clientWidth >= 760) { $('#b-none').hidden = false; more.setAttribute('aria-expanded', 'true'); }
	if (more) more.addEventListener('click', function () {
		var box = $('#b-none'), show = box.hidden, h = book ? obj.getBoundingClientRect().height : 0, side = $('.b-side', rec), was = side.getBoundingClientRect().top;
		box.hidden = !show; more.setAttribute('aria-expanded', show);
		var by = was - side.getBoundingClientRect().top;
		if (show) $$('.b-kd', box).forEach(function (n, i) { K.play(n, [{ transform: 'translateY(-10px)' }, { transform: 'none' }], 240, { delay: i * 30 }); });
		if (h && Math.abs(by) > 1) K.play(side, [{ transform: 'translateY(' + by + 'px)' }, { transform: 'none' }], 240);
	});

	/* ---- a sheet from the bottom, a pop-up on a laptop: the kept slip */
	var shut = null;
	function slip(from) {
		if (shut) return;
		var f = d.files[0], box = el('div', 'b-dlg'), dim = el('div', 'b-dim-bg'), pop = el('div', 'b-pop'), h = el('div', 'b-pop-h'), x = ib('x', 'Close'), t = el('h3', 'mp-hl', f.name), paper = el('div', 'b-big-slip'), dl = el('dl');
		pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true'); t.id = 'b-dt'; pop.setAttribute('aria-labelledby', 'b-dt');
		h.appendChild(t); h.appendChild(x); pop.appendChild(h);
		paper.appendChild(el('b', 'mp-hl', d.details_on_record[1][1])); paper.appendChild(el('span', 'mp-sub mp-ink2', d.details_on_record[2][1]));
		[['Amount', mask(d.put_in)], ['Opening', d.opened], ['Maturity', d.matures]].forEach(function (r) { var g = el('div'); g.appendChild(el('dt', 'mp-foot mp-ink2', r[0])); g.appendChild(el('dd', 'b-got', r[1])); dl.appendChild(g); });
		paper.appendChild(dl); pop.appendChild(paper);
		pop.appendChild(el('p', 'mp-sub', f.gave)); pop.appendChild(el('p', 'mp-foot mp-ink2', f.note + ', sent Mon 14 Dec 2026'));
		box.appendChild(dim); box.appendChild(pop); document.body.appendChild(box); x.focus({ preventScroll: true });
		var bg = K.$$('body > *').filter(function (n) { return n !== box && !n.inert; }); bg.forEach(function (n) { n.inert = true; });
		var src = $('.b-slip-w', rec), a = over && src ? src.getBoundingClientRect() : from.getBoundingClientRect(), b = paper.getBoundingClientRect(), small = Math.min(1, a.width / b.width);
		K.play(dim, [{ opacity: 0 }, { opacity: 1 }], 200, { easing: 'linear' });
		K.play(pop, K.device === 'desk' ? [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateY(100%)' }, { transform: 'none' }], 320, { easing: K.ease.sheet });
		if (K.device === 'desk') K.play(paper, [{ transformOrigin: '0 0', transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + small + ') rotate(-2deg)' }, { transformOrigin: '0 0', transform: 'none' }], 420, { easing: K.ease.sheet });
		$$('.b-got', dl).forEach(function (n, i) { K.play(n, [{ transform: 'translateX(-8px)' }, { transform: 'none' }], 260, { delay: 160 + i * 60, easing: K.ease.spring }); });
		shut = function () { shut = null; bg.forEach(function (n) { n.inert = false; }); from.focus({ preventScroll: true }); var gone = function () { box.remove(); }; box.inert = true; if (K.reduced()) return gone(); K.play(dim, [{ opacity: 1 }, { opacity: 0 }], 180, { easing: 'linear', fill: 'both' }); K.play(pop, [{ transform: 'none' }, { transform: K.device === 'desk' ? 'translateY(12px)' : 'translateY(100%)' }], 200, { easing: K.ease.out, fill: 'both' }).then(gone); };
		x.addEventListener('click', function () { shut(); }); dim.addEventListener('click', function () { shut(); });
	}
	$$('[data-slip]', rec).forEach(function (b) { b.setAttribute('aria-haspopup', 'dialog'); b.addEventListener('click', function () { slip(b); }); });
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Tab' && shut) { e.preventDefault(); $('.b-pop .b-ib').focus(); return; }
		if (e.key !== 'Escape') return;
		if (shut) shut(); else if (open) open(false); else if (rec.contains(document.activeElement) || document.activeElement === document.body) { if (over) turn(); else reset(); }
	});
	function reset() { if (K.page === 'deposit') pick(-1); if (K.page === 'flat') third(-1); }

	/* ---- the deposit: press a quarter, and its interest goes to its line */
	var picked = -1, TODAY = 1;
	function pick(i) {
		if (i === picked || i < -1) i = -1;
		if (i === picked) return;
		var was = picked < 0 ? TODAY : picked, now = i < 0 ? TODAY : i, q = d.quarters[now], from = d.quarters[was].n - 400000, to = q.n - 400000;
		K.stop(); picked = i;
		$$('.b-seg', rec).forEach(function (s, k) { s.setAttribute('aria-pressed', k === i); });
		$$('.b-led .b-row[data-q]', rec).forEach(function (r) { r.classList.toggle('on', +r.dataset.q <= now); });
		$('#b-by').textContent = i < 0 ? 'Interest so far' : (q.done ? 'Interest by ' : 'Interest due by ') + q.day;
		var note = $('.b-note', rec); note.textContent = i < 0 ? 'Paid with the rest at maturity. Until then the value on record stays ' + mask(d.value) + '.' : 'With what was put in, ' + mask(q.value) + (q.done ? '' : ' on that day') + '. ' + (now === 3 ? 'All of it is paid then.' : 'It is paid at maturity.');
		K.roll($('.b-so', rec), from, to, function (n) { return mask(rupees(n)); }, 420);
		live.textContent = q.day + ', ' + mask(q.added) + '.';
		if (i < 0) return;
		var a = $('.b-seg[data-q="' + i + '"] .b-seg-a', rec).getBoundingClientRect(), row = $('.b-row[data-q="' + i + '"] dd', rec), b = row.getBoundingClientRect();
		if (K.reduced() || b.bottom > innerHeight - (K.device === 'desk' ? 0 : 96)) return;
		var fly = el('b', 'k-over mp-sub mp-w6', mask(q.added)); fly.style.color = 'var(--mp-ink)'; fly.setAttribute('aria-hidden', 'true'); document.body.appendChild(fly);
		K.play(fly, [{ transform: 'translate(' + a.left + 'px,' + a.top + 'px)' }, { transform: 'translate(' + (b.right - a.width) + 'px,' + (b.top) + 'px)' }], 420, { easing: K.ease.sheet, fill: 'both' }).then(function () { fly.remove(); });
		K.play(row, [{ transformOrigin: '100% 50%', transform: 'scale(1)' }, { transformOrigin: '100% 50%', transform: 'scale(1.18)', offset: 0.35 }, { transformOrigin: '100% 50%', transform: 'scale(1)' }], 340, { delay: 330 });
	}
	$$('.b-seg', rec).forEach(function (s) { s.addEventListener('click', function () { pick(+s.dataset.q); }); });

	/* ---- the flat: press a name and the drawing opens into its thirds; press what is owed and it goes to its loan */
	var who = -1;
	function third(i) {
		if (i === who) i = -1;
		who = i; obj.classList.toggle('thirds', i >= 0);
		$$('.b-plate', rec).forEach(function (p, k) { p.setAttribute('aria-pressed', k === i); });
		$$('.b-bay', rec).forEach(function (b) { b.classList.toggle('on', +b.dataset.b === i); });
		$('.b-third', rec).setAttribute('aria-hidden', i < 0);
		if (i >= 0) { $('.b-tn', rec).textContent = ['Akash', 'Mashu', 'Mani'][i]; live.textContent = ['Akash', 'Mashu', 'Mani'][i] + '\u2019s third of the valuation, ' + mask(d.each_third) + '.'; }
	}
	$$('.b-plate', rec).forEach(function (p) { p.addEventListener('click', function () { third(+p.dataset.b); }); });
	var owed = $('.b-owed', rec);
	if (owed) owed.addEventListener('click', function () {
		K.stop();
		var to = $('.b-lf', rec), sec = $('.b-loan', rec), sc = K.scroller, low = sec.getBoundingClientRect().bottom - innerHeight + (K.device === 'desk' ? 16 : 118);
		if (low > 0 && sc) sc.scrollTop += low;
		var a = $('.b-of', owed).getBoundingClientRect(), b = to.getBoundingClientRect(), bar = $('.b-p1', sec);
		live.textContent = 'The loan on it, ' + mask(d.loan.left) + '.';
		if (K.reduced()) return;
		var fly = el('b', 'k-over mp-num-l', mask(d.loan.left)); fly.style.color = 'var(--mp-ink)'; fly.setAttribute('aria-hidden', 'true'); fly.style.transformOrigin = '0 0'; document.body.appendChild(fly);
		var w = fly.getBoundingClientRect().width || 1;
		K.play(fly, [{ transform: 'translate(' + a.left + 'px,' + a.top + 'px) scale(' + a.width / w + ')' }, { transform: 'translate(' + b.left + 'px,' + b.top + 'px) scale(1)' }], 460, { easing: K.ease.sheet, fill: 'both' }).then(function () { fly.remove(); });
		K.play(bar, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 420, { delay: 380 });
	});

	/* ---- Hide amounts: every figure goes, and every length that would give one away */
	function hide(on) {
		hidden = on; rec.classList.toggle('hid', on);
		$$('[data-amt]', rec).forEach(function (n) { if (on) { n.dataset.was = n.textContent; n.textContent = mask(''); } else if (n.dataset.was) n.textContent = n.dataset.was; });
		$$('.b-seg', rec).forEach(function (s) { var q = d.quarters[+s.dataset.q]; s.setAttribute('aria-label', q.day + ', ' + (on ? 'hidden' : q.added) + (q.done ? ' added' : ' to come')); });
	}
	var eye = $('[data-testid="mp.head.hide"]');
	if (eye) eye.addEventListener('click', function () { K.stop(); reset(); hide(!hidden); eye.setAttribute('aria-pressed', hidden); });

	/* ---- as the page arrives: the time gone runs along the certificate's edge, the months without a line are ruled, the drawing is measured */
	function arrive() {
		if (K.page === 'deposit') {
			var gone = d.days_gone / d.days_in_all;
			K.play($('.b-gone', rec), [{ transform: 'scaleX(0)' }, { transform: 'none' }], 760);
			$$('.b-seg.done .b-notch .u', rec).forEach(function (n, i) { K.play(n, [{ opacity: 0 }, { opacity: 1 }], 180, { delay: 120 + 130 * i, easing: 'linear' }); });
			K.play($('.b-now', rec), [{ transform: 'translateX(-50%) translateY(-6px)' }, { transform: 'translateX(-50%)' }], 340, { delay: 200, easing: K.ease.spring });
			K.play($('.b-arrow path', rec), [{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], 620);
			return gone;
		}
		if (K.page === 'savings') {
			$$('.b-mon i', rec).forEach(function (n, i) { K.play(n, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 240, { delay: i * 55 }); });
			K.play($('.b-p1', rec), [{ transform: 'scaleX(0)' }, { transform: 'none' }], 620);
			return;
		}
		$$('.b-br', rec).forEach(function (n) { K.play(n, [{ transformOrigin: '50% 100%', transform: 'scaleY(0)' }, { transformOrigin: '50% 100%', transform: 'none' }], 620); });
		K.play($('.b-cut', rec), [{ transform: 'scaleX(0)' }, { transform: 'none' }], 520, { delay: 80 });
		K.play($('.b-loan .b-p1', rec), [{ transform: 'scaleX(0)' }, { transform: 'none' }], 620);
	}
	function begin() {
		if (shut) { var b = $('.b-dlg'); shut(); if (b) b.remove(); }
		if (open) open(false);
		if (over) { over = false; rest(); }
		going = null; reset(); K.stop(); arrive();
	}
	K.onPlay(begin); rest(); arrive();
})();
