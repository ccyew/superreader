const { createServer } = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
// Tests sign-in and saved progress on dist/ in a browser, with a stand-in for Supabase. Usage: npm run build && node tools/check-account.cjs
const root = path.join(__dirname, '../dist'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const srv = createServer((q, r) => { const n = q.url.split('?')[0], f = path.join(root, n === '/' ? 'index.html' : n); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || ''); r.end(fs.readFileSync(f)); });
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log(c ? 'ok  ' : 'BAD ', m); };
srv.listen(0, async () => {
  const u = `http://localhost:${srv.address().port}/`, b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined });
  let google = false, row = null, down = false, auth = null; const uid = '00000000-0000-0000-0000-00000000000a';
  const user = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'reader@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const j = o => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1e3) + 3600, tok = `${j({ alg: 'HS256', typ: 'JWT' })}.${j({ sub: uid, exp, role: 'authenticated' })}.c2ln`;
  const mk = async (w = 1280) => { const c = await b.newContext({ viewport: { width: w, height: 800 } }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'page error ' + e.message));
    await c.route(/^https:/, async r => { const q = r.request(), url = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (!url.host.includes('supabase.co')) return r.abort(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: h });
      if (url.pathname.endsWith('/settings')) return r.fulfill({ headers: h, json: { external: { google } } });
      if (url.pathname.endsWith('/authorize')) { auth = url.searchParams; return r.fulfill({ status: 302, headers: { location: url.searchParams.get('redirect_to') + '?code=abc' } }); }
      if (url.pathname.endsWith('/token')) return r.fulfill({ headers: h, json: { access_token: tok, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } });
      if (url.pathname.endsWith('/logout')) return r.fulfill({ status: 204, headers: h });
      if (url.pathname.endsWith('/progress')) { if (down) return r.fulfill({ status: 500, headers: h, json: { message: 'down' } }); if (q.method() === 'GET') return r.fulfill({ headers: h, json: row ? [{ data: row }] : [] }); row = q.postDataJSON().data; ok(q.postDataJSON().user_id === uid && q.headers().authorization === 'Bearer ' + tok, 'saves as the signed-in reader'); return r.fulfill({ status: 201, headers: h, body: '' }); }
      ok(false, 'unexpected ' + url.pathname); r.abort(); });
    return p; };
  const done = async (p, n) => { await p.goto(u + '#lesson-' + n); await p.waitForSelector('#finish'); await p.click('#finish'); };
  let p = await mk(); await p.goto(u); await p.waitForSelector('#map'); await p.waitForTimeout(600); ok(await p.locator('.account').count() === 0, 'no button while Google is off');
  google = true; await p.reload(); await p.waitForSelector('.account'); await p.screenshot({ path: require('os').tmpdir() + '/a1.png' }); ok(await p.locator('#tutor').count() === 0 || !(await p.locator('#tutor').innerText()), 'tutor hidden');
  await done(p, 3); await p.waitForTimeout(1200); ok(row === null, 'nothing sent before sign-in'); await p.reload(); await p.waitForSelector('.account'); await p.click('.account');
  await p.waitForFunction(() => document.querySelector('.account')?.textContent === 'Sign out'); ok(auth.get('provider') === 'google' && auth.get('code_challenge'), 'goes to Google with PKCE'); await p.waitForTimeout(1800);
  ok(new URL(p.url()).hash === '#lesson-3' && !p.url().includes('code='), 'back on the lesson: ' + p.url().replace(u, '')); ok(row?.weeks?.[3]?.done, 'earlier progress moved to the account'); ok(/your account/.test(await p.locator('#saved').innerText()), 'says saved to account');
  await p.screenshot({ path: require('os').tmpdir() + '/a2.png' });
  // another device saved lesson 5 meanwhile; this tab must not undo it
  row = { ...row, weeks: { ...row.weeks, 5: { done: true, t: Date.now() } } }; await done(p, 4); await p.waitForTimeout(1800); ok(row.weeks[5]?.done && row.weeks[4]?.done && row.weeks[3]?.done, 'an open tab keeps what another device saved');
  down = true; await p.click('.account'); await p.waitForTimeout(9000); ok(/Couldn/.test(await p.locator('.account').innerText()) && await p.evaluate(() => !!localStorage.getItem('superreader-v1')), 'sign-out waits when saving fails'); down = false;
  await p.click('.account'); await p.waitForFunction(() => /Google/.test(document.querySelector('.account')?.textContent || '')); ok(!await p.evaluate(() => /"done":true/.test(localStorage.getItem('superreader-v1') || '')), 'signed out, device is clean');
  const m = await mk(375); await m.goto(u); await m.waitForSelector('.account'); await m.screenshot({ path: require('os').tmpdir() + '/a3.png' }); ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  await b.close(); srv.close();
});
