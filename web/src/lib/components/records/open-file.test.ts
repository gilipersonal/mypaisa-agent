import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import type { OpenFrom, OpenLink } from '#lib/api/documents.ts';
import { DOCUMENT_HOSTS } from '#lib/api/document-hosts.ts';
import { askOpen, documentLink, fileKey, opensFile, saveLink, type LinkDocument } from './open-file.ts';

const LINK: OpenLink = {
	url: 'https://mypaisa-dev-documents.s3.amazonaws.com/h/m/2026/12/doc1?X-Amz-Signature=s',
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
			expect(documentLink(url)).toBe(false);
		}
	});
});

/** Links on hosts the CSP does not name, or on a named host in a form that is not its origin: each refused. */
const STRANGERS = [
	'https://files.test/h/doc1?X-Amz-Signature=s',
	'https://evil.example/mypaisa-dev-documents.s3.amazonaws.com/doc1',
	'https://mypaisa-dev-documents.s3.amazonaws.com.evil.example/doc1',
	'https://mypaisa-staging-documents.s3.amazonaws.com/doc1',
	'https://mypaisa-dev-documents.s3.us-east-1.amazonaws.com/doc1',
	'https://s3.amazonaws.com/mypaisa-dev-documents/doc1',
	'https://mypaisa-dev-documents.s3.amazonaws.com:8443/doc1',
	'http://mypaisa-dev-documents.s3.amazonaws.com/doc1',
	'http://mypaisa-prod-documents.s3.amazonaws.com/doc1',
	'https://127.0.0.1:7070/b/k',
	'http://127.0.0.1:7071/b/k',
	'http://localhost:7070/b/k',
	'http://127.0.0.1/b/k',
	'http://[::1]:7070/b/k',
	'https://user:pass@mypaisa-dev-documents.s3.amazonaws.com/doc1',
	'http://x@127.0.0.1:7070/b/k',
	'//mypaisa-dev-documents.s3.amazonaws.com/doc1',
	'blob:https://mypaisa-dev-documents.s3.amazonaws.com/0b1c'
];

describe('MA-148 AC3: only a link on a document host the CSP names is used, to view or to download', () => {
	it('MA-148 AC3: takes each named host’s link, https on S3 and plain http only on the laptop’s file store', () => {
		expect(documentLink('https://mypaisa-dev-documents.s3.amazonaws.com/h/doc1?X-Amz-Signature=s')).toBe(true);
		expect(documentLink('https://mypaisa-prod-documents.s3.amazonaws.com/h/doc1?X-Amz-Signature=s')).toBe(true);
		expect(documentLink('https://MYPAISA-PROD-DOCUMENTS.s3.amazonaws.com:443/h/doc1')).toBe(true);
		expect(documentLink('http://127.0.0.1:7070/b/k?sig=1')).toBe(true);
		for (const host of DOCUMENT_HOSTS) expect(documentLink(`${host}/h/doc1`), host).toBe(true);
	});

	it('MA-148 AC3: refuses any other origin, a host near a named one, the wrong scheme or port, and a link with a user in it', () => {
		for (const url of STRANGERS) expect(documentLink(url), url).toBe(false);
	});

	it('MA-148 AC3: Open refuses an answer on any other host with the “could not be opened” words, and never uses it', async () => {
		for (const url of STRANGERS) {
			const a = api(() => Promise.resolve({ ...LINK, url }));
			await expect(askOpen('doc1', 'sheet', a.ask), url).resolves.toEqual({
				refusal: 'This file could not be opened. Nothing has changed; try again.'
			});
			expect(a.asked).toEqual([['doc1', 'sheet']]);
		}
	});

	it('MA-148 AC3: Download refuses an answer on any other host the same way, and follows nothing', async () => {
		for (const url of STRANGERS) {
			const a = api(() => Promise.resolve({ ...LINK, url }));
			await expect(askOpen('doc1', 'download', a.ask), url).resolves.toEqual({
				refusal: 'This file could not be opened. Nothing has changed; try again.'
			});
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

	it('MA-148 AC3: never follows a web link on a host the CSP does not name', () => {
		const p = page();
		for (const url of STRANGERS) saveLink(url, 'x', p.doc);
		expect(p.log).toEqual([]);
		expect(p.made).toEqual([]);
	});

	it('MA-148 AC3: follows the laptop file store’s http link', () => {
		const p = page();
		saveLink('http://127.0.0.1:7070/b/k?sig=1', 'slip.jpg', p.doc);
		expect(p.log).toEqual(['append', 'click http://127.0.0.1:7070/b/k?sig=1 as slip.jpg', 'remove']);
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
