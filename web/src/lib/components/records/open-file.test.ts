import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import type { OpenFrom, OpenLink } from '#lib/api/documents.ts';
import { askOpen, fileKey, opensFile, saveLink, webLink, type LinkDocument } from './open-file.ts';

const LINK: OpenLink = {
	url: 'https://files.test/h/m/2026/12/doc1?X-Amz-Signature=s',
	expiresAt: '2026-12-21T10:19:00Z',
	name: 'deposit-slip.jpg',
	mime: 'image/jpeg',
	size: 1_200_000,
	sentBy: 'Akash',
	sentAt: '2026-12-20T18:42:00Z',
	caption: 'the deposit slip'
};

/** An api whose asks are recorded in the order they happen. */
function api(answer: () => Promise<OpenLink>) {
	const asked: [string, OpenFrom][] = [];
	const ask = (id: string, from: OpenFrom) => {
		asked.push([id, from]);
		return answer();
	};
	return { ask, asked };
}

describe('MA-148 AC3: Open asks the api once, a logged opening', () => {
	it('MA-148 AC3: one ask per press, from the sheet, and the link comes back', async () => {
		const a = api(() => Promise.resolve(LINK));
		await expect(askOpen('doc1', 'sheet', a.ask)).resolves.toEqual({ link: LINK });
		expect(a.asked).toEqual([['doc1', 'sheet']]);
	});

	it('MA-148 AC3: takes the laptop file store’s http link too', async () => {
		const local = { ...LINK, url: 'http://127.0.0.1:7070/b/k?sig=1' };
		const a = api(() => Promise.resolve(local));
		await expect(askOpen('doc1', 'sheet', a.ask)).resolves.toEqual({ link: local });
	});

	it('MA-148 AC3: each refusal comes back in plain words, saying the file could not be opened', async () => {
		for (const [refusal, words] of [
			[new ApiError(404, 'no_such_file', 'x'), 'there is no file here that you can open'],
			[new ApiError(403, 'not_for_viewers', 'x'), 'files are not open to a viewer'],
			[new ApiError(503, 'files_unavailable', 'x'), 'files are not set up here yet'],
			[new TypeError('Failed to fetch'), 'Nothing has changed; try again.']
		] as const) {
			const a = api(() => Promise.reject(refusal));
			const answer = await askOpen('doc1', 'sheet', a.ask);
			expect(answer.link).toBeUndefined();
			expect(answer.refusal).toMatch(/^This file could not be opened/);
			expect(answer.refusal).toContain(words);
			expect(a.asked).toHaveLength(1);
		}
	});

	it('MA-148 AC3: an answer whose link is not a web link is refused and never used', async () => {
		for (const url of ['javascript:alert(1)', 'data:text/html,x', 'not a url', 'file:///etc/passwd']) {
			const a = api(() => Promise.resolve({ ...LINK, url }));
			await expect(askOpen('doc1', 'sheet', a.ask)).resolves.toEqual({
				refusal: 'This file could not be opened. Nothing has changed; try again.'
			});
			expect(webLink(url)).toBe(false);
		}
	});
});

describe('MA-148 AC3: Download follows its link through a hidden link', () => {
	function page() {
		const log: string[] = [];
		const made: Record<string, unknown>[] = [];
		const doc: LinkDocument = {
			createElement: () => {
				const a = {
					href: '',
					download: '',
					rel: '',
					hidden: false,
					click: () => log.push(`click ${a.href} as ${a.download}`),
					remove: () => log.push('remove')
				};
				made.push(a);
				return a;
			},
			body: { append: () => log.push('append') }
		};
		return { doc, log, made };
	}

	it('MA-148 AC3: makes a hidden link to the answer’s url, named for the file, clicks it, and takes it away', () => {
		const p = page();
		saveLink(LINK.url, 'SBI FD receipt.jpg', p.doc);
		expect(p.log).toEqual(['append', `click ${LINK.url} as SBI FD receipt.jpg`, 'remove']);
		expect(p.made[0]).toMatchObject({ hidden: true, rel: 'noopener' });
	});

	it('MA-148 AC3: never follows a link that is not a web link', () => {
		const p = page();
		saveLink('javascript:alert(1)', 'x', p.doc);
		expect(p.log).toEqual([]);
	});
});

describe('MA-148 AC3: a file row with no id is as it was', () => {
	it('MA-148 AC3: a row with an id opens the file and is keyed by its id; one with none opens the chat, keyed by its name', () => {
		const kept = { id: 'doc1', name: 'deposit-slip.jpg', note: 'Photo · the deposit slip' };
		const listed = { name: 'HDFC statement', note: 'PDF · Sun 20 Dec 2026 · 1.2 MB' };
		expect(opensFile(kept)).toBe(true);
		expect(fileKey(kept)).toBe('doc1');
		expect(opensFile(listed)).toBe(false);
		expect(fileKey(listed)).toBe('HDFC statement');
		expect(opensFile({ ...listed, id: '' })).toBe(false);
		expect(opensFile({ ...listed, id: null })).toBe(false);
		expect(fileKey({ ...listed, id: null })).toBe('HDFC statement');
	});
});
