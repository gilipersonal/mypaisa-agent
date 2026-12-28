// node kit/hidden.cjs <record>...: every record's page with the amounts hidden, on a laptop, a phone and the iPhone. Refuses any amount, per cent
// or number of shares, and any account number, left in the text or in a spoken label. A plain rate on record may stay ("6.9%"): it is no amount.
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.resolve(__dirname, '..'), REPO = path.resolve(root, require('child_process').execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: root }).toString().trim(), '..'), { chromium } = require(REPO + '/web/node_modules/@playwright/test');
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
(async () => {
  const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` }); const names = process.argv.slice(2); let bad = 0;
  for (const n of names) for (const d of ['desk', 'phone', 'iphone']) {
    const p = await b.newPage({ viewport: { desk: { width: 1440, height: 1000 }, phone: { width: 390, height: 844 }, iphone: { width: 402, height: 874 } }[d] });
    await p.goto('file://' + path.join(root, 'views', 'all-' + n + '-' + d + '.html') + '#light'); await p.waitForTimeout(900);
    const out = await p.evaluate(async () => {
      const inside = document.getElementById('device'), root = inside && inside.shadowRoot ? inside.shadowRoot : document;
      const eye = document.querySelector('[data-testid="mp.head.hide"]') || root.querySelector('[aria-label="Hide amounts"]'); if (!eye) return ['no button'];
      eye.click(); await new Promise((r) => setTimeout(r, 900));
      const rec = document.getElementById('rec') || root.querySelector('#rec'), seen = [], w = document.createTreeWalker(rec, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const e = w.currentNode.parentElement; if (e.closest('script,style,template') || (/^\d+(\.\d+)?%$/.test(w.currentNode.textContent) && /^Rate/.test((e.closest('.tl') || e).textContent))) continue; seen.push(w.currentNode.textContent); }
      rec.querySelectorAll('[aria-label],[title],[aria-valuetext]').forEach((e) => ['aria-label', 'title', 'aria-valuetext'].forEach((a) => e.getAttribute(a) && seen.push('[' + a + '] ' + e.getAttribute(a))));
      return seen.filter((t) => !/^\[aria-label\] Correct Rate: \d+(\.\d+)?%$/.test(t) && /[₹£]\s?\d|\d%|\d[\d,.]* (?:shares|units)|^\s*\d{1,3}(?:,\d{2,3})+(?:\.\d+)?\s*$|^\s*220\s*$|(?:\d[ ]?){7,}\d/.test(t));
    });
    if (out.length) { bad++; console.log(n, d, JSON.stringify(out).slice(0, 700)); } await p.close();
  }
  console.log(bad ? bad + ' leak' : 'nothing left'); await b.close();
})();
