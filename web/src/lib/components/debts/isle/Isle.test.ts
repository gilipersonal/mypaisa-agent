import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Isle from './Isle.svelte';

describe('a still island on the page', () => {
	it('MA-496: keeps its box from the first moment and says nothing, for the words beside it do', () => {
		const { body } = render(Isle, { props: { what: 'car_loan', tone: 'c4', nth: 1, size: 52 } });
		expect(body).toContain('width: 52px; height: 52px;');
		expect(body).toContain('aria-hidden="true"');
		expect(body.replaceAll(/\s/g, '')).toContain('></span>');
	});
});
