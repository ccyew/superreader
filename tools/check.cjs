// Opens the built site in a browser and walks every page. Usage: node tools/check.cjs [screenshot-dir]
const { createServer } = require('http'), fs = require('fs'), path = require('path');
const { execSync } = require('child_process');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const root = path.join(__dirname, '../site'), shots = process.argv[2], T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])); fs.existsSync(f) ? (r.setHeader('content-type', T[path.extname(f)] || ''), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()); });
srv.listen(0, async () => {
  const url = `http://localhost:${srv.address().port}/`, fail = []; const exe = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
  const b = await chromium.launch({ executablePath: exe }); const site = JSON.parse(fs.readFileSync(path.join(root, 'data/site.json')));
  const need = (c, m) => { if (!c) fail.push(m); };
  const mk = async (w, h, scheme) => { const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme }); await c.route(/^https:/, r => r.abort()); const p = await c.newPage(); p.on('pageerror', e => fail.push('Script error: ' + e.message)); await p.goto(url); await p.waitForSelector('#map .wcard'); return p; };
  const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(60); };
  const p = await mk(1280, 900, 'light'), m = await mk(375, 800, 'dark');
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: shots + '/home.png', fullPage: true }); await m.screenshot({ path: shots + '/home-m.png' }); }
  need(await p.locator('#map .wcard').count() === 13 && await p.locator('#map .dots i').count() === 52, 'Home does not show 13 weeks and 52 lessons');
  need(!/\byear\b/i.test(await p.locator('.hero').innerText()), 'Home still speaks of a year');
  const pages = ['videos', 'labs', 'tutorials', 'deep', ...site.tutorials.map(t => 'tutorial-' + t.id), 'start', 'review', 'projects', 'reference', 'library', 'newsletter', 'changes', 'issue-' + site.issues[0].date];
  await Promise.all([p, m].map(async x => { for (const h of [...pages, ...site.plan.map(w => 'plan-' + w.w), ...site.weeks.map(w => 'lesson-' + w.n)]) {
    await go(x, h); if (h.startsWith('lesson')) { await x.waitForFunction(n => document.querySelector('#film .film') && document.querySelector('#view .hero p')?.textContent.includes('Lesson ' + n + ' of 52'), h.slice(7));
    if (h.startsWith('plan')) need(await x.locator('.stops li').count() === 4 && await x.locator('[name=build]:checked').count() === 1, h + ': lessons or build missing'); need(await x.locator('#quiz fieldset').count() >= 4, h + ': quiz missing'); }
    const o = await x.evaluate(() => document.documentElement.scrollWidth - innerWidth); need(o <= 0, `${h}: ${o}px too wide at ${x.viewportSize().width}px`);
    need(!/didn’t load|undefined|NaN|\[object/.test(await x.locator('#view .hero, #view .field').first().innerText()), h + ': broken heading');
  } }));
  await go(p, 'lesson-5'); await p.waitForSelector('#quiz .opt'); const fs4 = p.locator('#quiz fieldset');
  const wrong = JSON.parse(fs.readFileSync(path.join(root, 'data/weeks-1.json')))[4].quiz;
  for (let i = 0; i < wrong.length; i++) await fs4.nth(i).locator(`.opt[data-j="${i ? wrong[i].ok : (wrong[i].ok + 1) % 4}"]`).click();
  need((await p.locator('#score').innerText()).startsWith(`${wrong.length - 1} of`), 'Quiz score wrong');
  await p.click('#finish'); await p.locator('#step-0').check(); if (shots) await p.screenshot({ path: shots + '/week.png', fullPage: true });
  await p.reload(); await p.waitForSelector('#finish'); need((await p.locator('#finish').innerText()).startsWith('Done'), 'Progress lost on reload'); need(await p.locator('#step-0').isChecked(), 'Step lost on reload');
  await go(p, 'review'); await p.waitForSelector('#rq fieldset'); need(await p.locator('#rq fieldset').count() === 1, 'Review list wrong');
  await go(p, 'reference'); await p.fill('#find', 'embedding'); need((await p.locator('.terms dt').first().innerText()).toLowerCase().includes('embedding'), 'Search broken');
  await go(p, 'start'); for (let i = 0, miss = 0; miss < 2; i++) { const j = i < 3 ? site.place[i].ok : (site.place[i].ok + 1) % 4; if (i >= 3) miss++; await p.locator(`#q .opt[data-j="${j}"]`).click(); await p.click('#nx'); }
  need((await p.locator('#q h2').innerText()).includes('lesson ' + site.place[3].n + ':'), 'Placement wrong'); await p.click('#board'); await p.waitForSelector('#finish');
  // the week plan: choosing another build changes the hours, is kept, and shows on the lesson; old addresses still work; every picture and clip exists
  await go(p, 'plan-3'); await p.locator('[name=build][value="9"]').check(); await p.reload(); await p.waitForSelector('[name=build]'); need(await p.locator('[name=build][value="9"]').isChecked(), 'Chosen build lost on reload'); if (shots) await p.screenshot({ path: shots + '/plan.png', fullPage: true });
  await go(p, 'week-9'); await p.waitForSelector('.mine strong'); need((await p.locator('.mine').innerText()).includes('build for week 3'), 'Lesson does not know it is the chosen build');
  const art = fs.readdirSync(path.join(root, 'art')), used = [...fs.readFileSync(path.join(root, 'app.js'), 'utf8').matchAll(/['"\/](s\d\d)['.]/g)].map(x => x[1]); for (const a of new Set([...used, ...site.plan.map(x => 's' + String(x.w).padStart(2, '0')), 'hero'])) for (const f of [a + '.webp', a + '-m.webp']) need(art.includes(f), 'Missing picture ' + f);
  for (const x of site.plan.filter(x => x.clip)) need(art.includes('s' + String(x.w).padStart(2, '0') + '.mp4'), 'Missing clip for week ' + x.w);
  // films, videos, tutorials and labs
  await go(p, 'watch-10'); await p.waitForFunction(() => /Pause/.test(document.querySelector('[data-b=play]')?.textContent), null, { timeout: 5000 }).catch(() => need(false, 'Film does not start by itself on a watch link'));
  await p.click('[data-b=on]'); const cap = await p.locator('[data-stage]').innerText(); await p.waitForFunction(c => document.querySelector('[data-stage]').innerText !== c, cap, { timeout: 15000 }).catch(() => need(false, 'Film does not move on'));
  if (shots) { await p.waitForTimeout(1500); await p.locator('#film').screenshot({ path: shots + '/film.png' }); }
  await p.click('[data-b=play]'); need((await p.locator('[data-b=play]').innerText()) === 'Resume', 'Film does not pause'); const goes = await p.locator('[data-go]').count(); await p.locator('[data-go]').nth(goes - 1).click(); await p.click('[data-b=on]'); need((await p.locator('[data-b=play]').innerText()) === 'Play again', 'Film does not end');
  await go(p, 'videos'); need(await p.locator('[data-yt]').count() === site.videos.length, 'Videos missing'); need(await p.locator('a[href^="#watch-"]').count() === 52, 'Lesson films missing'); await p.fill('#find', 'karpathy'); need((await p.locator('[data-yt]').count()) === site.videos.filter(v => /karpathy/i.test(v.title + v.by + v.why)).length, 'Video search wrong'); await p.fill('#find', ''); await p.click('[data-pill=Advanced]'); need(await p.locator('a[href^="#watch-"]').count() === 16, 'Video filter wrong'); if (shots) await p.screenshot({ path: shots + '/videos.png' });
  // deep dives: listed, closed until asked for, opened by their own address, formulas and code in place, nothing too wide, tick kept
  await go(p, 'lesson-22'); await p.waitForSelector('#dig'); need(await p.locator('#dug').isHidden(), 'Deep dive is open before it is asked for'); await p.click('#dig'); await p.waitForSelector('#dug .prose'); need(await p.locator('#dug math').count() > 3, 'Deep dive has no formulas'); need(await p.evaluate(() => document.fonts.load('16px "STIX Two Math"').then(f => f.length === 1, () => false)), 'The maths font does not load');
  await Promise.all([p, m].map(async x => { for (const d of site.deep) {
    await go(x, 'deep-' + d.n); await x.waitForFunction(n => document.querySelector('#view .hero p')?.textContent.includes('Lesson ' + n + ' of 52') && document.querySelector('#dug:not([hidden]) .prose'), d.n);
    const r = await x.evaluate(() => { const g = document.querySelector('#dug'); return { math: g.querySelectorAll('math').length, code: g.querySelectorAll('pre:not(.out)').length, src: g.querySelectorAll('.list a').length, raw: /\$|\\[a-z]{3}/.test([...g.querySelectorAll('.prose p, .prose li')].map(e => { const c = e.cloneNode(true); c.querySelectorAll('math, code').forEach(q => q.remove()); return c.textContent; }).join(' ')), wide: document.documentElement.scrollWidth - innerWidth, tall: [...g.querySelectorAll('.math')].filter(e => e.scrollHeight > e.clientHeight + 2).length }; });
    need(r.math === d.formulas && r.code === d.code && r.src > 0, `deep-${d.n}: parts missing`); need(!r.raw, `deep-${d.n}: raw formula text`); need(r.wide <= 0, `deep-${d.n}: ${r.wide}px too wide at ${x.viewportSize().width}px`); need(!r.tall, `deep-${d.n}: a formula is cut off`);
  } }));
  // a deep dive or build address lands on its own part of the page, and the menu still shows the current tab on a phone
  for (const [h, id] of [['deep-22', '#deep'], ['build-22', '#project']]) for (const x of [p, m]) { await go(x, 'home'); await go(x, h); await x.waitForTimeout(500); const y = await x.evaluate(q => document.querySelector(q).getBoundingClientRect().top, id); need(y > -5 && y < 200, `${h} opens ${Math.round(y)}px away from its part`); }
  await go(m, 'changes'); await m.waitForTimeout(300); need(await m.evaluate(() => { const r = document.querySelector('.top nav [aria-current]').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }), 'The current menu tab is out of view on a phone');
  await go(p, 'deep-9'); await p.waitForSelector('.tickit input'); await p.locator('.tickit input').check(); await go(p, 'deep'); await p.reload(); await p.waitForSelector('#digs li'); need(await p.locator('#digs li').count() === 52 && await p.locator('#digs li.on').count() === 1, 'Deep dive list or its tick is wrong');
  await p.fill('#find', 'attention'); const hits = await p.locator('#digs li').count(); need(hits > 0 && hits < 10, 'Deep dive search wrong');
  const tut = 'tutorial-' + site.tutorials[0].id; await go(p, tut); await p.locator('[data-step="0"]').check(); await p.reload(); await p.waitForSelector('[data-step="0"]'); need(await p.locator('[data-step="0"]').isChecked(), 'Tutorial step lost on reload'); if (shots) await p.screenshot({ path: shots + '/tutorial.png' });
  await go(p, 'labs'); const labs = await p.locator('[data-lab]').count(); need(labs >= 8 && await p.locator('[data-lab]:empty').count() === 0, 'A lab is empty');
  for (let i = 0; i < labs; i++) {
    const box = p.locator('[data-lab]').nth(i), sl = box.locator('input[type=range]').first(), before = await box.innerHTML();
    if (await sl.count()) await sl.evaluate(e => { e.value = +e.max; e.dispatchEvent(new Event('input', { bubbles: true })); });
    const b = box.locator('button').first(); if (await b.count()) { await b.click(); await p.waitForTimeout(400); }
    const html = await box.innerHTML(); need(html !== before, `Lab ${i + 1} does not react`); need(!/NaN|undefined|Infinity/.test(html), `Lab ${i + 1} shows a broken number`);
  }
  // the filter lab: moving the picture moves the result, and drawing and a custom filter both change it
  await go(p, 'lesson-20'); await p.waitForSelector('#lab-image-filter [data-res] rect'); const fl = p.locator('#lab-image-filter'), firstX = () => fl.locator('[data-res] rect[opacity]').first().evaluate(e => +e.getAttribute('x')), was = await firstX();
  need((await fl.locator('[data-out=top]').innerText()) === '+3', 'Filter lab: wrong strongest value'); await fl.locator('[data-do=move]').click(); need(await firstX() === was + 20, 'Filter lab: result does not move with the picture');
  await fl.locator('[data-p=none]').click(); need(await fl.locator('[data-res] rect[opacity]').count() === 0, 'Filter lab: blank picture gives a response'); await fl.locator('[data-src]').click(); need(await fl.locator('[data-res] rect[opacity]').count() === 3, 'Filter lab: drawing does not work');
  await fl.locator('[data-in="4"]').fill('-5'); need((await fl.locator('[data-out=top]').innerText()) === '−5', 'Filter lab: own filter does not work'); await fl.locator('[data-f=o]').click(); await fl.locator('[data-p=t]').click(); if (shots) await fl.screenshot({ path: shots + '/filter.png' });
  await go(m, 'lesson-20'); await m.waitForSelector('#lab-image-filter [data-res] rect'); if (shots) await m.locator('#lab-image-filter').screenshot({ path: shots + '/filter-m.png' });
  if (shots) { await go(p, 'home'); await go(p, 'labs'); for (const l of ['learning-rate:play', 'k-means:play', 'agent-errors:go']) { const [a, d] = l.split(':'); await p.click(`#lab-${a} [data-do=${d}]`); } await p.waitForTimeout(6000); for (const x of [p, m]) { await go(x, 'labs'); await x.screenshot({ path: `${shots}/labs${x === m ? '-m' : ''}.png`, fullPage: true }); } await go(m, 'videos'); await m.screenshot({ path: shots + '/videos-m.png' }); await go(m, tut); await m.screenshot({ path: shots + '/tutorial-m.png', fullPage: true }); }
  if (shots) { await go(m, 'lesson-22'); await m.waitForSelector('#finish'); await m.screenshot({ path: shots + '/week-m.png' }); await go(p, 'changes'); await p.screenshot({ path: shots + '/changes.png' }); await go(p, 'home'); await p.waitForSelector('#map .wcard'); await p.screenshot({ path: shots + '/home2.png' }); }
  await b.close(); srv.close(); console.log(fail.length ? 'FAILED\n- ' + [...new Set(fail)].join('\n- ') : 'All checks passed'); process.exit(fail.length ? 1 : 0);
});
