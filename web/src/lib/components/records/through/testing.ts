/** Just enough of a browser's page to mount an asset's page in Node (MA-501): what Svelte asks of a document, the focus, a
 * press, and boxes of the size a test gives them. Only a `.svelte.effect.test.ts` imports it. */
type Heard = (e: unknown) => void;
const asList = (nodes: readonly (PageNode | string)[]): PageNode[] =>
	nodes.map((n) => (typeof n === 'string' ? new PageText(n) : n));

/** A node, and each it is in, up to the page. */
function* upFrom(node: PageNode | null): Generator<PageNode> {
	for (let at = node; at; at = at.parentNode) yield at;
}

class PageNode {
	readonly nodeType: number = 0;
	nodeValue: string | null = null;
	parentNode: PageNode | null = null;
	childNodes: PageNode[] = [];
	readonly #heard = new Map<string, Set<Heard>>();

	get firstChild(): PageNode | null {
		return this.childNodes[0] ?? null;
	}
	get lastChild(): PageNode | null {
		return this.childNodes.at(-1) ?? null;
	}
	get nextSibling(): PageNode | null {
		const all = this.parentNode?.childNodes ?? [];
		return all[all.indexOf(this) + 1] ?? null;
	}
	get isConnected(): boolean {
		return [...upFrom(this)].some((n) => n instanceof PageDocument);
	}
	get textContent(): string {
		return this.nodeValue ?? this.childNodes.map((n) => (n.nodeType === 8 ? '' : n.textContent)).join('');
	}
	set textContent(to: string) {
		if (this.nodeValue !== null) this.nodeValue = to;
		else {
			for (const node of [...this.childNodes]) node.remove();
			if (to !== '') this.append(to);
		}
	}
	insertBefore(node: PageNode, before: PageNode | null): PageNode {
		for (const one of node instanceof PageFragment ? [...node.childNodes] : [node]) {
			one.remove();
			one.parentNode = this;
			this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, one);
		}
		return node;
	}
	appendChild(node: PageNode): PageNode {
		return this.insertBefore(node, null);
	}
	removeChild(node: PageNode): void {
		node.remove();
	}
	append(...nodes: (PageNode | string)[]): void {
		for (const node of asList(nodes)) this.appendChild(node);
	}
	before(...nodes: (PageNode | string)[]): void {
		for (const node of asList(nodes)) this.parentNode?.insertBefore(node, this);
	}
	remove(): void {
		if (!this.parentNode) return;
		// what has the focus loses it with its place on the page, as in a browser
		const { activeElement } = page;
		if (activeElement && activeElement !== page.body && this.contains(activeElement)) page.activeElement = page.body;
		this.parentNode.childNodes = this.parentNode.childNodes.filter((n) => n !== this);
		this.parentNode = null;
	}
	contains(node: PageNode | null): boolean {
		return [...upFrom(node)].includes(this);
	}
	/** Itself alone; `cloneNode` adds what is in it. */
	protected copy(): PageNode {
		return new PageNode();
	}
	cloneNode(deep = false): PageNode {
		const made = this.copy();
		if (deep) made.append(...this.childNodes.map((n) => n.cloneNode(true)));
		return made;
	}
	addEventListener(type: string, f: Heard): void {
		this.#heard.set(type, (this.#heard.get(type) ?? new Set()).add(f));
	}
	removeEventListener(type: string, f: Heard): void {
		this.#heard.get(type)?.delete(f);
	}
	/** Gives an event to who listens, here and up to the window. */
	fire(type: string, more: object = {}): { defaultPrevented: boolean } {
		const path = [...upFrom(this), view];
		const e = {
			type,
			target: this,
			cancelBubble: false,
			defaultPrevented: false,
			composedPath: () => path,
			preventDefault: () => {
				e.defaultPrevented = true;
			},
			...more
		};
		for (const node of path) for (const f of [...(node.#heard.get(type) ?? [])]) f.call(node, e);
		return e;
	}
}

class PageText extends PageNode {
	override readonly nodeType = 3;
	constructor(text = '') {
		super();
		this.nodeValue = text;
	}
	protected override copy(): PageNode {
		return new PageText(this.nodeValue ?? '');
	}
}
class PageComment extends PageNode {
	override readonly nodeType = 8;
	constructor(text = '') {
		super();
		this.nodeValue = text;
	}
	protected override copy(): PageNode {
		return new PageComment(this.nodeValue ?? '');
	}
}
class PageFragment extends PageNode {
	override readonly nodeType = 11;
	protected override copy(): PageNode {
		return new PageFragment();
	}
}

const VOID = new Set(['br', 'hr', 'img', 'input', 'link', 'meta']);
/** What Svelte's compiler writes into a template: whole tags, quoted or bare attributes, comments and text. A bare value holds
 * no quote, so that a tag can be read in one way only. */
function readInto(root: PageNode, html: string): void {
	let at = root;
	for (const [piece, close, open, given = '', end] of html.matchAll(
		/<!--.*?-->|<\/([\w-]+)>|<([\w-]+)((?:\s+[^\s"=>/]+(?:="[^"]*"|=[^\s">]*)?)*)\s*(\/?)>|[^<]+/gs
	)) {
		if (piece.startsWith('<!--')) at.append(new PageComment(piece.slice(4, -3)));
		else if (close !== undefined) at = at.parentNode ?? root;
		else if (open === undefined) at.append(piece);
		else {
			const made = new PageElement(open);
			for (const [, name = '', quoted, bare] of given.matchAll(/([^\s=]+)(?:="([^"]*)"|=(\S*))?/g))
				made.setAttribute(name, quoted ?? bare ?? '');
			at.append(made);
			if (end !== '/' && !VOID.has(open)) at = made;
		}
	}
}

/** `.a`, `[b]`, `[b="c"]` and a tag's name, together or one inside another. */
function fits(node: PageElement, what: string): boolean {
	const parts = what.trim().split(/\s+(?![^[]*\])/);
	const own = parts.pop() ?? '';
	const is = [...own.matchAll(/\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|([\w-]+)/g)].every(
		([, name, attribute, value, tag]) =>
			name !== undefined
				? node.classList.contains(name)
				: attribute !== undefined
					? node.hasAttribute(attribute) && (value === undefined || node.getAttribute(attribute) === value)
					: node.localName === tag
	);
	if (!is || parts.length === 0) return is;
	const within = parts.join(' ');
	for (const up of upFrom(node.parentNode)) if (up instanceof PageElement && fits(up, within)) return true;
	return false;
}

export class PageElement extends PageNode {
	override readonly nodeType = 1;
	readonly localName: string;
	readonly content = new PageFragment();
	readonly #attributes = new Map<string, string>();
	readonly #styles = new Map<string, string>();
	scrollTop = 0;
	readonly scrollHeight = 0;
	readonly style = {
		setProperty: (name: string, to: string) => void this.#styles.set(name, to),
		removeProperty: (name: string) => void this.#styles.delete(name),
		getPropertyValue: (name: string) => this.#styles.get(name) ?? '',
		set cssText(to: string) {
			for (const one of to.split(';')) {
				const colon = one.indexOf(':');
				if (colon > 0) this.setProperty(one.slice(0, colon).trim(), one.slice(colon + 1).trim());
			}
		}
	};
	readonly classList = {
		contains: (name: string) => this.className.split(' ').includes(name),
		add: (name: string) => {
			this.classList.toggle(name, true);
		},
		remove: (name: string) => {
			this.classList.toggle(name, false);
		},
		toggle: (name: string, on: boolean) => {
			this.className = [...this.className.split(' ').filter((n) => n !== name), ...(on ? [name] : [])].join(' ');
		}
	};

	constructor(name: string) {
		super();
		this.localName = name.toLowerCase();
	}
	get nodeName(): string {
		return this.localName.toUpperCase();
	}
	get className(): string {
		return this.getAttribute('class') ?? '';
	}
	set className(to: string) {
		this.setAttribute('class', to);
	}
	get dataset(): Record<string, string> {
		const data = [...this.#attributes].filter(([name]) => name.startsWith('data-'));
		return Object.fromEntries(data.map(([name, to]) => [name.slice(5), to]));
	}
	get inert(): boolean {
		return this.hasAttribute('inert');
	}
	set inert(on: boolean) {
		if (on) this.setAttribute('inert', '');
		else this.removeAttribute('inert');
	}
	set innerHTML(html: string) {
		readInto(this.content, html);
	}
	getAttribute(name: string): string | null {
		return this.#attributes.get(name) ?? null;
	}
	hasAttribute(name: string): boolean {
		return this.#attributes.has(name);
	}
	setAttribute(name: string, to: unknown): void {
		this.#attributes.set(name, String(to));
	}
	removeAttribute(name: string): void {
		this.#attributes.delete(name);
	}
	protected override copy(): PageNode {
		const made = new PageElement(this.localName);
		for (const [name, to] of this.#attributes) made.setAttribute(name, to);
		return made;
	}
	matches(what: string): boolean {
		return fits(this, what);
	}
	closest(what: string): PageElement | null {
		for (const at of upFrom(this)) if (at instanceof PageElement && at.matches(what)) return at;
		return null;
	}
	querySelectorAll(what: string): PageElement[] {
		return this.childNodes.flatMap((n) =>
			n instanceof PageElement ? [...(n.matches(what) ? [n] : []), ...n.querySelectorAll(what)] : []
		);
	}
	querySelector(what: string): PageElement | null {
		return this.querySelectorAll(what)[0] ?? null;
	}
	focus(): void {
		page.activeElement = this;
	}
	/** Every box is as wide as the page and as high as its screen, from its top left corner. */
	get clientWidth(): number {
		return page.width;
	}
	get clientHeight(): number {
		return page.height;
	}
	get offsetWidth(): number {
		return page.width;
	}
	get offsetHeight(): number {
		return page.height;
	}
	getBoundingClientRect() {
		return { left: 0, top: 0, right: page.width, bottom: 100, width: page.width, height: 100 };
	}
	scrollTo(): void {
		/* nothing scrolls */
	}
	scrollIntoView(): void {
		/* nothing scrolls */
	}
}

class PageDocument extends PageNode {
	override readonly nodeType = 9;
	readonly body = new PageElement('body');
	readonly documentElement = new PageElement('html');
	readonly fonts = { ready: Promise.resolve() };
	activeElement: PageElement | null = this.body;
	width = 390;
	height = 844;
	constructor() {
		super();
		this.append(this.body);
	}
	createElement = (name: string) => new PageElement(name);
	createElementNS = (_: string, name: string) => new PageElement(name);
	createTextNode = (text: string) => new PageText(text);
	createComment = (text: string) => new PageComment(text);
	createDocumentFragment = () => new PageFragment();
	importNode = (node: PageNode, deep: boolean) => node.cloneNode(deep);
	getElementById = (id: string) => this.body.querySelector(`[id="${id}"]`);
	querySelector = (what: string) => this.body.querySelector(what);
	querySelectorAll = (what: string) => this.body.querySelectorAll(what);
}

/** The window hears what the page does not take. */
const view = new PageNode();
export const page = new PageDocument();

interface Watch {
	tell: (entries: { contentRect: { width: number } }[]) => void;
	boxes: Set<PageElement>;
}
const watches = new Set<Watch>();
const frames = new Map<number, FrameRequestCallback>();
let asked = 0;

/** The browser draws: each frame that is waited for is given once. */
export function draw(): void {
	const due = [...frames.values()];
	frames.clear();
	for (const frame of due) frame(performance.now());
}
/** The browser tells who watches a box that its size has changed. */
export function resized(box: PageElement): void {
	for (const { tell, boxes } of watches) if (boxes.has(box)) tell([{ contentRect: { width: page.width } }]);
}

// Svelte takes the document as it is first read, so a browser's is there from here on: a test imports this file first.
Object.assign(globalThis, {
	window: globalThis,
	document: page,
	Node: PageNode,
	Element: PageElement,
	HTMLElement: PageElement,
	HTMLMediaElement: class {
		readonly paused = true;
	},
	Text: PageText,
	Comment: PageComment,
	customElements: { get: () => undefined },
	getComputedStyle: (node: PageElement) => node.style,
	addEventListener: view.addEventListener.bind(view),
	removeEventListener: view.removeEventListener.bind(view),
	matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }),
	requestAnimationFrame: (frame: FrameRequestCallback) => {
		frames.set(++asked, frame);
		return asked;
	},
	cancelAnimationFrame: (id: number) => frames.delete(id),
	ResizeObserver: class {
		readonly #watch: Watch;
		constructor(tell: Watch['tell']) {
			this.#watch = { tell, boxes: new Set() };
			watches.add(this.#watch);
		}
		observe(box: PageElement): void {
			this.#watch.boxes.add(box);
		}
		disconnect(): void {
			watches.delete(this.#watch);
		}
	}
});

/** An empty page, `width` wide, with the shell's `#main` in it, which it gives. */
export function openPage(width: number): PageElement {
	page.width = width;
	Object.assign(globalThis, { innerWidth: width });
	page.body.textContent = '';
	page.activeElement = page.body;
	frames.clear();
	watches.clear();
	const main = new PageElement('main');
	main.setAttribute('id', 'main');
	page.body.append(main);
	return main;
}
