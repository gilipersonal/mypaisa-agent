// MA-489, MA-491, MA-492: the canvases of the seven boards, their captions (the boards' names) and the words beside them.
const cap = (t) => t[0].toUpperCase() + t.slice(1), up = (n) => (n % 2 ? 'light' : 'dark');
const LONG = 'Flat, Lake View Garden Residences, Tower Four, on the corner of Park Road and Harbour Street';

/* ---- one asset's page ---- the record, what its picture is, the press shown, and what that press says */
const REC = {
	flat: ['Flat being built', "[aria-label^='The loan on']", 'the loan pressed', 'a building: the part owned is built, the part still the bank’s is scaffolding, over a bar of the loan drawn so far and the months to handover'],
	home: ['Home with a mortgage', "[aria-label^='The mortgage']", 'the mortgage pressed', 'the house, the lender’s part only an outline, its earlier values beside it'],
	plot: ['Home, one valuation', "[aria-label^='Valued']", 'the valuation pressed', 'a finished block with its one value on the wall'],
	savings: ['Savings account', "[aria-label^='Mani']", 'one owner’s half pressed', 'its slice of all the household’s cash'],
	matured: ['Matured certificate', "[aria-label^='Matured']", 'the months since pressed', 'a stamped certificate, and “Where did the money go?”'],
	deposit: ['One year deposit', '.a-sm:nth-of-type(2)', 'the interest pressed', 'a staircase, a step for each quarter’s interest, with today on it'],
	fd3: ['Three year deposit', "[aria-label^='Year 2']", 'year 2 pressed', 'the same staircase in three flights, a year each'],
	mis: ['Monthly income', "[aria-label^='The next payout']", 'the next payout pressed', 'a wall calendar, a year a row, the months already paid torn off'],
	policy: ['Life policy', "[aria-label^='The sum']", 'the cover pressed', 'three amounts on one scale, with the premiums as a pile'],
	ppf: ['PPF', "[aria-label^='Locked']", 'the lock pressed', 'a padlocked trunk and the days it is fed'],
	shares: ['Shares', ".hd-plot .a-hit[aria-label^='The gain']", 'the gain pressed', 'a block as wide as the number of shares and as tall as the price'],
	fund: ['Monthly fund', ".hd-plot .a-hit[aria-label^='The gain']", 'the gain pressed', 'a staircase of payments under the line of what they are worth'],
	bare: ['One figure only', '.hb-ask:nth-child(1) .a-hit', 'a missing fact pressed', 'its slice of its kind, and a jigsaw piece for each fact not on record'],
	account: ['Investment account', '.gk-box', 'a month read on the graph', 'the graph picked in MA-459, with put in, withdrawn, rose and now under it'],
	pension: ['Pension', ".gk-seg [data-range='1y']", 'one year chosen', 'the graph picked in MA-471, with then, more and now under it']
};
const FAMILY = [['property', 'Property', ['flat', 'home', 'plot']], ['cash', 'Cash', ['savings', 'matured']], ['deposits', 'Deposits', ['deposit', 'fd3', 'mis']], ['policies', 'Policies and PPF', ['policy', 'ppf']], ['investments', 'Investments', ['shares', 'fund', 'bare', 'account']], ['pensions', 'Pensions', ['pension']]];
const M = {}, page = (rec, more) => ({ page: rec, view: `MA-489/views/all-${rec}`, see: '#rec', press: [], ...more });
Object.entries(REC).forEach(([k, r]) => { M[k] = page(k, { arrives: true }); M[k + '-press'] = page(k, { press: [r[1]] }); M[k + '-hide'] = page(k, { press: ['hide'] }); });
Object.assign(M, {
	'home-if': page('home', { press: ['.a-wb', ['.wi-r', 'End']] }), 'shares-if': page('shares', { press: ['.a-wb', ['.wi-r', 'Home']] }), 'fd3-if': page('fd3', { press: ['.a-wb', ['.wi-r', 'End']] }),
	'deposit-all': page('deposit', { press: ['.a-more'] }), 'deposit-fix': page('deposit', { press: ['.a-det button.tl-f'] }), 'savings-fix': page('savings', { press: ['.a-strip .tl-act'] }), 'deposit-file': page('deposit', { press: ['.a-foot .tl-act'] }),
	'flat-ask': page('flat', { press: ['.a-foot .tl:nth-child(2) .tl-f'] }), 'account-log': page('account', { press: ['.a-strip .tl:nth-child(1) .tl-act'] }), 'flat-long': page('flat', { name: LONG }),
	'flat-tag': page('flat', { press: ['.tg-chip[data-tag=nature]'] }), 'savings-tag': page('savings', { press: ['.tg-chip[data-tag=liquidity]'] })
});

