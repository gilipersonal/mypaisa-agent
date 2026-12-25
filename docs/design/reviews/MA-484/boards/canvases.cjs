// MA-484: the canvases of the two boards, their captions (the board's names) and the words beside them.
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const both = (id, moment, device, n, name, more) => ['light', 'dark'].map((theme) => ({ fid: `${id}-${theme}`, moment, device, theme, cap: `${n} · ${name} · ${cap(theme)}`, ...(more || {}) }));
const web = (id, moment, a, b, name) => [...both(`${id}-desk`, moment, 'desk', a, `Laptop 1440 · ${name}`), ...both(`${id}-phone`, moment, 'phone', b, `Phone 390 · ${name}`)];
const small = (fid, moment, device, n, name, theme = 'light') => ({ fid, moment, device, theme, cap: `${n} · ${name} · ${cap(theme)}` });

const PICK = '<b>MA-484, the pick 2a.</b> Arun, 25 Dec 2026: <b>“2a: Follow the money”</b>, one of three drawn for the round. This board is the spec for how Home, Assets and Debts move.';
const HOW = 'Every coloured part is a real piece of the total. Press it and it lifts, travels to what explains it and settles there; press again and it goes back. Each canvas stands at the moment its caption names, and Play the move shows the trip. Every name and figure is made up.';
const N = {
	kind: '<b>A kind opened.</b> Its part of the bar splits into one piece for each record, and each piece comes to rest under its record, as long as its share of the kind. The outline stays where the bar was. One kind is open at a time: opening another sends the first one’s pieces home.',
	part: '<b>A part lifted.</b> It stands 9 px clear of the bar in a ring of ink over a dashed place, with its name, figure and share under it. Its colour goes down to its row, and the row takes an outline. A press on the bar takes the nearest part, so a thin one can still be pressed.',
	half: '<b>Kind to Owner.</b> The pieces rise and dip by turns, cross to whose they are, and the new parts close over them: 640 ms, then 160 ms. A joint record is halves. The pieces are approximate only while they move; at rest every part is exact.',
	keys: '<b>Keys and touch.</b> Enter or Space presses, the up and down arrows move between rows, and Esc sends back whatever is out. Everything pressed is at least 44 high.',
	loan: '<b>A loan lifted.</b> The same gesture as Assets: the part, its row and its words answer together.',
	member: '<b>By member.</b> The loans regroup under who owes them, by the same trip as Kind to Owner.',
	owed: '<b>“27% owed”.</b> The coral end of the navy bar goes out to the five loans’ own bars, which keep its red until it goes back. Its outline stays behind, and the words become the amount and the number of loans. A phone’s navy card has no such bar, only the words, so there the small bar on the loans’ card makes the same trip.',
	bar: '<b>The small bar.</b> What is owed in one bar, a piece for each loan. A press sends each piece down to its loan’s bar; another brings them home. Only one of the two bars is out at a time.',
	ring: '<b>The ring.</b> A part steps 5 px out of the ring, its colour goes to its line, and the middle of the ring says its name and share.',
	low: '<b>Never by colour alone.</b> What is out has an outline, a ring or an underline, and words. Text and bars are the design system’s tokens, chosen to be read at 25% brightness.',
	hide: '<b>Amounts hidden.</b> No pieces under the records and no small loans bar: a length gives an amount away. A kind still opens, and its own bar stays filled, since nothing left it.',
	one: '<b>One loan only.</b> No small bar: one piece splits nothing.',
	long: '<b>A long name</b> never pushes the figure. Under the lifted part the name goes first and the figure and share stay; the row still says it whole.',
	calm: '<b>Reduce Motion</b> also covers the arrival: the bars are whole from the start.',
	hap: '<b>Haptics, in the iPhone app only.</b> A light tick as a piece lifts and a soft one as the last piece settles.',
	ios: '<b>Boards only.</b> The iPhone app is not built until Arun says.'
};
const CALM = 'With Reduce Motion on, nothing travels: a press shows the pieces already in their places, with the same outline and the same words.';
const states = (p, device, from) => ({
	id: `${p}4`, title: 'Every other state', lead: 'The card on its own, in the states that change what a press does.', frames: [
		small(`${p}-hide-kind`, 'hideKind', device, from, 'Assets, amounts hidden, no pieces'),
		small(`${p}-hide-loans`, 'hideLoans', device, from + 1, 'Home, amounts hidden, no loans bar', 'dark'),
		small(`${p}-one`, 'one', device, from + 2, 'Home, one loan only'),
		small(`${p}-long-loan`, 'longLoan', device, from + 3, 'Debts, a long name lifted', 'dark'),
		small(`${p}-long-kind`, 'longKind', device, from + 4, 'Assets, a long name with its piece'),
		{ fid: `${p}-calm`, cap: `${from + 5} · Reduce Motion, in words`, words: CALM }
	], notes: [N.hide, N.one, N.long, N.calm]
});

