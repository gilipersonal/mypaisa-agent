// MA-501: every record the backend's goldens hold, turned to every one of its dates: the large figure, its name, its
// sentence, the labels and the picture say the same thing. The households are made up; the documents are the api's own, so
// a shape it sends and the page does not know fails here.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { sheetSeam } from '#lib/api/wealth-api.ts';
import type { Pose } from '#lib/components/through/types.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { Picture, Timeline } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import { Plan } from '../island/plan.ts';
import { taleOf } from '../island/tale.ts';
import { untold } from '../picture/page.ts';
import { dateOf, saidAt, saidNear, thingOf, timelineOf, type Said } from './press.ts';

type Wire = components['schemas']['RecordSheet'];
const DIR = fileURLToPath(new URL('../../../../../../backend/tests/golden/', import.meta.url));
const read = (file: string): unknown => JSON.parse(readFileSync(`${DIR}${file}`, 'utf8'));
const BARE = read('assets/asset.akash.sbi_fd.GBP.json') as Wire;

interface Record {
	name: string;
	sheet: RecordSheet;
	picture: Picture;
}
/** A document of its own, or a picture alone, whose record then comes to the figure of its latest date. */
function recordOf(name: string, doc: Partial<Wire>): Record[] {
	const { picture } = doc;
	if (!picture?.time) return [];
	const fig = picture.time.stops[picture.time.here]?.fig;
	const { picture: _, trail: __, ...bare } = BARE;
	const sheet = sheetSeam(
		'sections' in doc ? (doc as Wire) : { ...bare, sections: [], ...(fig ? { value: fig } : {}), ...doc }
	);
	return sheet.picture ? [{ name, sheet, picture: sheet.picture }] : [];
}
const RECORDS = ['pictures', 'pensions', 'investments', 'assets'].flatMap((folder) =>
	readdirSync(`${DIR}${folder}`)
		.filter((f) => f.endsWith('.json') && !/^(page|viewer|rows|cases)\.json$/.test(f))
		.flatMap((f) => recordOf(`${folder}/${f}`, read(`${folder}/${f}`) as Partial<Wire>))
);

/** A record whose value on record is not what its latest date comes to. The api's own deposit that is valued at what was
 * put in says so on its dates too (pictures/steps.at_maturity.json); this one holds the page to the value when they
 * differ. */
function valuedAtPutIn(doc: Partial<Wire>): Record[] {
	const { picture } = doc;
	const [first, , now] = picture?.time?.stops ?? [];
	const [fig, interest] = [first?.fig, now?.pairs?.find(({ tone }) => tone === 'grew')?.fig];
	if (!picture || !fig || !interest) throw new Error('the golden is not a deposit with its interest');
	const rest = [{ text: 'Interest is added each quarter. Two of the 12 are in.' }];
	const sofar = [
		{ fig: interest },
		{ text: ' was added on 10 Sep. It is paid at maturity; until then the value on record stays ' },
		{ fig },
		{ text: '.' }
	];
	const says = [...(picture.says ?? []).filter(({ key }) => key !== 'sofar'), { key: 'sofar', text: sofar }];
	return recordOf('pictures/steps.json, valued at what was put in', {
		...doc,
		value: fig,
		picture: { ...picture, rest, says }
	});
}
RECORDS.push(...valuedAtPutIn(read('pictures/steps.json') as Partial<Wire>));

const numberOf = (f: Fig) => (f.pre?.includes('−') ? -1 : 1) * Number(f.amount);
const same = (a: Fig | undefined, b: Fig | undefined): boolean => {
	if (!a || !b) return false;
	return a.currency === b.currency && Number(a.amount) === Number(b.amount);
};
const figsIn = (text: readonly Bit[]): Fig[] => text.flatMap((b) => (b.fig ? [b.fig] : []));
/** What a sentence says that it all comes to. */
const totalsIn = (text: readonly Bit[]): Fig[] =>
	text.flatMap((b, i) =>
		b.fig && /\b(?:makes?|worth(?: about)?|come to)\s*$/.test(text[i - 1]?.text ?? '') ? [b.fig] : []
	);