/* ---- Assets, with its tags and its badges, and Home ---- */
const list = (more) => ({ page: 'assets', view: 'MA-489/views/list-assets', see: '#rec', press: [], ...more }), front = (more) => ({ page: 'home', view: 'MA-492/views/3a-home', see: '.hm-loans', press: [], ...more }), TRAIL = 'section:has(.trl-read)', HERO = 'section.mp-hero';
Object.assign(M, {
	list: list({ arrives: true }), 'list-locked': list({ press: ['.lt-cell[data-k=locked_in]'] }), 'list-invest': list({ press: ['[data-kind=investments]'] }), 'list-property': list({ press: ['[data-kind=property]'] }), 'list-now': list({ press: ['.lt-sum'] }),
	'list-means': list({ press: ['[data-kind=deposits]', '.lt-tag'], stays: true }), 'list-all': list({ press: ['[data-kind=deposits]', '#rec .ll-all'], stays: true }), 'list-hide': list({ press: ['[data-kind=investments]', 'hide'], hide: true }),
	'lit-list': list({ see: TRAIL }), 'lit-lead': list({ see: HERO, lit: 'lead' }), 'lit-fell': list({ see: TRAIL, lit: 'fell' }), 'lit-open': list({ press: ['[data-kind=investments]'], lit: 'open' }), 'lit-record': list({ press: ['[data-kind=investments]'], lit: 'record' }), 'lit-hide': list({ see: TRAIL, press: ['hide'], hide: true }),
	front: front({ arrives: true }), 'front-year': front({ press: ["[data-testid='mp.home.later']"] }), 'front-2045': front({ press: [".hm-ends button[data-month='226']"] }), 'front-owed': front({ see: HERO, press: ['.rf-dd .rf-b'] }), 'front-loan': front({ press: [".hm-ends button[data-month='226']", '.hm-loan .rf-b'] }), 'front-hide': front({ press: ['hide'], hide: true }),
	'ds-tags': { page: 'assets', view: 'MA-489/views/list-assets', see: '#sheet', press: [], drawn: 'tags', arrives: true, play: 'Play every drawing' }, 'ds-chips': { page: 'assets', view: 'MA-489/views/list-assets', see: '#sheet', press: [], drawn: 'chips' }, 'ds-lit': { page: 'assets', view: 'MA-489/views/list-assets', see: '#sheet', press: [], drawn: 'lit' }, 'ds-hero': { page: 'assets', view: 'MA-489/views/list-assets', see: '#sheet', press: [], drawn: 'hero' }
});

const NAME = { desk: 'Laptop 1440', phone: 'Phone 390', iphone: 'iPhone', sheet: 'DS' };
const one = (fid, moment, device, n, name, theme, more) => ({ fid: `${fid}-${theme}`, moment, device, theme, cap: `${n} · ${NAME[device]} · ${name} · ${cap(theme)}`, ...(more || {}) });
const both = (...a) => ['light', 'dark'].map((t) => one(...a.slice(0, 5), t, a[5]));
const say = (fid, n, name, words) => ({ fid, cap: `${n} · ${name}`, words });

