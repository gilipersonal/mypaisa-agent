/** MA-390 1c (t9): the Admin center's section shown draws its own cards' shapes while it is read. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import PageState from './PageState.svelte';

const cards = (html: string) => html.split('class="mp-card cpad ad-skc"').length - 1;

describe('MA-390 AC3: the Admin center’s sections load in their own cards’ shapes', () => {
	it('MA-390 AC3: Spend keeps its cards’ titles as words and draws the meters and ladders as shapes', () => {
		const html = render(PageState, { props: { state: 'loading', page: 'spend' } }).body;
		for (const title of ['Claude · prod', 'Guards under the ladder', 'This cycle, by member', 'AWS and others']) {
			expect(html).toContain(title);
		}
		expect(cards(html)).toBe(5);
		expect(html).toContain('ad-sk bar');
		expect(html).toContain('Reading the meters…');
	});

	it('MA-390 AC3: People draws members as rows and the security log’s days; Alerts its list and settings', () => {
		const people = render(PageState, { props: { state: 'loading', page: 'people' } }).body;
		expect(people).toContain('Security log');
		expect(people.split('ad-skav').length - 1).toBe(3);
		const alerts = render(PageState, { props: { state: 'loading', page: 'alerts' } }).body;
		expect(alerts).toContain('Where alerts go');
		expect(cards(alerts)).toBe(5);
	});

	it('MA-390 AC3: the shapes are hidden from screen readers, which hear one line; a failure keeps its card', () => {
		const html = render(PageState, { props: { state: 'loading' } }).body;
		expect(html).toContain('class="mp-cols ad-skr" aria-hidden="true"');
		expect(html).toContain('Reading the Admin center…');
		const failed = render(PageState, { props: { state: 'failed', at: '10:22' } }).body;
		expect(failed).toContain('Can’t reach MyPaisa right now');
		expect(failed).toContain('did not answer at 10:22');
		expect(failed).not.toContain('mp-skel');
	});
});