const plain = (text: readonly Bit[]) => text.map((b) => b.text ?? b.fig?.amount ?? '').join('');

/** Why a figure and the words under it do not go together; nothing where they do. */
function apart(
	{ name, fig, text }: Said,
	pairs: readonly { label: string; fig?: Fig | undefined }[]
): string | undefined {
	if (!fig) return undefined;
	const total = totalsIn(text).find((f) => !same(f, fig));
	if (total) return `${fig.amount} over "${plain(text)}"`;
	const figs = figsIn(text).filter((f) => f.currency === fig.currency);
	if (figs.length === 0 || figs.some((f) => same(f, fig) || f.post !== fig.post)) return undefined;
	// its name says which of the date's figures it is
	if (pairs.some((p) => name.startsWith(p.label) && same(p.fig, fig))) return undefined;
	// or the sentence says how it came to be that: so much in, and so much gained or lost
	const [a, b] = figs.map(numberOf);
	if (a !== undefined && b !== undefined && [a + b, a - b].some((n) => Math.abs(n - Number(fig.amount)) < 1.01))
		return undefined;
	return `${fig.amount} (${name}) over "${plain(text)}"`;
}
/** The island at rest at a date. */
const restAt = (pos: number): Pose => ({ pos, sway: 0, free: 0, spin: 0, hidden: 0, night: false, lit: () => 0 });
const walk = (time: Timeline) => time.stops.map((stop, i) => ({ stop, i }));
const planOf = ({ sheet }: Record, time: Timeline): Plan =>
	new Plan(
		taleOf({
			what: thingOf(sheet),
			id: sheet.id,
			time,
			...(sheet.form ? { form: sheet.form } : {}),
			...(sheet.where ? { where: sheet.where } : {})
		})
	);

