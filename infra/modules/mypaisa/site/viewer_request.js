// The dashboard's viewer-request function (ARCHITECTURE §8.4, MA-229, MA-73), cloudfront-js-2.0. Runs on the default
// behaviour only, never on /v1/*.
//
// The web app is one shell, index.html, that routes in the browser (adapter-static's fallback). There is no S3
// error-page fallback, so a page path such as /sign-in or /auth/google, whose last segment has no dot, is sent to
// /index.html here. Every real file keeps its own path: the hashed assets, the manifest, the service worker, and
// /.well-known/apple-app-site-association, which has no extension and so is named here, so the iOS app always reads
// the file itself, never the shell.
//
// Tested by site/viewer_request.test.js (scripts/infra_gates.sh).
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri.indexOf('/.well-known/') === 0) {
    return request;
  }
  var last = uri.substring(uri.lastIndexOf('/') + 1);
  if (last.indexOf('.') === -1) {
    request.uri = '/index.html';
  }
  return request;
}
