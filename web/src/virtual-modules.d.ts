// The dev-only overlay of the owner's own figures (MA-378, web/local-figures.ts): a household-v5 set under
// `pnpm dev:local` with the owner's file in place, null in every build, preview, vitest and CI run. `unknown` includes
// null; the value is read through assertV5 (#lib/stub/household.ts), never trusted as typed.
declare module 'virtual:mypaisa/local-figures' {
	const figures: unknown;
	export default figures;
}
