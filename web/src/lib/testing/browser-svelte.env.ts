/** The environment of a test of Svelte's effects (MA-477), a `.svelte.effect.test.ts` file: it and what it imports are
 * compiled as the browser gets them, so `$effect` and `flushSync` run. Every other test runs in Node's, where Svelte
 * draws to a string and an effect never runs. There is no document here, so nothing is drawn. */
import type { Environment } from 'vitest/runtime';

export default {
	name: 'browser-svelte',
	viteEnvironment: 'client',
	setup: () => ({ teardown: () => undefined })
} satisfies Environment;
