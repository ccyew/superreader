const { createServer } = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
// Tests the newsletter sign-up on dist/ in a browser, with a stand-in for Supabase. Usage: npm run build && node tools/check-newsletter.cjs
const root = path.join(__dirname, '../dist'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const srv = createServer((q, r) => { const n = q.url.split('?')[0], f = path.join(root, n === '/' ? 'index.html' : n); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || ''); r.end(fs.readFileSync(f)); });
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log(c ? 'ok  ' : 'BAD ', m); };
srv.listen(0, async () => {
  const u = `http://localhost:${srv.address().port}/`, tmp = require('os').tmpdir(), b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined });
  let sent = [], answer = { status: 204, body: '' };
  const mk = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, ...o }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'page error ' + e.message));
    await c.route(/^https:/, async r => { const q = r.request(), url = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (!url.host.includes('supabase.co')) return r.abort(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: h });
      if (url.pathname.endsWith('/rpc/newsletter_subscribe')) { sent.push(q.postDataJSON()); return r.fulfill({ headers: { ...h, 'content-type': 'application/json' }, ...answer }); }
      return r.fulfill({ headers: h, json: { external: { google: true } } }); });
    return p; };
  const says = (p, re) => p.waitForFunction(s => new RegExp(s).test(document.querySelector('.signup-say')?.textContent || ''), re, { timeout: 15000 }).then(() => true, () => false);
  const p = await mk(); await p.goto(u + '#newsletter'); await p.waitForSelector('#signup'); ok(await p.locator('#signup').count() === 1, 'one form on the newsletter page'); await p.screenshot({ path: tmp + '/n1.png' });
  await p.fill('#signup-email', 'not an address'); await p.click('#signup button'); await p.waitForTimeout(300); ok(!sent.length, 'the browser stops a wrong address');
  await p.fill('#signup-email', 'reader@example.com'); await p.click('#signup button'); ok(await says(p, 'on the list'), 'thanks the reader'); ok(sent[0]?.address === 'reader@example.com', 'sends the address'); ok(await p.inputValue('#signup-email') === '', 'empties the box'); await p.screenshot({ path: tmp + '/n2.png' });
  answer = { status: 400, body: JSON.stringify({ code: '23514', message: 'check' }) }; await p.fill('#signup-email', 'a@b'); await p.click('#signup button'); ok(await says(p, 'look right'), 'explains a refused address');
  answer = { status: 400, body: JSON.stringify({ code: 'P0001', message: 'busy' }) }; await p.click('#signup button'); ok(await says(p, 'not signed up yet'), 'says so when it fails'); ok(await p.inputValue('#signup-email') === 'a@b', 'keeps the address after a failure');
  answer = { status: 204, body: '' }; const n = sent.length; await p.evaluate(() => { document.querySelector('[name=website]').value = 'x'; }); await p.click('#signup button'); ok(await says(p, 'on the list') && sent.length === n, 'a robot’s entry is not sent');
  await p.click('#view a[href^="#issue-"]'); await p.waitForSelector('.prose'); ok(await p.locator('#signup').count() === 1, 'one form under an issue');
  await p.goto(u + '#videos'); await p.waitForTimeout(500); ok(await p.locator('#signup').count() === 0, 'no form on other pages');
  const m = await mk({ viewport: { width: 375, height: 800 }, colorScheme: 'dark' }); await m.goto(u + '#newsletter'); await m.waitForSelector('#signup'); await m.locator('#signup').scrollIntoViewIfNeeded(); await m.screenshot({ path: tmp + '/n3.png' }); ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  await b.close(); srv.close();
});
