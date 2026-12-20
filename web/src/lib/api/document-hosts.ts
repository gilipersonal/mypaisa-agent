/** Where a kept file's link may point (MA-148, the pick A). Plain data, no framework: shared by path like the rest of
 * `api/`. */

/** The one origin a kept file's link may use over plain http: the laptop's loopback file store (versitygw). */
export const LOOPBACK_DOCUMENT_HOST = 'http://127.0.0.1:7070';

/** The documents bucket's host in each place a kept file is opened from, in one list that the page's CSP
 * (`vite.config.ts`: `img-src` and `connect-src`) and the viewer's link check (`#lib/components/records/open-file.ts`)
 * both read, so a link the app follows, to view or to download, is always one the CSP lets in, and no other. The
 * viewer shows a photo with an <img> and pdf.js fetches a PDF, from the five-minute link the api answers. On AWS the
 * backend's S3 client signs links on the bucket's global virtual-hosted host (`<bucket>.s3.amazonaws.com`); on the
 * laptop the loopback file store answers. One build serves every place: CI builds the web app once and the release
 * publishes that same build to dev and then prod, and `pnpm preview` serves a build on the laptop for e2e and QA, so
 * the build cannot know which host it is for, and names the three, each an exact origin (no wildcard, no path, no other
 * bucket). */
export const DOCUMENT_HOSTS = [
	LOOPBACK_DOCUMENT_HOST,
	'https://mypaisa-dev-documents.s3.amazonaws.com',
	'https://mypaisa-prod-documents.s3.amazonaws.com'
] as const;