const YES = 'Arun, 27 Dec 2026: <b>“1a and 2a”</b>, and 28 Dec 2026: <b>“Yes, build 3a”</b>.', MADE = 'Each canvas stands at the moment its caption names, and Play shows what moved. Every name and figure is made up.', APP = '<b>Boards only.</b> The iPhone app is not built until Arun says.';
const N = {
	one: '<b>One picture.</b> Each kind of asset has one drawing that explains it. Every other fact sits in full rows round it, so neither side is left blank.',
	press: '<b>A press.</b> The part lifts 260 ms, a shadow of it goes to the fact it belongs to, both take a ring of ink, and the line above the picture says it. Another press, or Esc, puts it back. Play here shows the lift and the line; the shadow’s trip is not kept on a still board.',
	what: '<b>What if.</b> The picture itself moves to the figure tried, and its outline turns to dashes. It says it is no forecast, and Reset goes back to the record. Nothing is saved.',
	fix: '<b>A detail corrects itself.</b> The whole cell is the press. An account number copies. On a phone all but the first wait behind “7 more”.',
	miss: '<b>Not on record</b> is counted once, never drawn as an empty row, and each opens to be filled in.',
	hide: '<b>Amounts hidden.</b> No length, share, height or count that gives an amount away: a staircase has no rises, a building no split, a holding no sides. Days, dates and counts of months stay. A screen reader hears the same.',
	guest: '<b>A viewer</b> reads the page as Hide amounts leaves it, with no mortgage share, no What if, no Update and no pencil, and cannot turn the amounts on.',
	calm: '<b>Reduce Motion.</b> Nothing travels: a press shows the part already lifted, with the same ring and the same words.',
	low: '<b>Never by colour alone.</b> Text and marks are the design system’s tokens, chosen to be read at 25% brightness.',
	tags: '<b>Two words on every row.</b> How near it is to cash comes first, then whether it can be moved. Blue is what counts as liquid. The drawing is what the word says: still water, a tap, a sealed jar with its date, ice behind a clasp, stone.',
	key: '<b>The key.</b> A count for each word. A press shows only those: the rest leave in 130 ms, what stays travels to its new place in 340 ms, and the line under the key says what the word means and what it adds up to. “Show all 87” or Esc brings them back.',
	sum: '<b>The dark card.</b> Its three figures carry the drawings of the words they are the sum of, and each is a press.',
	ppf: '<b>PPF and life policies are Locked in,</b> and count under Locked, here and on Home (Arun, 28 Dec 2026). What is owned does not change.',
	means: '<b>What it means.</b> A press on a tag opens its meaning beside it on a laptop and as a sheet on a phone, with the record’s own day or age, and “Show only these”.',
	lit: '<b>A lit figure.</b> A solid badge with an arrow as tall as its figure. The arrow is the direction, the colour is what it means for the household, and the words say it.',
	debt: '<b>A debt coming down is a green ▼, “less owed”.</b> An asset up is green, an asset down is red.',
	size: '<b>Its size is the size of the move:</b> under 10% small, 10% to 50% medium, 50% and over large, worked out from the per cent and never from the pounds.',
	note: '<b>Pressed,</b> it opens downward into what it is measured against, and upward only where there is no room below.',
	pct: '<b>Amounts hidden.</b> A badge shows its per cent in place of its amount. A viewer’s net worth badge keeps its words alone, with no per cent and no size: it rises by exactly what the debt falls, which a viewer may read, so either would give it away.',
	two: '<b>Both picks on one page.</b> The tags (2a) and the badges (3a) were drawn apart; Assets wears both, as built.',
	money: '<b>Not redrawn here:</b> the pieces of “Follow the money 2a” (MA-484) still go to their rows on Assets and Debts.'
};
const CALM = 'With Reduce Motion on, nothing travels: a press shows the part already lifted, with the same ring and the same words. A picture, a tag and a badge are whole from the start.';
const WAIT = 'Loading and a failed read are the app’s own, unchanged: the page’s soft blocks while it loads, and “This page did not load” with Try again. The picture comes with the page, so it is never drawn half.';

