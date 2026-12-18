// MA-435, round 1 of the review: app.html's painted curtain, checked where it runs, in Chromium. Two greps on the CSS
// passed while the rules they named did nothing, so each check here runs the rule and reads what the browser made of
// it, after a control that shows it can see the thing at all (lesson 49):
//
// - R1-f1, opened from the home screen the mark is held whole and only the ring fills. The page as app.html paints it,
//   with motion allowed: as it is, document.getAnimations() must hold the whole drawing; with `display-mode:
//   standalone` forced (the media rewritten to `all`, since Playwright cannot emulate a display mode), the ring's fill
//   alone.
// - R1-f4, on Google's way back (html.mp-g) a screen reader hears the painted "Back from Google" and never the launch's
//   "Opening MyPaisa" under it. Chromium's own accessibility tree (CDP) must name the curtain's line "Back from
//   Google" there, and "Opening MyPaisa" on a plain load.
//
//   node web/scripts/curtain-check.js [path/to/app.html]
//
// Prints a line per check, then PASS or FAIL; exits 0 on PASS, 1 on a failed check, 2 when it cannot run, and never
// runs longer than 60 s. It starts no server, reads no network and installs nothing: the page is set from the file's
// text, in Chromium. It tries the web app's own Playwright first, @playwright/test from web/node_modules (what CI's
// Review tooling job installs, with its Chromium); if that or its browser is missing, the laptop's fallback, the repo
// tooling's scripts/node_modules/playwright-core. If neither launches it fails closed (exit 2), naming both and the
// command that installs the first one's browser.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LIMIT_MS = 60_000;
const DRAWING = ['mpc-dot', 'mpc-fill', 'mpc-in', 'mpc-settle', 'mpc-w'];
const STANDALONE = ['mpc-fill'];
const OPENING = 'Opening MyPaisa';
const BACK = 'Back from Google';

const file = process.argv[2] ?? fileURLToPath(new URL('../src/app.html', import.meta.url));
const html = readFileSync(file, 'utf8');

const guard = setTimeout(() => {
	console.log(`FAIL: the check ran past ${String(LIMIT_MS / 1000)} s`);
	process.exit(2);
}, LIMIT_MS);
guard.unref();

/** The page as app.html paints it before any script: its style and its curtain, nothing of SvelteKit's. */
function painted({ standalone = false, google = false } = {}) {
	const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>') + '</style>'.length);
	const curtain = html.slice(html.indexOf('<div id="mp-curtain"'), html.indexOf('<div style="display: contents">'));
	if (!style.includes('.mpc-orb') || !curtain.includes('class="mpc-orb"')) throw new Error(`no curtain in ${file}`);
	const media = '@media (display-mode: standalone)';
	if (standalone && !style.includes(media)) throw new Error(`no ${media} rule in ${file}`);
	const css = standalone ? style.replace(media, '@media all') : style;
	return `<!doctype html><html lang="en-GB"${google ? ' class="mp-g"' : ''}><head>${css}</head><body>${curtain}</body></html>`;
}

const INSTALL = 'corepack pnpm@12.16.1 --dir web exec playwright install chromium';

/** Where each Playwright is, in the order tried: the web app's own, then the laptop's fallback. */
function sources() {
	const web = fileURLToPath(new URL('../node_modules/@playwright/test/index.mjs', import.meta.url));
	const tooling = fileURLToPath(new URL('../../scripts/node_modules/playwright-core/index.mjs', import.meta.url));
	return [
		{ name: '@playwright/test in web/node_modules', path: web },
		{ name: 'the fallback, playwright-core in scripts/node_modules', path: tooling }
	];
}

/** Chromium from the first Playwright that launches one: the web app's own, else the fallback. */
async function launch() {
	const missed = [];
	for (const { name, path } of sources()) {
		if (!existsSync(path)) {
			missed.push(`${name}: not installed (${path})`);
			continue;
		}
		try {
			const { chromium } = await import(pathToFileURL(path).href);
			return await chromium.launch({ timeout: 20_000 });
		} catch (error) {
			missed.push(`${name}: ${(error instanceof Error ? error.message : String(error)).split('\n')[0]}`);
		}
	}
	throw new Error(
		`no Chromium to run the check in. Tried ${missed.join('; then ')}. Install the web app's Chromium with: ${INSTALL}`
	);
}

/** A fresh tab with motion allowed, the page set; `read` gets the tab and returns what it saw. */
async function inTab(browser, content, read) {
	const context = await browser.newContext({ reducedMotion: 'no-preference', colorScheme: 'light' });
	try {
		const tab = await context.newPage();
		tab.setDefaultTimeout(10_000);
		await tab.setContent(content, { waitUntil: 'load' });
		return await read(tab);
	} finally {
		await context.close();
	}
}

/** The names of the CSS animations running in the page, one each, sorted. */
const animations = (tab) =>
	tab.evaluate(() =>
		[...new Set(document.getAnimations().map((run) => ('animationName' in run ? String(run.animationName) : '')))]
			.filter(Boolean)
			.sort()
	);

/** The text Chromium's accessibility tree exposes in the page, node by node (not ignored, named). */
async function heard(tab) {
	const cdp = await tab.context().newCDPSession(tab);
	const { nodes } = await cdp.send('Accessibility.getFullAXTree');
	return nodes.filter((n) => !n.ignored && n.role?.value === 'StaticText').map((n) => String(n.name?.value ?? ''));
}

const same = (a, b) => a.length === b.length && a.every((name, i) => name === b[i]);

let failed = false;
function report(ok, good, bad) {
	if (!ok) failed = true;
	console.log(ok ? `ok   ${good}` : `FAIL ${bad}`);
}

let browser;
try {
	browser = await launch();
} catch (error) {
	console.log(`FAIL: ${error instanceof Error ? error.message : String(error)}`);
	process.exit(2);
}
try {
	const tabRuns = await inTab(browser, painted(), animations);
	report(
		same(tabRuns, DRAWING),
		`R1-f1 control: in a browser tab the mark draws itself (${tabRuns.join(', ')})`,
		`R1-f1 control: in a browser tab the drawing should run (${DRAWING.join(', ')}); ran: ${tabRuns.join(', ')}`
	);
	const homeRuns = await inTab(browser, painted({ standalone: true }), animations);
	report(
		same(homeRuns, STANDALONE),
		`R1-f1: from the home screen only the ring fills (${homeRuns.join(', ')})`,
		`R1-f1: from the home screen only ${STANDALONE.join(', ')} should run; ran: ${homeRuns.join(', ')}`
	);
	const plain = await inTab(browser, painted(), heard);
	report(
		plain.includes(OPENING) && !plain.includes(BACK),
		`R1-f4 control: a plain load is heard as "${OPENING}"`,
		`R1-f4 control: a plain load should be heard as "${OPENING}" alone; heard: ${plain.join(' | ')}`
	);
	const back = await inTab(browser, painted({ google: true }), heard);
	report(
		back.includes(BACK) && !back.includes(OPENING),
		`R1-f4: on Google's way back only "${BACK}" is heard`,
		`R1-f4: on Google's way back "${BACK}" alone should be heard; heard: ${back.join(' | ')}`
	);
} catch (error) {
	failed = true;
	console.log(`FAIL: ${error instanceof Error ? error.message : String(error)}`);
} finally {
	await browser.close();
}
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed ? 1 : 0);