module.exports = [
	{ folder: 'app-v1', name: 'Web v6 · Follow the money 2a', title: 'Follow the money 2a: Home, Assets and Debts', intro: [PICK, HOW], sections: [
		{ id: 'w1', title: 'Assets', lead: 'A kind opens into its records, a part of the big bar lifts, and the bar regroups from Kind to Owner.', frames: [
			...web('w-kind', 'kind', 1, 2, 'Assets, Property open, each record with its piece'),
			...web('w-part', 'part', 3, 4, 'Assets, Investments lifted'),
			...web('w-half', 'half', 5, 6, 'Assets, half way from Kind to Owner')], notes: [N.kind, N.part, N.half, N.keys, N.low] },
		{ id: 'w2', title: 'Debts', lead: 'The same bar and the same gesture, for what is owed.', frames: [
			...web('w-loan', 'loan', 7, 8, 'Debts, a loan lifted'),
			...web('w-member', 'member', 9, 10, 'Debts, by member')], notes: [N.loan, N.member] },
		{ id: 'w3', title: 'Home', lead: 'What is owed goes out to the loans that make it, and a kind steps out of the ring.', frames: [
			...both('w-owed-desk', 'owed', 'desk', 11, 'Laptop 1440 · Home, 27% owed sent to the five loans'),
			...both('w-owed-phone', 'owed', 'phone', 12, 'Phone 390 · Home, what is owed sent to the five loans'),
			...web('w-rest', 'rest', 13, 14, 'Home, the small loans bar at rest'),
			...web('w-out', 'out', 15, 16, 'Home, the small loans bar sent out'),
			...web('w-ring', 'ring', 17, 18, 'Home, one part of the ring lifted')], notes: [N.owed, N.bar, N.ring] },
		states('w', 'phone', 19)
	] },
	{ folder: 'ios-v1', name: 'iPhone v6 · Follow the money 2a', title: 'Follow the money 2a on the iPhone: Home, Assets and Debts', intro: [PICK, HOW], sections: [
		{ id: 'i1', title: 'Assets', lead: 'The same moments inside the iPhone, scrolled to where each stands.', frames: [
			...both('i-kind', 'kind', 'iphone', 1, 'iPhone · Assets, Property open, each record with its piece'),
			...both('i-part', 'part', 'iphone', 2, 'iPhone · Assets, Investments lifted'),
			...both('i-half', 'half', 'iphone', 3, 'iPhone · Assets, half way from Kind to Owner')], notes: [N.kind, N.part, N.half, N.low, N.hap] },
		{ id: 'i2', title: 'Debts', lead: 'The same bar and the same gesture, for what is owed.', frames: [
			...both('i-loan', 'loan', 'iphone', 4, 'iPhone · Debts, a loan lifted'),
			...both('i-member', 'member', 'iphone', 5, 'iPhone · Debts, by member')], notes: [N.loan, N.member] },
		{ id: 'i3', title: 'Home', lead: 'The iPhone’s navy card has no bar of ours and owed, so what is owed goes out from the small bar on the loans’ card.', frames: [
			...both('i-owed', 'owed', 'iphone', 6, 'iPhone · Home, what is owed sent to the five loans'),
			...both('i-rest', 'rest', 'iphone', 7, 'iPhone · Home, the small loans bar at rest'),
			...both('i-out', 'out', 'iphone', 8, 'iPhone · Home, the small loans bar sent out'),
			...both('i-ring', 'ring', 'iphone', 9, 'iPhone · Home, one part of the ring lifted')], notes: [N.owed, N.bar, N.ring, N.ios] },
		states('i', 'iphone', 10)
	] }
];