/* ---- the web's and the iPhone's asset pages ---- */
let n = 0;
const family = (web) => FAMILY.map(([id, title, recs]) => ({
	id: (web ? 'w-' : 'i-') + id, title, lead: recs.map((r) => `<b>${REC[r][0]}:</b> ${REC[r][3]}.`).join(' '), notes: id === 'property' ? [N.one, N.press, N.low] : id === 'policies' ? [N.ppf] : [],
	frames: recs.flatMap((r) => web
		? [...both(`w-${r}-desk`, r, 'desk', ++n, REC[r][0]), one(`w-${r}-phone`, r, 'phone', ++n, REC[r][0], up(Object.keys(REC).indexOf(r) + 1)), one(`w-${r}-press`, r + '-press', n % 4 ? 'desk' : 'phone', ++n, `${REC[r][0]}, ${REC[r][2]}`, up(Object.keys(REC).indexOf(r)))]
		: [one(`i-${r}`, r, 'iphone', ++n, REC[r][0], up(Object.keys(REC).indexOf(r) + 1)), one(`i-${r}-low`, r, 'iphone', ++n, `${REC[r][0]}, further down`, up(Object.keys(REC).indexOf(r)), { down: 'end', still: true }), one(`i-${r}-press`, r + '-press', 'iphone', ++n, `${REC[r][0]}, ${REC[r][2]}`, up(Object.keys(REC).indexOf(r) + 1), { down: 118, at: '.a-pic' })])
}));
const hidden = (p, device, more) => ({ id: p + 'hidden', title: 'Amounts hidden', lead: 'Every kind of asset with Hide amounts on. A viewer reads the same, with fewer controls.', notes: [N.hide, N.guest], frames: Object.keys(REC).map((r, i) => one(`${p}${r}-hide`, r + '-hide', device, ++n, `${REC[r][0]}, amounts hidden`, up(i), more)) });
n = 0;
const webPage = family(true);
n = 0;
const webMore = [{
	id: 'w-more', title: 'Every other state', lead: 'What opens over the page, what a What if does, and the longest name.', notes: [N.what, N.fix, N.miss, N.means, N.calm], frames: [
		...both('w-home-if', 'home-if', 'desk', ++n, 'Home with a mortgage, What if at its highest'), one('w-shares-if', 'shares-if', 'phone', ++n, 'Shares, What if at its lowest', 'light', { crop: true }), one('w-fd3-if', 'fd3-if', 'phone', ++n, 'Three year deposit, What if at its highest', 'dark', { crop: true }),
		one('w-all', 'deposit-all', 'phone', ++n, 'One year deposit, every key detail open', 'light', { crop: true }), one('w-fix-desk', 'deposit-fix', 'desk', ++n, 'One year deposit, a detail corrected', 'light'), one('w-fix-phone', 'savings-fix', 'phone', ++n, 'Savings account, the balance corrected', 'dark', { screen: true }),
		one('w-file', 'deposit-file', 'desk', ++n, 'One year deposit, its kept slip open', 'dark'), one('w-ask', 'flat-ask', 'phone', ++n, 'Flat being built, what is not on record', 'light', { screen: true }), one('w-log', 'account-log', 'desk', ++n, 'Investment account, its payments open', 'light'),
		one('w-tag-desk', 'flat-tag', 'desk', ++n, 'Flat being built, what Immovable means', 'light'), one('w-tag-phone', 'savings-tag', 'phone', ++n, 'Savings account, what Liquid means', 'dark', { screen: true }), one('w-long-desk', 'flat-long', 'desk', ++n, 'A long name', 'dark', { crop: true, still: true }), one('w-long-phone', 'flat-long', 'phone', ++n, 'A long name', 'light', { still: true }),
		say('w-calm', ++n, 'Reduce Motion, in words', CALM), say('w-wait', ++n, 'Loading and a failed read, in words', WAIT)] }, hidden('w-', 'phone', { crop: true }), {
	id: 'w-hidden-desk', title: 'Amounts hidden, on a laptop', lead: 'One of each shape: a building, a staircase and a holding.', notes: [], frames: [one('w-flat-hide-desk', 'flat-hide', 'desk', ++n, 'Flat being built, amounts hidden', 'light'), one('w-deposit-hide-desk', 'deposit-hide', 'desk', ++n, 'One year deposit, amounts hidden', 'dark'), one('w-shares-hide-desk', 'shares-hide', 'desk', ++n, 'Shares, amounts hidden', 'light')] }];
