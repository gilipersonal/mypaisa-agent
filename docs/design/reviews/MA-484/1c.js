/* 1c, Watch it land. Press a payout and only its money goes to Ready to spend; press again and it comes back. The sum shown is
   what the page says today plus what is picked, and nothing else on Home changes. */
(function () {
	'use strict';
	var card = K.$('.hm-pay'), stat = K.$('.hm-stats > div'), dd = K.$('dd', stat), note = K.$('small', stat), was = note.textContent;
	var now = Number(dd.textContent.replace(/[^\d]/g, '')), fig = K.$('.hm-fig', card), say = K.$('.hm-say', card), all = K.payouts.reduce(function (s, p) { return s + p.gets; }, 0);
	var rest = say.textContent.trim(), segs = K.$$('.hm-strip u', card), rows = K.$$('[data-testid="mp.home.payout"]', card), picked = [], shown = now, top = all;
	var MONTHS = { '03': 'March' };
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
	function day(on) { return Number(on.slice(8)) + ' ' + MONTHS[on.slice(5, 7)]; }
	function clear() { var b = el('button', 'wl-clear', 'Clear'); b.type = 'button'; b.setAttribute('aria-label', 'Clear the picked payouts'); b.addEventListener('click', function () { change([]); rows[0].firstElementChild.focus({ preventScroll: true }); }); return b; }
	var dock = el('section', 'wl-dock'), words = el('div'), dockFig = el('b', null, K.pounds(now)), dockNote = el('small', null, ''), live = el('p', 'wl-live');
	dock.setAttribute('aria-label', 'Ready to spend with what is picked');
	words.appendChild(el('small', null, 'Ready to spend')); words.appendChild(dockFig); words.appendChild(dockNote); dock.appendChild(words); dock.appendChild(clear()); document.body.appendChild(dock);
	live.setAttribute('aria-live', 'polite'); document.body.appendChild(live);

	function inSight() { var r = dd.getBoundingClientRect(), box = (K.device === 'iphone' ? { top: 110, bottom: innerHeight - 110 } : K.scroller.getBoundingClientRect()); return r.top > Math.max(0, box.top) && r.bottom < Math.min(innerHeight - (K.device === 'desk' ? 0 : 84), box.bottom); }
	function sum(list) { return list.reduce(function (s, i) { return s + K.payouts[i].gets; }, 0); }
	function sentence(list) {
		var last = list.map(function (i) { return K.payouts[i].on; }).sort().pop();
		return K.pounds(now) + ' + ' + K.pounds(sum(list)) + ', ' + (list.length > 1 ? 'by ' : 'on ') + day(last);
	}
	/* the bar shows only while something is picked and the navy card's own figure is out of sight */
	function place(quick) {
		var on = picked.length > 0 && !inSight();
		if (on === dock.classList.contains('on')) return;
		if (on) { dock.classList.add('on'); K.play(dock, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], quick ? 180 : 260); }
		else { dock.classList.remove('on'); }
	}
	function change(next) {
		var before = picked, added = next.filter(function (i) { return before.indexOf(i) < 0; }), gone = before.filter(function (i) { return next.indexOf(i) < 0; });
		K.stop(); picked = next;
		rows.forEach(function (row, i) {
			var on = next.indexOf(i) >= 0;
			row.classList.toggle('wl-in', on); row.firstElementChild.setAttribute('aria-pressed', on ? 'true' : 'false'); segs[i].classList.toggle('in', on);
		});
		var total = now + sum(next), part = next.length ? sum(next) : all;
		note.textContent = next.length ? sentence(next) : was;
		dockNote.textContent = next.length ? sentence(next) : '';
		say.textContent = ''; say.classList.toggle('wl-say', next.length > 0);
		say.appendChild(document.createTextNode(next.length ? 'from ' + next.length + ' picked' : rest)); if (next.length) say.appendChild(clear());
		live.textContent = next.length ? 'Ready to spend would be ' + K.pounds(total) + ': ' + sentence(next) + '.' : 'Nothing picked. Ready to spend is ' + K.pounds(now) + '.';
		if (next.length) place(true);
		var goal = dock.classList.contains('on') ? dockFig : dd, land = added.length ? 520 + (added.length - 1) * 70 : 60;
		added.forEach(function (i, n) { send(i, goal, true, n * 70); }); gone.forEach(function (i, n) { send(i, goal, false, n * 45); });
		[dd, dockFig].forEach(function (f) { K.roll(f, shown, total, K.pounds, 420, land); });
		K.roll(fig, top, part, K.pounds, 420, 0);
		K.later(function () { K.play(goal, [{ transform: 'scale(1)' }, { transform: 'scale(1.09)', offset: 0.35 }, { transform: 'scale(1)' }], 340, { fill: 'none' }); }, land);
		shown = total; top = part;
		if (!next.length) K.later(place, 480);
	}
	/* one amount travels between its row and the figure, as large as it is written, so a small one is seen to land too */
	function send(i, goal, up, delay) {
		if (K.reduced()) return;
		var a = K.$('.hm-gets', rows[i]).getBoundingClientRect(), b = goal.getBoundingClientRect(), coin = el('span', 'k-over wl-coin', (up ? '+' : '\u2212') + K.pounds(K.payouts[i].gets));
		coin.setAttribute('aria-hidden', 'true'); document.body.appendChild(coin);
		var c = coin.getBoundingClientRect(), from = [a.right - c.width, a.top + a.height / 2 - c.height / 2], to = [b.right - c.width, b.top + b.height / 2 - c.height / 2], mid = [(from[0] + to[0]) / 2 + (to[0] < from[0] ? 26 : -26), (from[1] + to[1]) / 2 - 18];
		if (goal === dockFig) to[0] = b.left + 8;
		var path = [from, mid, to]; if (!up) path.reverse();
		K.play(coin, path.map(function (p, n) { return { transform: 'translate(' + p[0] + 'px,' + p[1] + 'px) scale(' + (n === 1 ? 1.12 : n === 2 ? 0.92 : 1) + ')', opacity: 1, easing: n ? 'cubic-bezier(0.22, 1, 0.36, 1)' : 'cubic-bezier(0.5, 0, 0.9, 0.6)' }; }), up ? 540 : 360, { delay: delay, fill: 'both', easing: 'linear' }).then(function () { coin.remove(); });
	}
	function toggle(list) {
		var every = list.every(function (i) { return picked.indexOf(i) >= 0; });
		change(every ? picked.filter(function (i) { return list.indexOf(i) < 0; }) : picked.concat(list.filter(function (i) { return picked.indexOf(i) < 0; })).sort());
	}
	rows.forEach(function (row, i) {
		var a = row.firstElementChild, p = K.payouts[i], open = document.createElement('a'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		a.setAttribute('role', 'button'); a.setAttribute('aria-pressed', 'false'); a.removeAttribute('title'); a.setAttribute('aria-label', K.pounds(p.gets) + ' on ' + day(p.on) + ' from ' + p.place + ' ' + p.digits + '. See it land');
		a.addEventListener('click', function (e) { e.preventDefault(); toggle([i]); });
		a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); toggle([i]); } });
		open.className = 'wl-open'; open.href = '#'; open.setAttribute('aria-label', 'Open ' + p.place + ' ' + p.digits); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', 'm9 18 6-6-6-6'); svg.appendChild(path); open.appendChild(svg); row.appendChild(open);
	});
	var at = 0;
	K.$$('.hm-day', card).forEach(function (li) {
		var mine = K.$$('[data-testid="mp.home.payout"]', li).map(function () { return at++; }), leaf = K.$('.hm-leaf', li);
		leaf.setAttribute('aria-label', day(K.payouts[mine[0]].on) + (mine.length > 1 ? ', both payouts' : '') + '. See the day land');
		leaf.addEventListener('click', function () { toggle(mine); });
	});
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && picked.length) change([]); });
	K.scroller.addEventListener('scroll', function () { requestAnimationFrame(place); }, { passive: true });
	function look() {
		var r = card.getBoundingClientRect(), lead = K.device === 'desk' ? 440 : K.device === 'iphone' ? 120 : 24;
		K.scroller.scrollTop += r.top - lead;
	}
	K.onPlay(function () { change([]); K.stop(); look(); K.later(function () { toggle([2]); }, 450); K.later(function () { toggle([3]); }, 1900); });
	look(); setTimeout(look, 300);
})();
