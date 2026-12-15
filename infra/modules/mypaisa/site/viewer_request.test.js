// The dashboard's viewer-request function, offline (MA-229, MA-73): every path the site serves, and each mutated copy
// of the function is caught (lessons 12 and 16 of .claude/rules/independent-review.md). Run by scripts/infra_gates.sh:
//
//     node infra/modules/mypaisa/site/viewer_request.test.js
//
// The function is loaded as CloudFront loads it, a script with a top-level handler and no module system, in a context
// of its own with nothing from Node in it.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'viewer_request.js'), 'utf8');

function load(code) {
  const handler = vm.runInNewContext(`${code}\n;typeof handler === 'function' ? handler : undefined`, Object.create(null));
  if (typeof handler !== 'function') {
    throw new Error('the code defines no top-level handler');
  }
  return (uri) => handler({ request: { uri, method: 'GET', headers: {}, querystring: {}, cookies: {} } }).uri;
}

// [the path asked for, the path the site bucket is asked for]
const cases = [
  ['/', '/index.html'],
  ['/sign-in', '/index.html'],
  ['/auth/google', '/index.html'],
  ['/claim', '/index.html'],
  ['/join', '/index.html'],
  ['/assets/holdings/abc123', '/index.html'],
  ['/holdings/ftse.all-world/detail', '/index.html'],
  ['/index.html', '/index.html'],
  ['/manifest.webmanifest', '/manifest.webmanifest'],
  ['/service-worker.js', '/service-worker.js'],
  ['/_app/immutable/entry/start.BxV1a2.js', '/_app/immutable/entry/start.BxV1a2.js'],
  ['/_app/version.json', '/_app/version.json'],
  ['/fonts/inter.woff2', '/fonts/inter.woff2'],
  ['/icons/icon-192.png', '/icons/icon-192.png'],
  ['/audit/cas-1.svg', '/audit/cas-1.svg'],
  ['/.well-known/apple-app-site-association', '/.well-known/apple-app-site-association'],
  ['/.well-known/assetlinks.json', '/.well-known/assetlinks.json'],
];

function wrong(code) {
  const run = load(code);
  return cases.filter(([asked, want]) => run(asked) !== want).map(([asked]) => asked);
}

let failures = 0;
function expect(name, held) {
  failures += held ? 0 : 1;
  console.log(`${held ? 'ok  ' : 'FAIL'} ${name}`);
}

// A mutated copy of the function; an anchor not found exactly once fails the case, never passes it (lesson 16).
function mutated(old, replacement) {
  const count = source.split(old).length - 1;
  if (count !== 1) {
    throw new Error(`the mutation's anchor is in the function ${count} times, not once`);
  }
  return source.replace(old, replacement);
}

const fails = wrong(source);
expect(`the function sends each of ${cases.length} paths where it belongs${fails.length ? `: wrong for ${fails.join(', ')}` : ''}`, fails.length === 0);

const unguarded = mutated("if (uri.indexOf('/.well-known/') === 0) {\n    return request;\n  }\n", '');
expect('without the /.well-known/ guard, the association file is sent to the shell', wrong(unguarded).includes('/.well-known/apple-app-site-association'));

const everything = mutated("if (last.indexOf('.') === -1) {", 'if (true) {');
expect('a function that rewrites every path breaks the real files', wrong(everything).includes('/service-worker.js'));

const nothing = mutated("request.uri = '/index.html';", '');
expect('a function that rewrites nothing leaves the page paths to S3', wrong(nothing).includes('/sign-in'));

const wholePath = mutated("var last = uri.substring(uri.lastIndexOf('/') + 1);", 'var last = uri;');
expect('a dot in an earlier segment is not a file: only the last segment counts', wrong(wholePath).includes('/holdings/ftse.all-world/detail'));

let refused = false;
try {
  load('function other(event) { return event.request; }');
} catch (err) {
  refused = /no top-level handler/.test(String(err));
}
expect('code with no handler is refused', refused);

console.log(`viewer-request function: ${cases.length} paths, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