n = 0;
const iosPage = family(false);
n = 0;
const iosMore = [{
	id: 'i-more', title: 'Every other state', lead: 'The same states inside the iPhone.', notes: [N.what, N.fix, N.means, N.calm, APP], frames: [
		one('i-home-if', 'home-if', 'iphone', ++n, 'Home with a mortgage, What if at its highest', 'light', { down: 118, at: '.a-pic' }), one('i-shares-if', 'shares-if', 'iphone', ++n, 'Shares, What if at its lowest', 'dark', { down: 118, at: '.a-pic' }), one('i-all', 'deposit-all', 'iphone', ++n, 'One year deposit, every key detail open', 'light', { down: 118, at: '.a-det' }), one('i-fix', 'savings-fix', 'iphone', ++n, 'Savings account, the balance corrected', 'dark'),
		...both('i-tag', 'flat-tag', 'iphone', ++n, 'Flat being built, what Immovable means'), one('i-long', 'flat-long', 'iphone', ++n, 'A long name', 'light', { still: true }), say('i-calm', ++n, 'Reduce Motion, in words', CALM)] }, hidden('i-', 'iphone', { still: true })];

/* ---- the tags on Assets ---- */
n = 0;
const scr = { screen: true, down: 12, at: '#rec' }, webTags = [
	{ id: 'w1', title: 'Assets, tagged', lead: 'A key over the kinds, two words on every record, and the same drawings on the dark card.', notes: [N.tags, N.key, N.sum, N.ppf, N.two, N.money], frames: [...both('w-rest-desk', 'list', 'desk', ++n, 'Assets, the key over the kinds'), ...both('w-rest-phone', 'list', 'phone', ++n, 'Assets, the key over the kinds', scr), ...both('w-invest-desk', 'list-invest', 'desk', ++n, 'Assets, Investments open'), ...both('w-invest-phone', 'list-invest', 'phone', ++n, 'Assets, Investments open', scr)] },
	{ id: 'w2', title: 'One word pressed', lead: 'Only the records with that word stay, and the line under the key adds them up.', notes: [N.key], frames: [...both('w-locked-desk', 'list-locked', 'desk', ++n, 'Assets, Locked in pressed'), ...both('w-locked-phone', 'list-locked', 'phone', ++n, 'Assets, Locked in pressed', scr), one('w-now', 'list-now', 'desk', ++n, 'Assets, Liquid now pressed on the dark card', 'light')] },
	{ id: 'w3', title: 'What a tag means', lead: 'By the tag on a laptop, a sheet from the bottom on a phone.', notes: [N.means], frames: [...both('w-means-desk', 'list-means', 'desk', ++n, 'Assets, what a deposit’s tags mean'), ...both('w-means-phone', 'list-means', 'phone', ++n, 'Assets, what a deposit’s tags mean', scr)] },
	{ id: 'w4', title: 'Every other state', lead: 'A long list, property’s rows and amounts hidden.', notes: [N.pct, N.calm], frames: [one('w-all-desk', 'list-all', 'desk', ++n, 'Assets, all 30 deposits', 'light'), one('w-all-phone', 'list-all', 'phone', ++n, 'Assets, all 30 deposits', 'dark', scr), one('w-property', 'list-property', 'phone', ++n, 'Assets, Property open', 'light', { crop: true }), one('w-hide-desk', 'list-hide', 'desk', ++n, 'Assets, amounts hidden', 'dark'), one('w-hide-phone', 'list-hide', 'phone', ++n, 'Assets, amounts hidden', 'light', { crop: true }), say('w-calm', ++n, 'Reduce Motion, in words', CALM)] }];
