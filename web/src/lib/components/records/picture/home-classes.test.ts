// MA-489: the pictures' stylesheets are the whole app's, as every one in app.css is, so a class of theirs that another
// component wears changes that component. The flat's own `.fl` moved the labels on the chat's file card (R1-f403).
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const LIB = fileURLToPath(new URL('../../../', import.meta.url));
const ROUTES = fileURLToPath(new URL('../../../../routes/', import.meta.url));
const read = (path: string) => readFileSync(path, 'utf8');
const names = (text: string, name: RegExp) => [...text.matchAll(name)].map((m) => m[1] ?? '');

/** The classes each selector of a stylesheet asks for, one list a selector. */
function selectorsOf(css: string): { selector: string; classes: string[] }[] {
	const rules = css
		.split('*/')
		.map((part) => part.split('/*')[0])
		.join('');
	return names(rules, /([^{}]+)\{/g)
		.filter((head) => !head.trim().startsWith('@'))
		.flatMap((head) => head.split(/,(?![^(]*\))/))
		.map((one) => ({ selector: one.trim(), classes: names(one.split(':not(')[0] ?? '', /\.([a-zA-Z][\w-]*)/g) }))
		.filter(({ classes }) => classes.length > 0);
}
/** Every word in a component's class attributes, but for the pictures' own components. */
function wornIn(folder: string): { file: string; worn: Set<string> }[] {
	return readdirSync(folder, { recursive: true, encoding: 'utf8' })
		.filter((file) => file.endsWith('.svelte') && !file.includes('records/picture/'))
		.map((file) => {
			const text = read(folder + file);
			const said = [
				// a name inside braces is a value of the component's, and only a quoted word there is a class
				...names(text, /class="([^"]*)"/g).flatMap((c) => [
					c.replace(/\{[^}]*\}/g, ' '),
					...names(c, /\{([^}]*)\}/g).flatMap((value) => names(value, /'([^']*)'/g))
				]),
				...names(text, /class:([\w-]+)/g),
				...names(text, /class=\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g)
			];
			return { file, worn: new Set(said.flatMap((s) => s.match(/[a-zA-Z][\w-]*/g) ?? [])) };
		});
}

describe('MA-489: a picture’s styles stay on the pictures', () => {
	const others = [...wornIn(LIB), ...wornIn(ROUTES)];

	it('reads the components it is about', () => {
		expect(others.length).toBeGreaterThan(100);
		expect(others.find(({ file }) => file.endsWith('chat/DraftCard.svelte'))?.worn).toContain('fl');
		expect(selectorsOf('/* a */ .fl,\n.x :is(.y, .z) { a: b }').map((s) => s.classes)).toEqual([
			['fl'],
			['x', 'y', 'z']
		]);
	});

	it.each(['pic-homes', 'pic-steps', 'pic-holdings'])('no rule of %s.css reaches another component', (sheet) => {
		const rules = selectorsOf(read(`${LIB}styles/${sheet}.css`));
		expect(rules.length).toBeGreaterThan(50);
		const reached = rules.flatMap(({ selector, classes }) =>
			others.filter(({ worn }) => classes.every((c) => worn.has(c))).map(({ file }) => `${selector} in ${file}`)
		);
		expect(reached).toEqual([]);
	});
});
