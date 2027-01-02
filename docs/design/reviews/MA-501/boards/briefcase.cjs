// MA-501: an investment account on its own island. The round drew it as a market hall; Arun picked the first picture of every pair (1 Jan 2027), so it is the briefcase,
// here as on Assets. The briefcase is as large as the balance, it has a bar for each holding, and the green on the bars, from their tops down, is the share that is gain.
/* in the page, after the kinds are made and before the page is: the same square, with the briefcase where the hall stood */
function scene() {
	const KIT = window.GrowKit, kind = KIT.KIND.account, was = { plan: kind.plan, build: kind.build }, Things = window.Things, RIM = 1.16, BAR = 1.0;
	const share = (P, x, d) => (d && d.hid > 0.5 ? 0 : P.part(x, d));
	kind.plan = (t) => {
		const P = was.plan(t), F = P.form, K = (F.K = 2), high = (F.H = 1.72), now = t.stops.map((s) => s.n || 0), most = Math.max(...now) || 1; P.part = (x, d) => { const v = P.value(x, d); return Math.max(0, Math.min(1, (v - P.put(x)) / v)); }; P.high = high; P.k = (x, d) => K * Math.sqrt(P.value(x, d) / most); P.top = F.AT[1] + 2.24 * K;
		const at = (v, k) => F.place(v, k);
		P.anchor = (k, x) => {
			const s = P.k(x), g = P.part(x), m = RIM + BAR * (1 - g / 2);
			if (k === 'in') return { at: at([0, 0.62, 0.34], s), tip: at([1.12, 0.66, 0.3], s), r: Math.max(1.4, 1.7 * s) };
			if (k === 'grew') return { at: at([0, m - 0.1, 0], s), tip: at([0.98, m - 0.12, 0], s), r: Math.max(1, 1.25 * s) };
			return k === 'whole' ? { at: at([0, 1, 0], s), tip: at([1.12, 1, 0.3], s), r: 3 } : null;
		};
		return P;
	};
	kind.build = (Q) => {
		const S = Q.S, P = Q.plan, n0 = Q.G.hub.children.length, out = was.build(Q), hall = Q.G.hub.children[n0]; let had = null;
		const green = (o) => { const c = o.col; return c && c.g > c.r * 1.08 && c.g > c.b * 1.08; };
		const draw = (up) => {
			const heaps = ['gold', 'green'].map((key) => { const b = S.build(); b.lit = S.build(); return { key, b }; }), way = (lit) => ({ add(g, o) { const b = heaps[green(o) ? 1 : 0].b; (lit ? b.lit : b).add(g, o); return this; } }), all = way(false); all.lit = way(true);
			Things.pour(S, all, 'investment_account', { variant: 'a', n: P.holds || undefined, up: up || undefined }, {}); hall.clear();
			heaps.forEach((h) => { if (h.key === 'gold' || up) hall.add(Q.G.dress(Things.done(S, h.b, h.key), h.key)); });
		};
		return { which: out.which, set(x, d) { out.set(x, d); const up = Math.round(share(P, x, d) * 400) / 400; if (up !== had) { had = up; draw(up); } } };
	};
	/* drawn flat: one picture of the briefcase, drawn again when its green has moved */
	const Flat = window.GrowFlat, b = Things.of('investment_account', 'b'), a = Things.of('investment_account', 'a');
	window.GrowFlat = (X, kit) => {
		const P = X.plan, live = { f: null, node: null, up: 0 }, paint = () => { if (live.node) live.node.remove(); live.node = live.f.group('translate(0 0) scale(0.85 1)', () => a.flat(live.f, { n: P.holds || undefined, up: live.up || undefined })); };
		P.share = (x, d) => { const up = Math.round(share(P, x, d) * 400) / 400; if (up !== live.up) { live.up = up; if (live.f) paint(); } return 0; }; b.flat = (f) => { live.f = f; live.node = null; paint(); };
		return Flat(X, kit);
	};
}
/* and the page's words, which named the hall */
const WORDS = [
	['so the hall keeps one size at every date, with no green on it.', 'so the briefcase keeps one size at every date, with no green in it.'],
	['The hall is as large as the balance. It was worth less than had gone in, so there is no green on it.', 'The briefcase is as large as the balance. It was worth less than had gone in, so there is no green in it.'],
	["'A stall for each of its ' + many + '. The green, from the roof down, is the gain.'", "'A bar for each of its ' + many + '. The green, from their tops down, is the gain.'"],
	["'The hall is as large as the balance. The green, from the roof down, is the gain.'", "'The briefcase is as large as the balance. The green, from the tops of its bars down, is the gain.'"],
	['All of the hall but the green: what had gone in by ', 'The briefcase and all of its bars but the green: what had gone in by '],
	['The green on the hall. It is ', 'The green on the bars. It is ']
];
const reword = (t) => WORDS.reduce((s, [was, is]) => { if (s.split(was).length !== 2) throw new Error('not once in account.js: ' + was); return s.replace(was, () => is); }, t);
module.exports = { scene: `(${scene})()`, reword };