n = 0;
const key = { down: 200 }, iosTags = [
	{ id: 'i1', title: 'Assets, tagged', lead: 'The same page inside the iPhone, scrolled to where each moment stands.', notes: [N.tags, N.key, N.sum, N.ppf, N.two, N.money], frames: [...both('i-top', 'list', 'iphone', ++n, 'Assets, the dark card'), ...both('i-key', 'list', 'iphone', ++n, 'Assets, the key over the kinds', key), ...both('i-invest', 'list-invest', 'iphone', ++n, 'Assets, Investments open', key), ...both('i-locked', 'list-locked', 'iphone', ++n, 'Assets, Locked in pressed', key)] },
	{ id: 'i2', title: 'What a tag means, and every other state', lead: 'Sheets rise inside the iPhone’s own corners.', notes: [N.means, N.pct, N.calm, APP], frames: [...both('i-means', 'list-means', 'iphone', ++n, 'Assets, what a deposit’s tags mean', key), one('i-all', 'list-all', 'iphone', ++n, 'Assets, all 30 deposits', 'light', key), one('i-hide', 'list-hide', 'iphone', ++n, 'Assets, amounts hidden', 'dark', key), say('i-calm', ++n, 'Reduce Motion, in words', CALM)] }];

/* ---- the lit figures ---- */
n = 0;
const webLit = [
	{ id: 'w1', title: 'Home', lead: 'What is owed falls as net worth rises, and both say so. Each loan says how far down it is at the month chosen.', notes: [N.lit, N.debt, N.size], frames: [...both('w-home-desk', 'front', 'desk', ++n, 'Home, today'), ...both('w-home-phone', 'front', 'phone', ++n, 'Home, today'), ...both('w-year-desk', 'front-year', 'desk', ++n, 'Home, a year on'), ...both('w-year-phone', 'front-year', 'phone', ++n, 'Home, a year on'), one('w-2045-desk', 'front-2045', 'desk', ++n, 'Home, the mortgage paid off in 2045', 'light'), one('w-2045-phone', 'front-2045', 'phone', ++n, 'Home, the mortgage paid off in 2045', 'dark')] },
	{ id: 'w2', title: 'Assets', lead: 'The total, each kind, each step of how it got there and each record.', notes: [N.lit, N.size, N.two, N.money], frames: [...both('w-assets-desk', 'lit-list', 'desk', ++n, 'Assets, every rise and fall'), ...both('w-assets-phone', 'lit-list', 'phone', ++n, 'Assets, every rise and fall'), ...both('w-fell-desk', 'lit-fell', 'desk', ++n, 'Assets, Fell chosen', { still: true }), one('w-fell-phone', 'lit-fell', 'phone', ++n, 'Assets, Fell chosen', 'dark', { crop: true, still: true }), ...both('w-open-phone', 'lit-open', 'phone', ++n, 'Assets, Investments open', { crop: true })] },
	{ id: 'w3', title: 'A badge pressed', lead: 'It opens downward into what it is measured against.', notes: [N.note], frames: [...both('w-owed', 'front-owed', 'desk', ++n, 'Home, less owed pressed', { crop: true, still: true }), one('w-owed-phone', 'front-owed', 'phone', ++n, 'Home, less owed pressed', 'light', { crop: true, still: true }), one('w-loan', 'front-loan', 'phone', ++n, 'Home, a loan’s badge pressed', 'dark', { crop: true, still: true }), one('w-lead', 'lit-lead', 'desk', ++n, 'Assets, the total’s badge pressed', 'light', { crop: true, still: true }), one('w-record', 'lit-record', 'phone', ++n, 'Assets, a record’s badge pressed', 'dark', { crop: true, still: true })] },
	{ id: 'w4', title: 'Amounts hidden', lead: 'A per cent in place of an amount.', notes: [N.pct, N.calm], frames: [one('w-home-hide', 'front-hide', 'desk', ++n, 'Home, amounts hidden', 'light', { still: true }), one('w-home-hide-phone', 'front-hide', 'phone', ++n, 'Home, amounts hidden', 'dark', { still: true }), one('w-assets-hide', 'lit-hide', 'desk', ++n, 'Assets, amounts hidden', 'dark', { still: true }), one('w-assets-hide-phone', 'lit-hide', 'phone', ++n, 'Assets, amounts hidden', 'light', { still: true }), say('w-calm', ++n, 'Reduce Motion, in words', CALM)] }];
