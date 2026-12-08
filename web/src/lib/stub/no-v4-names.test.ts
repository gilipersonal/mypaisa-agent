/** MA-380 AC2: no household-v4 name is left in the web app. Across `web/src` and `web/e2e` (code, pages and data: .ts,
 * .js, .svelte, .json, .html) it counts household-v4's member ids in quotes, its members' names, its day (the Friday
 * of its prices) and every mention of its three figure files (its household, future plans and plan figures), and
 * expects none.
 * The two record ids kept by the owner's decision (the pension and the SIPP, `record-parts.ts`) are allowed. The words
 * it looks for are built from pieces, so this file holds none of them. Lesson 49: the scan is proved by a planted line
 * it must find, and it must read a known file first, so a scan that reads nothing fails. Until wave 2 of MA-380 lands
 * and the lead deletes the three v4 files, the whole-tree case fails, naming what is left. */
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const WEB = fileURLToPath(new URL('../../../', import.meta.url));
const ROOTS = [join(WEB, 'src'), join(WEB, 'e2e')];
const EXTENSIONS = ['.ts', '.js', '.svelte', '.json', '.html'];

const IDS = ['ar' + 'un', 'as' + 'ha'];
const NAMES = IDS.map((id) => id.charAt(0).toUpperCase() + id.slice(1));
const DAY = ['Fri', '23', 'Oct'].join(' ');
const FILES = ['household', 'future-plans', 'plan-figures'].map((n) => `${n}.json`);
/** The two record ids kept, with their letters (the owner's decision). */
const ALLOWED = [`pension_${IDS[0] ?? ''}`, `sipp_${IDS[1] ?? ''}`];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERN = new RegExp(
	[
		...IDS.map((id) => `['"\`]${id}['"\`]`),
		...NAMES.map((name) => `\\b${name}\\b`),
		escape(DAY),
		...FILES.map((f) => `(?<![\\w-])${escape(f)}`)
	].join('|'),
	'g'
);

/** The v4 words in a line, the allowed record ids taken out first. */
export function v4Words(line: string): string[] {
	const kept = ALLOWED.reduce((l, id) => l.split(id).join(''), line);
	return [...kept.matchAll(PATTERN)].map((m) => m[0]);
}

interface Hit {
	file: string;
	line: number;
	words: string[];
}

/** Every file under the roots a scan reads. */
function filesUnder(root: string): string[] {
	return readdirSync(root, { recursive: true, encoding: 'utf8' })
		.filter((p) => !p.split(/[\\/]/).includes('node_modules'))
		.map((p) => join(root, p))
		.filter((p) => EXTENSIONS.some((e) => p.endsWith(e)) && statSync(p).isFile());
}

/** The files read, and each line with a v4 word in it. */
function scan(roots: readonly string[]): { read: string[]; hits: Hit[] } {
	const read = roots.flatMap(filesUnder);
	const hits = read.flatMap((file) =>
		readFileSync(file, 'utf8')
			.split('\n')
			.map((text, i) => ({ file: relative(WEB, file), line: i + 1, words: v4Words(text) }))
			.filter((h) => h.words.length > 0)
	);
	return { read, hits };
}

const planted = mkdtempSync(join(tmpdir(), 'mypaisa-no-v4-names-'));
afterAll(() => {
	rmSync(planted, { recursive: true, force: true });
});

describe('MA-380 AC2: no household-v4 name is left in the web app', () => {
	it('MA-380 AC2: the scan finds each kind of v4 word, and passes the two kept record ids', () => {
		expect(v4Words(`const who = '${IDS[0] ?? ''}';`)).toEqual([`'${IDS[0] ?? ''}'`]);
		expect(v4Words(`owners: [["${IDS[1] ?? ''}", 100]]`)).toEqual([`"${IDS[1] ?? ''}"`]);
		expect(v4Words(`${NAMES[0] ?? ''}’s half and ${NAMES[1] ?? ''}’s`)).toEqual(NAMES);
		expect(v4Words(`prices at the ${DAY} close`)).toEqual([DAY]);
		for (const f of FILES) expect(v4Words(`import figures from './${f}';`)).toEqual([f]);
		expect(v4Words(`import v5 from './${FILES[0]?.replace('.json', '-v5.json') ?? ''}';`)).toEqual([]);
		expect(v4Words(`{ ${ALLOWED.join(': 1, ')}: 1 }`)).toEqual([]);
		expect(v4Words(`const lead = LEADS['${ALLOWED[0] ?? ''}'];`)).toEqual([]);
		expect(v4Words('Akash, Mashu and Mani, Wed 2 Dec')).toEqual([]);
	});

	it('MA-380 AC2: the scan bites on a planted line, naming its file and line', () => {
		writeFileSync(join(planted, 'clean.ts'), 'export const who = h.me;\n');
		writeFileSync(join(planted, 'planted.svelte'), `<p>ok</p>\n<p>{'${IDS[1] ?? ''}'}</p>\n`);
		writeFileSync(join(planted, 'skipped.css'), `/* ${NAMES[0] ?? ''} */\n`);
		const { read, hits } = scan([planted]);
		expect(read.map((f) => relative(planted, f)).sort()).toEqual(['clean.ts', 'planted.svelte']);
		expect(hits).toEqual([
			{ file: relative(WEB, join(planted, 'planted.svelte')), line: 2, words: [`'${IDS[1] ?? ''}'`] }
		]);
	});

	it('MA-380 AC2: no v4 name, v4 day or v4 figure file in web/src or web/e2e (fails until wave 2 lands)', () => {
		const { read, hits } = scan(ROOTS);
		// It read the tree: this file, and the household, are among what it read.
		expect(read.length).toBeGreaterThan(100);
		expect(read).toContain(fileURLToPath(import.meta.url));
		expect(read).toContain(join(WEB, 'src/lib/stub/household.ts'));
		expect(hits.map((h) => `${h.file}:${String(h.line)}: ${h.words.join(', ')}`)).toEqual([]);
	});
});
