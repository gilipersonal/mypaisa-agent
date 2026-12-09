/** A member's files kept and not read, as the stub keeps them (MA-37, cs and cdraw): a member who is not an admin sends
 * a file; it is kept and nothing reads it, and the household's admin is told in his chat and reads it into a card from
 * Files. The api keeps every file for every door; the stub keeps what was sent here in this browser's storage, so the
 * admin opened in the same browser (no `?as=`) is told of the file the member sent with `?as=`. Only what Files lists
 * is kept: the file's name, kind, shape and size, who sent it, when, and the words sent with it; never the file's bytes
 * and never a password. Storage may be blocked: the list then lasts as long as the page. */
import type { KeyValue } from '#lib/chat/outbox.ts';

export interface InboxFile {
	id: string;
	name: string;
	/** "Screenshot", "Photo", "PDF". */
	kind: string;
	/** "1170 × 2532", "2 pages". */
	shape: string;
	kb: number;
	/** The member's id. */
	sentBy: string;
	/** The household's day and time, "2026-12-02T10:12". */
	at: string;
	/** The words sent with it, if any: "My SIPP’s value this month". */
	words: string;
	/** The stub's own images of it, for Files. */
	pages?: readonly string[];
}

const KEY = 'mp.stub.files';

const isText = (v: unknown): v is string => typeof v === 'string';

function parse(raw: string | null | undefined): InboxFile[] {
	if (!raw) return [];
	try {
		const v = JSON.parse(raw) as unknown;
		if (!Array.isArray(v)) return [];
		return v.flatMap((x: unknown) => {
			if (typeof x !== 'object' || x === null) return [];
			const f = x as Record<string, unknown>;
			const ok =
				isText(f.id) &&
				isText(f.name) &&
				isText(f.kind) &&
				isText(f.shape) &&
				typeof f.kb === 'number' &&
				isText(f.sentBy) &&
				isText(f.at) &&
				isText(f.words);
			return ok
				? [
						{
							id: f.id as string,
							name: f.name as string,
							kind: f.kind as string,
							shape: f.shape as string,
							kb: f.kb as number,
							sentBy: f.sentBy as string,
							at: f.at as string,
							words: f.words as string,
							...(Array.isArray(f.pages) && f.pages.every(isText) ? { pages: f.pages } : {})
						}
					]
				: [];
		});
	} catch {
		return [];
	}
}

export class FileInbox {
	#memory: InboxFile[] = [];

	constructor(private readonly store?: KeyValue) {}

	list(): InboxFile[] {
		try {
			const stored = this.store?.getItem(KEY);
			if (stored !== null && stored !== undefined) return parse(stored);
		} catch {
			// blocked: the page's own copy
		}
		return this.#memory;
	}

	add(file: InboxFile): void {
		this.#save([...this.list().filter((f) => f.id !== file.id), file]);
	}

	/** Read into a card by an admin: it is no longer waiting. */
	remove(id: string): void {
		this.#save(this.list().filter((f) => f.id !== id));
	}

	#save(files: InboxFile[]): void {
		this.#memory = files;
		try {
			this.store?.setItem(KEY, JSON.stringify(files));
		} catch {
			// blocked: the list lasts as long as the page
		}
	}
}