n = 0;
const loans = { down: 200 }, iosLit = [
	{ id: 'i1', title: 'Home', lead: 'The same page inside the iPhone.', notes: [N.lit, N.debt, N.size], frames: [...both('i-home', 'front', 'iphone', ++n, 'Home, today'), ...both('i-panel', 'front', 'iphone', ++n, 'Home, owed and net worth', { down: 200, at: '.hm-panel' }), ...both('i-year', 'front-year', 'iphone', ++n, 'Home, each loan a year on', loans)] },
	{ id: 'i2', title: 'Assets', lead: 'The total, each kind, each step and each record.', notes: [N.lit, N.size, N.two], frames: [...both('i-assets', 'lit-list', 'iphone', ++n, 'Assets, every rise and fall'), ...both('i-trail', 'lit-list', 'iphone', ++n, 'Assets, how it got there', key), ...both('i-open', 'lit-open', 'iphone', ++n, 'Assets, Investments open', key)] },
	{ id: 'i3', title: 'A badge pressed, and amounts hidden', lead: 'What each is measured against, and a per cent in place of an amount.', notes: [N.note, N.pct, N.calm, APP], frames: [one('i-owed', 'front-owed', 'iphone', ++n, 'Home, less owed pressed', 'light', { down: 200, at: '.hm-panel', still: true }), one('i-record', 'lit-record', 'iphone', ++n, 'Assets, a record’s badge pressed', 'dark', { ...key, still: true }), one('i-home-hide', 'front-hide', 'iphone', ++n, 'Home, amounts hidden', 'dark', { still: true }), one('i-assets-hide', 'lit-hide', 'iphone', ++n, 'Assets, amounts hidden', 'light', { still: true }), say('i-calm', ++n, 'Reduce Motion, in words', CALM)] }];

/* ---- the design system's page ---- */
n = 0;
const ds = [
	{ id: 'd1', title: 'The seven tag drawings', keys: 'MA-491', lead: 'One colour, on a 24 grid, a 2 px line. Each has one short movement when it arrives and a larger one when a finger asks.', notes: [N.tags, '<b>Cut lines</b> inside a solid take <b>--cut</b>, the colour it stands on, so the drawing holds on any surface.', '<b>Sizes:</b> 44 in a pop-up, 22 in the key, 18 in a record’s head, 16 on a row (15 on a phone). The word always stands beside the drawing.'], frames: both('d-tags', 'ds-tags', 'sheet', ++n, 'The seven tag drawings') },
	{ id: 'd2', title: 'The tag in its places', keys: 'MA-491', lead: 'A pill in a record’s head, two words on a row, a cell in the key.', notes: ['<b>What a finger presses is 44 px,</b> and takes no more of the page than what is drawn.', '<b>Tones:</b> --mp-hold on --mp-hold-bg for what counts as liquid, --mp-ink on --mp-surface-2 for the rest.'], frames: both('d-chips', 'ds-chips', 'sheet', ++n, 'The tag in its places') },
	{ id: 'd3', title: 'The lit badge', keys: 'MA-492', lead: 'A solid fill, a bold arrow as tall as its figure, Nunito 800. Three sizes for the move, three places for what it stands beside.', notes: [N.lit, N.debt, N.size, N.note, N.pct, '<b>Tokens:</b> --mp-lit-up, --mp-lit-down and their -on inks; on the navy hero --mp-hero-lit-up and --mp-hero-lit-down, the same in light and dark.'], frames: [...both('d-lit', 'ds-lit', 'sheet', ++n, 'The lit badge'), ...both('d-hero', 'ds-hero', 'sheet', ++n, 'The lit badge on the hero')] }];