describe('MA-501: every golden record at every one of its dates', () => {
	it('there is one of each kind of picture, and of each kind of date', () => {
		const kinds = new Set(RECORDS.map(({ picture }) => picture.draw?.kind));
		expect([...kinds].map(String).sort()).toEqual(
			['flat', 'graph', 'holding', 'home', 'payouts', 'plan', 'slice', 'steps', 'term', 'undefined'].sort()
		);
		const marks = new Set(RECORDS.flatMap(({ picture }) => picture.time?.stops.map((s) => s.mark) ?? []));
		expect([...marks].sort()).toEqual([
			'balance',
			'bought',
			'credit',
			'end',
			'interest',
			'opened',
			'payment',
			'payout',
			'price',
			'unlock',
			'value'
		]);
	});

	it.each(RECORDS)('MA-501 QA-a1: $name has one figure at a time, and a sentence that is about it', (record) => {
		const { sheet, picture } = record;
		const time = timelineOf(sheet, picture);
		for (const hidden of [false, true]) {
			const shown = hidden ? untold(picture) : picture;
			for (const { stop, i } of walk(time)) {
				const said = saidAt({ time, picture: shown, i, value: sheet.value, hidden });
				const at = `${stop.label} (${String(i)})`;
				// at rest it is the one on the Assets list, and anywhere else the date's own
				expect(said.fig, at).toEqual(i === time.here ? sheet.value : stop.fig);
				if (!said.fig) expect(said.words, at).toBe(stop.name);
				expect(said.name, at).not.toBe('');
				expect(apart(said, said.pairs), at).toBeUndefined();
			}
		}
	});

	it.each(RECORDS)(
		'MA-501 R1-f305 R1-f310: $name says of each part, and of each figure of its band, only its own',
		(record) => {
			const { sheet, picture } = record;
			const time = timelineOf(sheet, picture);
			for (const { stop, i } of walk(time)) {
				for (const pair of stop.pairs ?? []) {
					const said = saidNear({ picture, time, i, key: pair.key, hidden: false });
					const at = `${pair.label}, ${stop.label} (${String(i)})`;
					expect([said?.name, said?.fig], at).toEqual([pair.label, pair.fig]);
					if (i !== time.here) expect(said?.text, at).toEqual(stop.text);
					else if (said?.text.length && pair.fig)
						expect(
							figsIn(said.text).some((f) => same(f, pair.fig)),
							at
						).toBe(true);
				}
			}
			for (const fact of picture.facts ?? []) {
				const key = fact.lights?.[0];
				if (key === undefined) continue;
				const said = saidNear({ picture, time, i: time.here, key, fact: fact.id, hidden: false });
				expect([said?.name, said?.fig, said?.change], fact.label).toEqual([fact.label, fact.fig, fact.change]);
				const fig = fact.fig ?? fact.change?.fig;
				const figs = figsIn(said?.text ?? []);
				if (fig && figs.length > 0)
					expect(
						figs.some((f) => same(f, fig)),
						`${fact.label}: ${plain(said?.text ?? [])}`
					).toBe(true);
			}
		}
	);

	it.each(RECORDS)(
		'MA-501 R2-f301: $name has each figure of its band at the date it turns to, or says it of today’s',
		({ sheet, picture }) => {
			const time = timelineOf(sheet, picture);
			for (const fact of picture.facts ?? []) {
				const to = dateOf(fact, time);
				if (to === undefined) continue;
				// at rest a turn to today's date changes nothing in front
				expect(to, fact.label).not.toBe(time.here);
				if (!fact.fig) continue;
				const said = saidAt({ time, picture, i: to, value: sheet.value, hidden: false });
				const figs = [said.fig, ...said.pairs.map((p) => p.fig), ...figsIn(said.text)];
				expect(
					figs.some((f) => same(f, fact.fig)),
					`${fact.label}, at ${said.name}`
				).toBe(true);
			}
		}
	);

	it.each(RECORDS)(
		'MA-501 R1-f304: $name is drawn as large as its figure is, and each label points at its part',
		(record) => {
			const { sheet, picture } = record;
			const time = timelineOf(sheet, picture);
			const plan = planOf(record, time);
			// a heap is as high as its figure, and the front of a thing covers it; what was put in for a term stays as it was
			const drawn = (i: number): number =>
				plan.heap ? plan.heapTop(restAt(i)) - plan.heapFoot : plan.high(restAt(i)) ** 2;
			const largest = Math.max(...time.stops.map((_, i) => drawn(i)));
			const most = Math.max(...time.stops.map((s) => Number(s.fig?.amount ?? 0)));
			const payouts = time.stops.some((s) => s.mark === 'payout');
			for (const { stop, i } of walk(time)) {
				const at = `${stop.label} (${String(i)})`;
				const part = drawn(i) / largest;
				// QA-a1: interest paid at maturity is in the heap before it is in the figure, which is what was put in
				const waits = stop.mark === 'interest' && same(stop.fig, stop.pairs?.find((p) => p.key === 'put')?.fig);
				if (payouts) expect(part, at).toBeCloseTo(i / (time.stops.length - 1), 6);
				else if (!plan.heap && !plan.grows) expect(part, at).toBe(1);
				else if (stop.fig) expect(part, at).toBeCloseTo(waits ? Number(stop.size) : Number(stop.fig.amount) / most, 2);
				// each amount about a part has a place of its own on the picture
				const tips = (stop.pairs ?? [])
					.filter(({ tone, fig }) => fig && ['own', 'owed', 'in', 'grew'].includes(tone ?? ''))
					.map(({ key, label }) => {
						const anchor = plan.anchor(key, restAt(i));
						expect(anchor, `${label}, ${at}`).not.toBeNull();
						return JSON.stringify(anchor?.tip);
					});
				expect(new Set(tips).size, at).toBe(tips.length);
			}
		}
	);
});
