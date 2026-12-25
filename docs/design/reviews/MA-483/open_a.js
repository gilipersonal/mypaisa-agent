/* MA-483 option 1a, "Turn the leaf over": MA-481's card (pay_a.js, untouched) draws the leaves and follows the month; this
   makes a pressed payout open where it stands, and only that one. A leaf opens its whole day. The canvas renames a camel-case
   word before "=", so names here are lower case or snake case. */
(function () {
  if (window.T1_ON) return; window.T1_ON = 1;
  var H = window.HM, calm = H.calm, SHEET = 'cubic-bezier(0.32, 0.72, 0, 1)', SMOOTH = 'cubic-bezier(0.22, 1, 0.36, 1)', MOVE = 380;
  var SPRING = 'linear(0, 0.0737 5%, 0.2343 10%, 0.418 15%, 0.5891 20%, 0.7311 25%, 0.8394 30%, 0.9161 35%, 0.9664 40%, 0.9966 45%, 1.0125 50%, 1.0189 55%, 1.0197 60%, 1.0175 65%, 1.0141 70%, 1.0104 75%, 1.0072 80%, 1.0046 85%, 1.0026 90%, 1)';
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function list(at, s) { return Array.prototype.slice.call(at.querySelectorAll(s)); }
  /* an amount goes through the kit's m(), so Hide amounts covers it here too */
  function money(tag, v) { var n = el(tag); n.innerHTML = H.m(v); return n; }
  function days_said(n) { return Math.abs(n) + (Math.abs(n) === 1 ? ' day' : ' days'); }

  function wire(card, holder) {
    var set = window.PA_SETS[Object.keys(window.PA_SETS).filter(function (k) { return holder.matches('[data-pay="' + k + '"]'); })[0]], items = set.items;
    var root = card.closest('.ha:not(.pa-mount)'), plot = root && root.querySelector('[data-plot]'), input = root ? null : card.closest('.dv-col').querySelector('input');
    var open = null, runs = [], marks = [], days = list(card, '.pa-day'), segs = list(card, '.pa-strip i'), live = el('p', 't1-live'), gone_at = 0;
    live.setAttribute('role', 'status'); card.appendChild(live);
    function month() { return root ? +plot.getAttribute('aria-valuenow') || 0 : +input.value; }
    function play(node, keys, ms, more) { if (calm || !node) return null; var a = node.animate(keys, Object.assign({ duration: ms, easing: SMOOTH, fill: 'backwards' }, more || {})); runs.push(a); return a; }
    function stop() { runs.splice(0).forEach(function (a) { a.cancel(); }); list(card, '.t1-gone').forEach(function (n) { n.remove(); }); }

    /* MA-481's arrival lands at once when a payout is open or pressed: the day opened is there to read from the start */
    function land() { list(card, '.pa-temp').forEach(function (n) { n.remove(); }); if (card.getAnimations) card.getAnimations({ subtree: true }).forEach(function (a) { if (!(window.CSSTransition && a instanceof CSSTransition)) a.cancel(); }); }

    days.forEach(function (day) {
      var body = day.querySelector('.pa-body'), leaf = day.querySelector('.pa-leaf'), own = [];
      list(day, 'a.pa-row').forEach(function (a) {
        var b = el('button', a.className), cell = el('div', 't1-cell'), p = items[+a.querySelector('.pa-v').getAttribute('data-v')];
        b.type = 'button'; b.title = p.name; b.style.setProperty('--fs', a.style.getPropertyValue('--fs')); b.setAttribute('aria-expanded', 'false');
        while (a.firstChild) b.appendChild(a.firstChild);
        a.replaceWith(cell); cell.appendChild(b); own.push({ of: [p], day: day, cell: cell, press: b });
      });
      var p = own[0].of[0], back = el('span', 'pa-sheet t1-back' + (p.days < 0 ? ' t1-ago' : '')), n = Math.abs(p.days);
      back.appendChild(el('em', '', p.day.replace(/ \d{4}$/, ''))); back.appendChild(el('b', '', n)); back.appendChild(el('small', '', (n === 1 ? 'day' : 'days') + (p.days < 0 ? ' ago' : '')));
      day.querySelector('.pa-pad').appendChild(back);
      var whole = own.length > 1 ? { of: own.map(function (x) { return x.of[0]; }), day: day, cell: body, press: leaf, all: true } : own[0];
      leaf.setAttribute('aria-expanded', 'false'); leaf.removeAttribute('data-to');
      marks.push({ day: day, leaf: leaf, own: own, whole: whole, p: p });
    });
    /* pay_a.js words each row and leaf as the month moves; a leaf now opens its day, and a day gone by says so */
    function words() {
      marks.forEach(function (m) {
        var paid = m.day.classList.contains('pa-paid'), w = m.day.querySelector('.pa-w');
        if (m.p.days < 0 && !paid) { w.textContent = 'was due'; w.setAttribute('data-w', 'was due'); }
        m.leaf.setAttribute('aria-label', (m.p.days < 0 && !paid ? 'Was due ' : '') + m.p.day + (paid ? ', paid' : m.p.days < 0 ? ', ' + days_said(m.p.days) + ' ago' : ', in ' + days_said(m.p.days)) + '. ' + (m.whole.all ? 'About the ' + m.own.length + ' payouts together' : 'About this payout'));
      });
    }

    function story(it, paid) {
      var p = it.of[0], due = p.days < 0 && !paid, s = el('div', 't1-story'), what = p.name.split(' · ')[0], at_month = p.month > 0 && p.month !== month();
      function add(k) { return it.of.reduce(function (t, x) { return t + x[k]; }, 0); }
      s.setAttribute('role', 'region'); s.setAttribute('aria-label', it.all ? 'The ' + it.of.length + ' payouts on ' + p.day : 'About this payout');
      var lead = [];
      if (p.rate) lead.push(it.all ? it.of.length + ' deposits together, each for ' + what.replace(' deposit', '') + ' at ' + p.rate : what + ' at ' + p.rate);
      if (due) lead.push('Was due ' + p.day + ', ' + days_said(p.days) + ' ago');
      if (paid) lead.push('Paid out on ' + p.day);
      lead.forEach(function (x) { s.appendChild(el('p', 't1-what', x)); });
      if (p.says) s.appendChild(el('p', 't1-what', p.says));
      else {
        var sum = el('dl', 't1-sum');
        [['put', 'put in'], ['+'], ['earned', due || paid ? 'earned' : 'earned by then'], ['='], ['gets', due ? 'was due' : paid ? 'paid out' : 'pays out']].forEach(function (x) {
          if (!x[1]) { sum.appendChild(el('span', '', x[0])); return; }
          var d = el('div'); d.appendChild(el('dt', '', x[1])); d.appendChild(money('dd', add(x[0]))); sum.appendChild(d);
        });
        s.appendChild(sum);
      }
      if (p.opened) {
        var t = el('div', 't1-time' + (p.gone / p.term > 0.94 ? ' t1-end' : '')), line = el('div', 't1-line'), run = el('div', 't1-run'), ends = el('div', 't1-ends');
        t.style.setProperty('--gone', p.gone / p.term); line.appendChild(el('i')); run.appendChild(el('b', '', 'Today')); run.appendChild(el('i'));
        [[p.opened, 'opened'], [p.day, due ? 'was due' : paid ? 'paid out' : 'pays out']].forEach(function (x) { var e = el('span'); e.appendChild(el('b', '', x[0])); e.appendChild(document.createTextNode(x[1])); ends.appendChild(e); });
        t.appendChild(run); t.appendChild(line); t.appendChild(ends); s.appendChild(t);
      }
      var acts = el('div', 't1-acts'), rec = el('button', 't1-act', it.all ? 'Open Deposits' : p.note ? 'Open this record' : 'Open this deposit');
      rec.type = 'button'; rec.setAttribute('data-rec', ''); rec.appendChild(card.querySelector('.ha-link svg').cloneNode(true)); acts.appendChild(rec);
      if (at_month) { var see = el('button', 't1-act', 'See Home in ' + H.month(p.month)); see.type = 'button'; see.setAttribute('data-see', p.month); acts.appendChild(see); }
      s.appendChild(acts); return s;
    }

    function places() { var m = new Map(); list(card, '.pa-day, .t1-cell, .pa-foot, .pa-row, .pa-leaf').concat(card).forEach(function (n) { m.set(n, n.getBoundingClientRect()); }); return m; }
    function set_open(it, quiet) {
      stop(); quiet = quiet || calm; var was = quiet ? null : places(), old = open, gone = old && old.story, ghost_top = gone ? gone.offsetTop : 0;
      if (old) {
        old.day.classList.remove('t1-open'); old.cell.classList.remove('t1-on'); gone.remove();
        list(old.day, '[aria-expanded]').forEach(function (n) { n.setAttribute('aria-expanded', 'false'); });
      }
      open = it; var paid = !!it && it.day.classList.contains('pa-paid');
      if (it) {
        it.day.classList.add('t1-open'); if (!it.all) it.cell.classList.add('t1-on');
        it.story = story(it, paid); it.cell.appendChild(it.story); it.press.setAttribute('aria-expanded', 'true');
        if (list(it.day, '.pa-row').length === 1) it.day.querySelector('.pa-leaf').setAttribute('aria-expanded', 'true');
      }
      /* a length gives an amount away: with amounts hidden the strip lights nothing; a month ahead it says what has paid */
      var covered = !!card.closest('.hide'); segs.forEach(function (s, i) { s.classList.toggle('t1-lit', !!it && !covered && !month() && it.of.indexOf(items[i]) >= 0); });
      if (it && !quiet) live.textContent = (it.all ? it.of.length + ' payouts' : it.of[0].name) + (paid ? '. Paid out on ' + it.of[0].day : it.of[0].days < 0 ? '. Was due ' + it.of[0].day : '. Pays out on ' + it.of[0].day + ', in ' + days_said(it.of[0].days)) + '.'; else if (old && !quiet) live.textContent = 'Closed.';
      if (!quiet) move(was, it, old, gone, ghost_top, paid);
    }
    function move(was, it, old, gone, ghost_top, paid) {
      var now = places(), k = card.getBoundingClientRect().width / card.offsetWidth || 1, go = { easing: SHEET };
      function dy(n) { var a = was.get(n), b = now.get(n); return a && b && b.height ? (a.top - b.top) / k : 0; }
      now.forEach(function (b, n) {
        var a = was.get(n); if (!a || !b.height || n === card) return;
        var up = n.parentElement; while (up && !now.has(up)) up = up.parentElement;
        var d = dy(n) - (up ? dy(up) : 0), grew = (b.height - a.height) / k, keys = [{}, {}];
        if (Math.abs(d) > 0.5) { keys[0].transform = 'translateY(' + d + 'px)'; keys[1].transform = 'none'; }
        if (it && n === it.day && grew > 1) { keys[0].clipPath = 'inset(-10px -12px ' + grew + 'px -12px)'; keys[1].clipPath = 'inset(-10px -12px 0px -12px)'; }
        if (Object.keys(keys[0]).length) play(n, keys, MOVE, go);
      });
      if (gone) {
        gone.classList.add('t1-gone'); gone.style.top = ghost_top + 'px'; gone.setAttribute('aria-hidden', 'true'); gone.inert = true; old.cell.appendChild(gone);
        play(gone, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], MOVE, { easing: SHEET, fill: 'both' }).onfinish = function () { gone.remove(); };
        if (!it || it.day !== old.day) turn(old.day, false);
      }
      if (!it) return;
      if (!paid && (!old || it.day !== old.day)) turn(it.day, true);
      play(it.story, [{ clipPath: 'inset(0 -12px 100% -12px)' }, { clipPath: 'inset(0 -12px 0 -12px)' }], MOVE, go);
      var g = it.of[0].gone / it.of[0].term, slow = { delay: 60 };
      play(it.story.querySelector('.t1-line i'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(' + g + ')' }], 720, slow);
      play(it.story.querySelector('.t1-run'), [{ transform: 'translateX(0%)' }, { transform: 'translateX(' + g * 100 + '%)' }], 720, slow);
    }
    /* the leaf turns over: the date on one side, the days left on the other */
    function turn(day, over) {
      if (day.classList.contains('pa-paid')) return;
      var f = ['rotateY(0deg)', 'rotateY(-180deg)'], b = ['rotateY(180deg)', 'rotateY(0deg)'], o = { easing: SPRING }; if (!over) { f.reverse(); b.reverse(); }
      play(day.querySelector('.pa-date'), [{ transform: f[0] }, { transform: f[1] }], 560, o); play(day.querySelector('.t1-back'), [{ transform: b[0] }, { transform: b[1] }], 560, o);
    }

    /* ahead of pay_a.js and of Home's own script, so a press opens and never moves the month */
    card.addEventListener('click', function (e) {
      var b = e.target.closest('.pa-row, .pa-leaf, .t1-act'); if (!b) return; e.stopPropagation(); e.preventDefault();
      if (b.hasAttribute('data-rec')) {
        var t = card.querySelector('.pa-toast'); t.textContent = 'Opens ' + (open.all ? 'Deposits' : open.of[0].name); t.classList.add('on'); clearTimeout(gone_at); gone_at = setTimeout(function () { t.classList.remove('on'); }, 1600); return;
      }
      if (b.hasAttribute('data-see')) { go_to(open.of[0].month); return; }
      var m = marks.filter(function (x) { return x.day.contains(b); })[0], it = b === m.leaf ? m.whole : m.own.filter(function (x) { return x.press === b; })[0];
      land();
      set_open(open === it || (b === m.leaf && open && open.day === m.day && !m.whole.all) ? null : it);
    }, true);
    function go_to(i) {
      set_open(null, true);
      if (!root) { input.value = i; input.dispatchEvent(new Event('input', { bubbles: true })); return; }
      var b = list(root, '[data-to]').filter(function (x) { return +x.getAttribute('data-to') === i; })[0], mine = b || el('button'); if (!b) { mine.type = 'button'; mine.hidden = true; mine.setAttribute('data-to', i); root.appendChild(mine); }
      mine.click(); if (!b) mine.remove();
      var up = root.closest('.scroll'); if (up) up.scrollTop = 0;
    }
    card.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { var p = open.press; set_open(null); p.focus({ preventScroll: true }); } });
    /* the month moves: what is open closes first, then the leaves tear off */
    function moved() { if (open) set_open(null, true); requestAnimationFrame(words); }
    if (root) new MutationObserver(moved).observe(plot, { attributes: true, attributeFilter: ['aria-valuenow'] }); else input.addEventListener('input', moved, true);
    words();
    /* what the board draws open, found in the card's own list */
    var first = null; marks.forEach(function (m) { if (m.whole.all && holder.matches('[data-show="day-' + m.p.id + '"]')) first = m.whole; m.own.forEach(function (x) { if (holder.matches('[data-show="' + x.of[0].id + '"]')) first = x; }); });
    if (first) {
      set_open(first, true); var pane = root && root.closest('.scroll'), down = root && +root.getAttribute('data-down'); if (pane && down) pane.scrollTop = down;
      if (!calm && window.IntersectionObserver) { var io = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { io.disconnect(); [165, 185, 230].forEach(function (ms) { setTimeout(land, ms); }); } }, { threshold: 0.3 }); io.observe(card); }
    }
    var again = card.closest('.dv-col').querySelector('[data-again]'); if (again && first) again.addEventListener('click', function () { set_open(null, true); setTimeout(function () { set_open(first); }, calm ? 0 : 450); });
  }
  function look() {
    document.querySelectorAll('.pa').forEach(function (card) { if (card.t1_on || card.closest('x-dc')) return; var holder = card.closest('[data-pay]'); if (!holder) return; card.t1_on = 1; card.classList.remove('pa-hold'); wire(card, holder); });
  }
  document.addEventListener('DOMContentLoaded', look); window.addEventListener('load', look); [140, 260, 520, 900, 1520, 2200, 3020, 4000, 6000].forEach(function (t) { setTimeout(look, t); });
})();