const PICK = (what) => `<b>${what}</b> ${YES} These boards are the spec.`;
const boards = [
	{ folder: 'app-v1', name: 'Web v6 · An asset page 1a', title: 'An asset’s page 1a: one picture, everything round it', pick: '1a', keys: 'MA-489', intro: [PICK('MA-489, the pick 1a, on fifteen kinds of asset.'), MADE + ' What opens over the page, What if and amounts hidden are in “Web v6 · An asset page 1a states”.'], sections: webPage },
	{ folder: 'app-v1', name: 'Web v6 · An asset page 1a states', title: 'Every state of an asset’s page 1a: one picture, everything round it', pick: '1a', keys: 'MA-489', intro: [PICK('MA-489, the pick 1a, its other states. The fifteen kinds at rest are in “Web v6 · An asset page 1a”.'), MADE], sections: webMore },
	{ folder: 'app-v1', name: 'Web v6 · Asset tags 2a', title: 'Asset tags 2a: states of matter', pick: '2a', keys: 'MA-491', intro: [PICK('MA-491, the pick 2a.'), MADE + ' The drawings, their sizes and tones are in DS v1, “Tags and lit figures”.'], sections: webTags },
	{ folder: 'app-v1', name: 'Web v6 · Lit figures 3a', title: 'Lit figures 3a: Home and Assets', pick: '3a', keys: 'MA-492', intro: [PICK('MA-492, the pick 3a.'), MADE + ' The badge, its sizes and tokens are in DS v1, “Tags and lit figures”.'], sections: webLit },
	{ folder: 'ios-v1', name: 'iPhone v6 · An asset page 1a', title: 'An asset’s page 1a on the iPhone', pick: '1a', keys: 'MA-489', intro: [PICK('MA-489, the pick 1a, on fifteen kinds of asset.'), MADE + ' What opens over the page, What if and amounts hidden are in “iPhone v6 · An asset page 1a states”.'], sections: iosPage },
	{ folder: 'ios-v1', name: 'iPhone v6 · An asset page 1a states', title: 'Every state of an asset’s page 1a on the iPhone', pick: '1a', keys: 'MA-489', intro: [PICK('MA-489, the pick 1a, its other states. The fifteen kinds at rest are in “iPhone v6 · An asset page 1a”.'), MADE], sections: iosMore },
	{ folder: 'ios-v1', name: 'iPhone v6 · Asset tags 2a', title: 'Asset tags 2a on the iPhone', pick: '2a', keys: 'MA-491', intro: [PICK('MA-491, the pick 2a.'), MADE], sections: iosTags },
	{ folder: 'ios-v1', name: 'iPhone v6 · Lit figures 3a', title: 'Lit figures 3a on the iPhone: Home and Assets', pick: '3a', keys: 'MA-492', intro: [PICK('MA-492, the pick 3a.'), MADE], sections: iosLit },
	{ folder: 'ds-v1', name: 'Tags and lit figures', title: 'Tags and lit figures', pick: 'DS', keys: 'MA-491, MA-492', intro: [PICK('Two parts of the system: the tags of MA-491 (2a) and the lit badge of MA-492 (3a).'), 'Every name and figure is made up.'], sections: ds }
];
module.exports = { boards, M };
