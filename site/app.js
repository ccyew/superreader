'use strict';
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const view = $('#view'), KEY = 'superreader-v1';
// Lessons are numbered 1 to 52 and four lessons make a week. In the data, `week` on videos, terms, news, labs and tutorials is the LESSON number.
const STAGES = [
  { name: 'Beginner', month: 'Month 1', from: 1, to: 16, w: [1, 4], f: 'lime', c: 'var(--lime)', text: 'Python, data, statistics and your first models. No background needed.', end: 'A complete machine learning project' },
  { name: 'Intermediate', month: 'Month 2', from: 17, to: 36, w: [5, 9], f: 'aqua', c: 'var(--aqua)', text: 'Neural networks, language models, search, evals and agents.', end: 'An AI product with ten real users' },
  { name: 'Advanced', month: 'Month 3', from: 37, to: 52, w: [10, 13], f: 'gold', c: 'var(--gold)', text: 'Build a GPT, tune and serve models, secure them and run them.', end: 'A capstone you can defend' }];
const stage = n => STAGES.find(s => n <= s.to), weekOf = n => Math.ceil(n / 4), lessonsOf = w => [1, 2, 3, 4].map(i => (w - 1) * 4 + i);
const date = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
let S, full = {}, st = load(), user = null, dbdoc = null, sample = null, draft = '';

/* ---------- progress: one record per lesson (kept under `weeks`), newest change wins ---------- */
function blank() { return { v: 1, start: { n: 1, t: 0 }, weeks: {}, miss: {}, more: {} }; }
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? { ...blank(), ...s } : blank(); } catch { return blank(); } }
function merge(a, b) {
  const pick = (x, y) => !x ? y : !y ? x : (y.t > x.t ? y : x), o = blank();
  o.start = pick(a.start, b.start);
  for (const k of ['weeks', 'miss', 'more']) for (const id of new Set([...Object.keys(a[k] || {}), ...Object.keys(b[k] || {})])) o[k][id] = pick(a[k]?.[id], b[k]?.[id]);
  return o;
}
let timer, busy = false, again = false, ready = false;
function save() {
  let ok = true; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { ok = false; }
  if (!dbdoc) note(ok ? 'Progress is saved in this browser.' : 'Progress can’t be saved in this browser.');
  clearTimeout(timer); timer = setTimeout(push, 800);
}
async function push() {
  if (!dbdoc || !ready) return; if (busy) { again = true; return; }
  busy = true;
  try { await dbdoc.set(JSON.parse(JSON.stringify(st))); note('Progress is saved to your account.'); }
  catch { note('Progress is saved in this browser. Your account copy couldn’t be updated.'); }
  busy = false; if (again) { again = false; push(); }
}
const note = t => { $('#saved').textContent = t; };
const wk = n => st.weeks[n] || {};
function setWk(n, patch) { st.weeks[n] = { ...wk(n), ...patch, t: Date.now() }; save(); }
const next = () => S.weeks.find(w => w.n >= st.start.n && !wk(w.n).done) || null;
const started = () => st.start.t > 0 || Object.keys(st.weeks).length > 0;
const ticked = id => !!st.more[id]?.on;                        /* films, videos and tutorial steps: 'film-3', 'yt-<id>', 'tut-<id>-<step>' */
const tick = (id, on) => { st.more[id] = { on, t: Date.now() }; save(); };
const buildOf = w => { const p = st.more['build-' + w]?.pick; return lessonsOf(w).includes(p) ? p : S.plan[w - 1].build; };   /* the one project the reader builds that week */
const pickBuild = n => { st.more['build-' + weekOf(n)] = { on: true, pick: n, t: Date.now() }; save(); };
const hoursOf = w => 4 + S.weeks[buildOf(w) - 1].build;
const doneIn = (a, b) => S.weeks.filter(w => w.n >= a && w.n <= b && wk(w.n).done).length;
const missed = () => Object.entries(st.miss).filter(([, m]) => m.on);

/* ---------- data ---------- */
async function get(f) { const r = await fetch('data/' + f); if (!r.ok) throw Error(f); return r.json(); }
async function deepOf(n) { const q = Math.ceil(n / 13), k = 'deep' + q; full[k] ||= get(`deep-${q}.json`).catch(e => { delete full[k]; throw e; }); return (await full[k])[(n - 1) % 13]; }
async function week(n) { const q = Math.ceil(n / 13); full[q] ||= get(`weeks-${q}.json`).catch(e => { delete full[q]; throw e; }); return (await full[q])[(n - 1) % 13]; }

/* ---------- pictures: made for this site, stored in art/ ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)'), saver = !!navigator.connection?.saveData, phone = matchMedia('(max-width: 700px)'); let still = false; try { still = localStorage.getItem('superreader-still') === '1'; } catch { /* default: moving */ }
const pic = (name, alt, { eager, clip = true, sizes = '100vw', cls = '' } = {}) => `<span class="pic ${cls}"><img src="art/${name}.webp" srcset="art/${name}-m.webp ${name === 'hero' ? 1200 : 800}w, art/${name}.webp ${name === 'hero' ? 2000 : /^i\d/.test(name) ? 1200 : 1600}w" sizes="${sizes}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">${clip && !saver ? `<video muted loop playsinline preload="none" aria-hidden="true" tabindex="-1" data-clip="art/${name}"></video>` : ''}</span>`;
const scene = (w, o = {}) => { const p = S.plan[w - 1]; return pic('s' + String(w).padStart(2, '0'), p.alt, { clip: p.clip, ...o }); };
const bot = (k, cls = '') => `<img class="bot ${cls}" src="art/bot-${k}.webp" width="280" height="280" alt="" loading="lazy">`;
const seen = new IntersectionObserver(es => es.forEach(e => { e.target.dataset.on = e.isIntersecting ? 1 : ''; clip(e.target); }), { threshold: .35 });
function clip(v) {
  if (v.dataset.on && !still && !calm.matches) { if (!v.src) { v.addEventListener('playing', () => v.classList.add('live'), { once: true }); v.src = v.dataset.clip + (phone.matches ? '-m.mp4' : '.mp4'); } v.play().catch(() => {}); }
  else { v.pause(); if (calm.matches) v.classList.remove('live'); }
}
function clips() { $$('video[data-clip]', view).forEach(v => seen.observe(v)); const b = $('#still'); b.hidden = calm.matches || !$('video[data-clip]', view); b.textContent = still ? 'Play moving pictures' : 'Pause moving pictures'; $$('[data-still]', view).forEach(x => { x.hidden = b.hidden; x.textContent = still ? 'Play' : 'Pause'; }); }
/* a short clip that shows one idea of the lesson, placed after the heading it belongs to */
function showIdea(article, c) {
  if (!c) return;
  const h = c.after && $$('h3', article).find(x => x.textContent === c.after), f = document.createElement('figure'); f.className = 'idea';
  f.innerHTML = `${pic(c.pic, c.alt, { sizes: '(min-width:860px) 760px, 100vw' })}<figcaption>${esc(c.text)} <button type="button" class="linkish" data-still hidden></button></figcaption>`;
  ((h ? h.nextElementSibling : article.firstElementChild) || article.lastElementChild).after(f); $('[data-still]', f).onclick = () => $('#still').click();
}
const head = (img, alt, f, title, text, more = '', o = {}) => `<section class="hero head f-${f}"><div class="head-t">${more}<h1>${title}</h1>${text ? `<p>${text}</p>` : ''}${o.after || ''}</div>${o.scene ? scene(o.scene, { eager: true, sizes: '(min-width:860px) 56vw, 100vw' }) : pic(img, alt, { eager: true, sizes: '(min-width:860px) 56vw, 100vw' })}</section>`;
const dots = w => `<span class="dots" role="img" aria-label="${doneIn(w * 4 - 3, w * 4)} of 4 lessons done">${lessonsOf(w).map(n => `<i class="${wk(n).done ? 'on' : n === next()?.n ? 'here' : ''}"></i>`).join('')}</span>`;
const weekCard = w => { const p = S.plan[w - 1], d = doneIn(w * 4 - 3, w * 4), now = next() && weekOf(next().n) === w; return `<a class="wcard" href="#plan-${w}">${scene(w, { sizes: '(min-width:860px) 50vw, 100vw' })}<span class="wcap"><span class="wno">Week ${w}${now ? '<b>You are here</b>' : d === 4 ? '<b>Done</b>' : ''}</span><strong>${esc(p.title)}</strong><span class="wtx">${esc(p.text)}</span>${dots(w)}</span></a>`; };
function track() {
  const nx = next(), done = doneIn(1, 52), at = (nx ? weekOf(nx.n) + ((nx.n - 1) % 4) / 4 : 14) - 1;
  return `<section class="line" aria-label="Your progress"><div class="line-in"><div class="rail" style="--at:${(at / 13).toFixed(4)}"><img class="marker" src="art/head.webp" width="150" height="240" alt="">${S.plan.map(p => `<a href="#plan-${p.w}" class="st f-${stage(p.w * 4).f} ${doneIn(p.w * 4 - 3, p.w * 4) === 4 ? 'on' : ''}" style="--i:${((p.w - 1) / 13).toFixed(4)}" aria-label="Week ${p.w}: ${esc(p.title)}">${p.w}</a>`).join('')}</div>
    <p id="sign">${nx ? `${started() ? `<strong>${done} of 52 lessons done.</strong> Next` : '<strong>13 weeks, 52 short lessons.</strong> First'}: <a href="#lesson-${nx.n}">lesson ${nx.n}, ${esc(nx.title)}</a>` : '<strong>You finished all 52 lessons.</strong> Congratulations.'}</p></div></section>`;
}

/* ---------- questions ---------- */
function order(k, i) { return [...Array(k).keys()].map(j => [((j + 1) * 7919 + i * 104729) % 97, j]).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
function question(q, i, onAnswer) {
  const f = document.createElement('fieldset');
  f.innerHTML = `<legend>${q.q}</legend>${order(q.a.length, i).map(j => `<button type="button" class="opt" data-j="${j}"><span>${q.a[j]}</span></button>`).join('')}<p class="why" role="status"></p>`;
  f.addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b || b.disabled) return; const ok = +b.dataset.j === q.ok;
    $$('.opt', f).forEach(o => { o.disabled = true; if (+o.dataset.j === q.ok) { o.classList.add('right'); o.insertAdjacentHTML('beforeend', '<b>Right answer</b>'); } });
    if (!ok) { b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', '<b>Your answer</b>'); }
    $('.why', f).innerHTML = `${ok ? '' : bot('think', 'small')}<strong>${ok ? 'Correct.' : 'Not quite.'}</strong> ${q.why}`;
    onAnswer(ok);
  });
  return f;
}

/* ---------- pages ---------- */
const newsItem = x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a><p>${esc(x.text)}</p><p class="meta">${date(x.date)} · <a href="#lesson-${x.week}">Learn the idea in lesson ${x.week}</a></p></li>`;
const levelOf = n => stage(n).name;
const pills = (name, all, on) => `<div class="flex flex-wrap gap-2" role="group" aria-label="${name}">${all.map(x => `<button type="button" class="pill" data-pill="${x}" aria-pressed="${x === on}">${x}</button>`).join('')}</div>`;
const onPills = (root, fn) => root.addEventListener('click', e => { const b = e.target.closest('[data-pill]'); if (!b) return; $$('[data-pill]', b.parentElement).forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b.dataset.pill); });
const PLAY = '<svg viewBox="0 0 44 44" class="size-11 flex-none transition-transform duration-200 group-hover:scale-112" aria-hidden="true"><circle cx="22" cy="22" r="22" fill="var(--pc)"/><path d="M17.5 13.5v17l14-8.5z" fill="var(--pi)"/></svg>';
const videoCard = v => `<a class="tile group gap-2" href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener" data-yt="${esc(v.id)}"><span class="flex items-center gap-3" style="--pc:var(--coral);--pi:#00241f">${PLAY}<span class="text-[14.5px] text-soft">YouTube · ${esc(v.by)}${ticked('yt-' + v.id) ? ' · opened' : ''}</span></span><strong class="text-[17.5px] leading-snug">${esc(v.title)}</strong><span class="text-[15.5px] text-soft">${esc(v.why)}</span></a>`;
const filmCard = w => `<a class="tile group gap-2 border-transparent! bg-deep! text-white!" href="#watch-${w.n}"><span class="flex items-center gap-3" style="--pc:${stage(w.n).c};--pi:#00352d">${PLAY}<span class="text-[14.5px] text-[#cfe3dc]">Lesson film · about ${w.film} min${ticked('film-' + w.n) ? ' · watched' : ''}</span></span><strong class="text-[17.5px] leading-snug">${esc(w.title)}</strong><span class="text-[15.5px] text-[#cfe3dc]">The lesson, told in moving captions.</span></a>`;
const tutDone = t => [...Array(t.steps).keys()].filter(i => ticked(`tut-${t.id}-${i}`)).length;
const tutCard = t => { const d = tutDone(t); return `<a class="tile gap-2" href="#tutorial-${esc(t.id)}"><span class="text-[14.5px] text-soft">${esc(t.level)} · about ${t.minutes} min · goes with lesson ${t.week}</span><strong class="font-display text-[22px] leading-tight">${esc(t.title)}</strong><span class="text-[15.5px]">${t.intro}</span><span class="mt-auto flex gap-1 pt-3" aria-hidden="true">${[...Array(t.steps).keys()].map(i => `<i class="h-2 flex-1 rounded ${ticked(`tut-${t.id}-${i}`) ? 'bg-link' : 'bg-line'}"></i>`).join('')}</span><span class="text-[14.5px] text-soft">${d ? `${d} of ${t.steps} steps done` : `${t.steps} steps`}</span></a>`; };
const copyButtons = root => $$('pre:not(.out)', root).forEach(p => { const b = document.createElement('button'); b.className = 'copy'; b.type = 'button'; b.textContent = 'Copy code'; b.onclick = () => navigator.clipboard.writeText(p.innerText).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Couldn’t copy. Select the code instead.'; }); p.after(b); });
const kit = { get, esc, head, pills, onPills, question, ticked, tick, copyButtons, date };   /* what site/hardware.js uses */
const pages = {
  hardware: () => Hardware.chapter(view, kit),
  hwproject: id => Hardware.project(view, kit, id),
  home() {
    const nx = next(), left = nx ? S.weeks.filter(w => w.n >= nx.n && !wk(w.n).done).length : 0;
    const arrive = new Date(); arrive.setDate(arrive.getDate() + Math.ceil(left / 4) * 7);
    const is = S.issues[0], hrs = Math.round(S.plan.reduce((s, p) => s + hoursOf(p.w), 0) / 13);
    view.innerHTML = `<section class="hero open"><div class="open-t"><h1>Three months to become an AI expert</h1>
      <p>Four short lessons and one build a week, about ${hrs} hours in all. ${started() && nx ? `Keep that pace and you arrive on ${arrive.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Begin today, at any week.'}</p>
      <div class="row">${nx ? `<a class="btn" href="#lesson-${nx.n}">${started() ? `Continue with lesson ${nx.n}` : 'Start lesson 1'}</a>` : ''}<a class="btn quiet" href="#start">Find my level</a></div></div>${pic('hero', 'A white and green robot sits at a long oak table in a library and reads a book.', { eager: true })}</section>
      ${track()}
      <div id="map">${STAGES.map(s => `<section class="month f-${s.f}"><div class="month-h"><h2>${s.month}<span>${s.name}</span></h2><p>${s.text} <strong>You finish with ${s.end[0].toLowerCase() + s.end.slice(1)}.</strong></p></div><div class="weeks n${s.w[1] - s.w[0] + 1}">${S.plan.filter(p => p.w >= s.w[0] && p.w <= s.w[1]).map(p => weekCard(p.w)).join('')}</div></section>`).join('')}</div>
      ${S.hardware ? `<section class="mail f-aqua"><div class="mail-t"><p class="m-0">Special chapter · ${S.hardware.built} projects, one more every day</p><h2>${esc(S.hardware.title)}</h2><p>${esc(S.hardware.intro)}</p><a class="btn" href="#hardware">Open the chapter</a></div>${pic('s24', 'The robot stands in a gallery beside a model of the planets, a small machine, a bridge and a mechanical bird.', { sizes: '(min-width:860px) 50vw, 100vw' })}</section>` : ''}
      <section class="band"><h2 class="big">Learn it four ways</h2><div class="ways">${[
        ['#videos', 's21', 'Watch', `${S.weeks.length} lesson films and ${S.videos.length} picked YouTube videos.`, 'coral'],
        ['#labs', 's22', 'Try', `${Labs.list.length} hands-on labs. Drag, press and see an idea happen.`, 'aqua'],
        ['#tutorials', 's23', 'Build', `${S.tutorials.length} step-by-step tutorials with code that has been run.`, 'gold'],
        ['#deep', 's10', 'Go deep', `${S.deep.length} technical deep dives with formulas, code and the original papers.`, 'lime']
      ].map(([h, i, t, p, f]) => `<a class="way f-${f}" href="${h}">${pic(i, '', { clip: false, sizes: '(min-width:860px) 50vw, 100vw' })}<span><strong>${t}</strong>${p}</span></a>`).join('')}</div>
      <div class="mt-10">${Labs.card(Labs.list[0], true)}</div></section>
      <section class="mail f-lime"><div class="mail-t"><p class="m-0">Newsletter, issue ${is.no} · ${date(is.date)}</p><h2>${esc(is.title)}</h2><p>${esc(is.summary)}</p><a class="btn" href="#issue-${is.date}">Read this issue</a></div>${pic('s26', 'The robot seals an envelope with green wax at an oak writing desk.', { sizes: '(min-width:860px) 50vw, 100vw' })}</section>
      <section class="band"><div class="two"><div><h2>What changed in AI</h2><ul class="list">${S.news.slice(0, 4).map(newsItem).join('')}</ul></div>
      <div><h2>New on this site</h2><ul class="list">${S.changes.slice(0, 4).map(change).join('')}</ul></div></div></section>`;
    Labs.mountAll(view);
  },
  plan(w) {
    const p = S.plan[w - 1], s = stage(w * 4);
    view.innerHTML = `${head('', '', s.f, esc(p.title), esc(p.text), `<p class="crumb">${s.month} · Week ${w} of 13</p>`, { scene: w, after: `<p class="mb-0" id="hrs"></p>` })}
      <section class="band"><div class="planpage"><div><h2>Four lessons</h2><ol class="stops" style="--c:var(--f-${s.f})">${lessonsOf(w).map(n => { const l = S.weeks[n - 1], ex = [Labs.forWeek(n).length && 'lab', S.tutorials.some(t => t.week === n) && 'tutorial'].filter(Boolean); return `<li class="${wk(n).done ? 'on' : n === next()?.n ? 'here' : ''}"><span class="num">${n}</span><a href="#lesson-${n}">${esc(l.title)}</a><p>${esc(l.goal)}</p><p class="meta">About 1 hour · film, reading and quiz${ticked('deep-' + n) ? ' · deep dive done' : ` · <a class="plain" href="#deep-${n}">optional deep dive, ${S.deep[n - 1].minutes} min</a>`}${ex.length ? ' · ' + ex.join(' · ') : ''}${wk(n).done ? ' · done' : ''}</p></li>`; }).join('')}</ol></div>
      <div class="builds f-${s.f}">${bot('think', 'perch')}<h2>One build</h2><p>Pick the project you’ll make this week. The others are there if you want more.</p><div role="radiogroup" aria-label="This week’s build">${lessonsOf(w).map(n => { const l = S.weeks[n - 1]; return `<label class="pick"><input type="radio" name="build" value="${n}" ${buildOf(w) === n ? 'checked' : ''}><span><strong>${esc(l.project.title)}</strong>${esc(l.project.intro)}<small>${n === p.build ? 'Suggested · ' : ''}about ${l.build} hours · from lesson ${n}</small></span></label>`; }).join('')}</div><a class="btn" id="openbuild"></a></div></div>
      <div class="pair">${w > 1 ? `<a class="way f-${stage(w * 4 - 4).f}" href="#plan-${w - 1}">${scene(w - 1, { sizes: '50vw', clip: false })}<span><strong>Back to week ${w - 1}</strong>${esc(S.plan[w - 2].title)}</span></a>` : ''}${w < 13 ? `<a class="way f-${stage(w * 4 + 4).f}" href="#plan-${w + 1}">${scene(w + 1, { sizes: '50vw', clip: false })}<span><strong>On to week ${w + 1}</strong>${esc(S.plan[w].title)}</span></a>` : ''}</div></section>`;
    const paint = () => { $('#hrs').innerHTML = `<strong>About ${hoursOf(w)} hours:</strong> four lessons and one build.`; const b = $('#openbuild'); b.href = `#build-${buildOf(w)}`; b.textContent = 'Open the project'; }; paint();
    $$('[name=build]').forEach(r => r.onchange = () => { pickBuild(+r.value); paint(); });
  },
  async lesson(n, how) {
    const w = await week(n), s = stage(n), k = weekOf(n), mine = () => buildOf(k) === n; if (!new RegExp(`^#(lesson|week|watch|build|deep)-${n}$`).test(location.hash)) return;
    const steps = wk(n).steps || [], hrs = w.hours - 1;
    view.innerHTML = `${head('', '', s.f, esc(w.title), esc(w.goal), `<p class="crumb"><a href="#plan-${k}">Week ${k}</a> · Lesson ${n} of 52 · about 1 hour</p>`, { scene: k, after: `<nav class="four" aria-label="Lessons in week ${k}">${lessonsOf(k).map(i => `<a href="#lesson-${i}" ${i === n ? 'aria-current="page"' : ''} class="${wk(i).done ? 'on' : ''}" aria-label="Lesson ${i}: ${esc(S.weeks[i - 1].title)}${wk(i).done ? ', done' : ''}">${i}</a>`).join('')}</nav>` })}
      <section class="band"><div class="lesson"><div><div id="film" class="mb-10"></div><article class="prose">${w.html}</article>
      ${Labs.forWeek(n).length ? `<section class="end"><h2>Try it</h2>${Labs.forWeek(n).map(l => Labs.card(l)).join('')}</section>` : ''}
      <section class="end deep f-${s.f}" id="deep"><p class="meta">Optional deep dive · about ${S.deep[n - 1].minutes} minutes</p><h2>${esc(S.deep[n - 1].title)}</h2><p>${deepSay(S.deep[n - 1])}</p><button class="btn" type="button" id="dig" aria-expanded="false" aria-controls="dug">Open the deep dive</button><div id="dug" hidden></div></section>
      <section class="end"><h2>Watch and follow along</h2><div class="grid gap-4 sm:grid-cols-2">${S.videos.filter(v => v.week === n).map(videoCard).join('')}${S.tutorials.filter(t => t.week === n).map(tutCard).join('')}</div></section>
      <section class="end"><h2>Check yourself</h2><div id="quiz"></div><div id="score" role="status"></div><button class="btn" id="finish" type="button"></button><div id="cheer" role="status"></div></section>
      <section class="end" id="project"><h2>Project: ${esc(w.project.title)}</h2><p class="mine"></p><p>${w.project.intro}</p><div class="steps">${w.project.steps.map((t, i) => `<label><input type="checkbox" id="step-${i}" ${steps.includes(i) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div><p class="done"><strong>You’re done when:</strong> ${w.project.done}</p><div id="built" role="status"></div></section>
      <div class="nextprev">${n > 1 ? `<a href="#lesson-${n - 1}">Lesson ${n - 1}: ${esc(S.weeks[n - 2].title)}</a>` : '<span></span>'}${n < 52 ? `<a href="#lesson-${n + 1}">Lesson ${n + 1}: ${esc(S.weeks[n].title)}</a>` : ''}</div></div>
      <aside><div id="tutor"></div><div><h2 style="font-size:20px">Go deeper</h2><ul class="list">${w.res.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul></div>
      <div><h2 style="font-size:20px">Terms from this lesson</h2><ul class="list">${S.reference.filter(r => r.week === n).map(r => `<li><strong>${esc(r.term)}</strong><p>${r.def}</p></li>`).join('') || '<li><a href="#reference">Search the reference</a></li>'}</ul></div></aside></div></section>`;
    copyButtons($('.prose')); showIdea($('.prose', view), w.clip); Labs.mountAll(view);
    const film = $('#film'); film.addEventListener('watched', () => tick('film-' + n, true)); Player.mount(film, w, s.c, how === 'watch', `art/s${String(k).padStart(2, '0')}.webp`);
    const dig = async open => {
      const box = $('#dug'), b = $('#dig');
      if (open && !box.innerHTML) {
        b.disabled = true; const d = await deepOf(n).catch(() => null); if (!box.isConnected) return; b.disabled = false;
        if (!d) { b.textContent = 'It didn’t load. Try again'; return; }
        box.innerHTML = `<article class="prose">${d.html}</article><h3>Original sources</h3><ul class="list">${d.src.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul><label class="tickit"><input type="checkbox" ${ticked('deep-' + n) ? 'checked' : ''}>I’ve worked through this</label>`;
        copyButtons(box); $('.tickit input', box).onchange = e => tick('deep-' + n, e.target.checked);
      }
      box.hidden = !open; b.setAttribute('aria-expanded', open); b.textContent = open ? 'Close the deep dive' : 'Open the deep dive';
    };
    $('#dig').onclick = () => dig($('#dug').hidden);
    let right = 0, asked = 0;
    w.quiz.forEach((q, i) => $('#quiz').append(question(q, n * 10 + i, ok => {
      asked++; right += ok; st.miss[`${n}-${i}`] = { on: !ok, t: Date.now() }; save();
      if (asked === w.quiz.length) { const all = right === asked; setWk(n, { score: Math.max(right, wk(n).score || 0) }); $('#score').innerHTML = `<div class="say-bot ${all ? 'party' : ''}">${bot(all ? 'cheer' : 'oops')}<p><strong>${right} of ${asked} right.</strong> ${all ? 'You’ve got this one.' : 'The ones you missed are waiting in <a href="#review">Review</a>.'}</p></div>`; }
    })));
    const own = () => { $('.mine').innerHTML = mine() ? `<strong>This is your build for week ${k}.</strong> About ${hrs} hours.` : `Optional, about ${hrs} hours. Your build this week is <a href="#build-${buildOf(k)}">${esc(S.weeks[buildOf(k) - 1].project.title)}</a>. <button type="button" class="linkish" id="swap">Build this one instead</button>`; const b = $('#swap'); if (b) b.onclick = () => { pickBuild(n); own(); }; }; own();
    const built = () => { $('#built').innerHTML = $$('.steps input').every(c => c.checked) ? `<div class="say-bot party">${bot('cheer')}<p><strong>Built.</strong> Put it somewhere people can see it.</p></div>` : ''; };
    $$('.steps input').forEach(c => c.onchange = () => { setWk(n, { steps: $$('.steps input').flatMap((x, i) => x.checked ? [i] : []) }); built(); }); built();
    const b = $('#finish'), paint = () => { const d = !!wk(n).done; b.textContent = d ? 'Done. Mark as not done' : `Mark lesson ${n} as done`; b.classList.toggle('quiet', d); $('#cheer').innerHTML = d ? `<p class="mt-4">${n % 4 ? `Next: <a href="#lesson-${n + 1}">lesson ${n + 1}, ${esc(S.weeks[n].title)}</a>` : `That’s the last lesson of week ${k}. Now build: <a href="#build-${buildOf(k)}">${esc(S.weeks[buildOf(k) - 1].project.title)}</a>`}</p>` : ''; };
    b.onclick = () => { setWk(n, { done: !wk(n).done }); paint(); $(`.four a:nth-child(${(n - 1) % 4 + 1})`).classList.toggle('on', !!wk(n).done); }; paint(); tutor(w);
    if (how === 'build') $('#project').scrollIntoView();
    if (how === 'deep') { await dig(true); $('#deep')?.scrollIntoView(); }
  },
  start() {
    view.innerHTML = `${head('s28', 'The robot stands before three open doorways, to a reading room, a laboratory and a library, and considers which to take.', 'gold', `Find your level`, `Up to ${S.place.length} questions, easy to hard. It ends after two misses and suggests where to begin. Guessing only sends you too far ahead.`)}<section class="band"><div style="max-width:760px"><div id="q" aria-live="polite"></div><p class="row" id="go"></p></div></section>`;
    let i = 0, miss = [];
    const finish = () => {
      const n = miss[0] || 48; $('#q').innerHTML = `<h2>Begin at lesson ${n}: ${esc(S.weeks[n - 1].title)}</h2><p>${esc(S.weeks[n - 1].goal)}</p><p>${n === 1 ? 'You’ll build everything from the ground up.' : 'Earlier lessons stay open whenever you want to fill a gap.'} That is in week ${weekOf(n)}, so about ${13 - weekOf(n) + 1} ${weekOf(n) === 13 ? 'week' : 'weeks'} to go.</p>`;
      $('#go').innerHTML = `<button class="btn" id="board" type="button">Start at lesson ${n}</button><a class="btn quiet" href="#home">Choose a week myself</a>`;
      $('#board').onclick = () => { st.start = { n, t: Date.now() }; save(); location.hash = 'lesson-' + n; };
    };
    const ask = () => {
      const p = S.place[i]; $('#go').innerHTML = ''; $('#q').innerHTML = `<p class="meta">Question ${i + 1}</p>`;
      $('#q').append(question(p, i, ok => {
        if (!ok) miss.push(p.n); i++; const end = miss.length > 1 || i >= S.place.length;
        $('#go').innerHTML = `<button class="btn" id="nx" type="button">${end ? 'See my level' : 'Next question'}</button>`; $('#nx').onclick = end ? finish : ask; $('#nx').focus();
      }));
    }; ask();
  },
  async review() {
    const list = missed().sort((a, b) => a[1].t - b[1].t);
    view.innerHTML = `${head('s27', 'The robot repairs the spine of an old green book with a fine brush.', 'aqua', `Review`, `${list.length ? `${list.length} ${list.length === 1 ? 'question' : 'questions'} you missed, oldest first. Answer one correctly and it leaves the list.` : 'Questions you miss in a quiz wait here until you get them right.'}`)}<section class="band"><div id="rq" style="max-width:760px"></div></section>`;
    if (!list.length) { $('#rq').innerHTML = `${bot('read')}<h2>Nothing to review</h2><p>Take a quiz first, then come back tomorrow. Remembering after a gap is what makes it stick.</p><a class="btn" href="#lesson-${next()?.n || 1}">Go to my next lesson</a>`; return; }
    for (const [id] of list.slice(0, 10)) {
      const [n, i] = id.split('-').map(Number), q = (await week(n)).quiz[i]; if (location.hash !== '#review') return; if (!q) continue;
      const f = question(q, n + i, ok => { st.miss[id] = { on: !ok, t: Date.now() }; save(); });
      const m = document.createElement('p'); m.className = 'meta'; m.innerHTML = `From <a href="#lesson-${n}">lesson ${n}, ${esc(S.weeks[n - 1].title)}</a>`; $('#rq').append(m, f);
    }
  },
  videos() {
    view.innerHTML = `${head('s21', 'The robot stands beside a film projector in a panelled lecture theatre, facing a blank lit screen.', 'coral', `Videos`, `For every lesson, a short film and at least one YouTube video picked to go with it. YouTube videos open in a new tab.`)}<section class="band"><div class="mb-8 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end"><label class="font-medium">Search<input type="search" id="find" placeholder="Try “attention” or “Karpathy”"></label>${pills('Level', ['All', ...STAGES.map(s => s.name)], 'All')}</div><p class="meta" id="count" role="status"></p><div id="weeks" class="pl-5"></div></section>`;
    let lv = 'All'; const run = () => {
      const q = $('#find').value.trim().toLowerCase(), has = t => t.toLowerCase().includes(q); let films = 0, yt = 0;
      $('#weeks').innerHTML = S.weeks.filter(w => lv === 'All' || levelOf(w.n) === lv).map(w => {
        const all = S.videos.filter(v => v.week === w.n), wk1 = has(`lesson ${w.n} ${w.title} ${w.goal}`), vs = wk1 ? all : all.filter(v => has(`${v.title} ${v.by} ${v.why}`)); if (!wk1 && !vs.length) return '';
        films += wk1; yt += vs.length;
        return `<div class="relative grid gap-4 border-l-4 py-5 pl-8 sm:pl-10" style="--c:${stage(w.n).c};border-color:var(--c)"><a class="flex items-center gap-4 text-ink no-underline hover:underline" href="#lesson-${w.n}"><span class="stop-dot -ml-[56px] sm:-ml-[64px]">${w.n}</span><span class="font-display text-xl font-bold">${esc(w.title)}</span></a><div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${wk1 ? filmCard(w) : ''}${vs.map(videoCard).join('')}</div></div>`;
      }).join('');
      $('#count').textContent = films + yt ? `${films} lesson ${films === 1 ? 'film' : 'films'} and ${yt} YouTube ${yt === 1 ? 'video' : 'videos'}` : 'No match. Try a shorter word.';
    }; $('#find').oninput = run; onPills(view.lastElementChild, x => { lv = x; run(); }); run();
  },
  labs() {
    view.innerHTML = `${head('s22', 'The robot adjusts a brass pendulum in a laboratory, beside glass flasks, a prism and a magnet.', 'aqua', `Labs`, `Small experiments that run in this page. Guess what will happen first, then try it.`)}<section class="band"><div class="grid gap-8">${Labs.list.map(l => Labs.card(l, true)).join('')}</div></section>`; Labs.mountAll(view);
  },
  tutorials() {
    view.innerHTML = `${head('s23', 'The robot adds a step to a small wooden model of a spiral staircase.', 'gold', `Tutorials`, `Build one small thing from start to finish. Every step shows the code and what it printed when we ran it.`)}<section class="band"><div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">${S.tutorials.map(tutCard).join('')}</div></section>`;
  },
  async tutorial(id) {
    full.tut ||= get('tutorials.json').catch(e => { delete full.tut; throw e; });
    const t = (await full.tut).find(x => x.id === id); if (!t) return pages.tutorials(); if (location.hash !== '#tutorial-' + id) return; const s = stage(t.week);
    view.innerHTML = `<section class="band field f-${s.f}"><p>${esc(t.level)} tutorial · about ${t.minutes} minutes · goes with <a href="#lesson-${t.week}">lesson ${t.week}</a></p><h1>${esc(t.title)}</h1><p>${t.intro}</p><p class="mb-0"><strong>You need:</strong> ${t.needs}</p></section>
      <section class="band"><div><div class="max-w-[860px] pl-5">${t.steps.map((x, i) => `<section class="step relative border-l-4 pb-10 pl-8 sm:pl-12" style="--c:${s.c};border-color:var(--c)"><h2 class="mb-3! flex items-center gap-4 text-[26px]!"><span class="stop-dot -ml-[56px] sm:-ml-[72px]">${i + 1}</span>${esc(x.title)}</h2><div class="prose">${x.html}</div><label class="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-3 font-medium"><input type="checkbox" class="size-[22px] accent-link" data-step="${i}" ${ticked(`tut-${id}-${i}`) ? 'checked' : ''}>My code does this too</label></section>`).join('')}
      <div class="done"><strong id="tutsay" role="status"></strong> ${t.next}</div><p><a href="#lesson-${t.week}">Go to lesson ${t.week}: ${esc(S.weeks[t.week - 1].title)}</a></p><p><a href="#tutorials">All tutorials</a></p></div></div></section>`;
    copyButtons(view); const say = () => { const d = $$('[data-step]').filter(c => c.checked).length; $('#tutsay').textContent = d === t.steps.length ? 'You built it. Take it further:' : `${d} of ${t.steps.length} steps done. When you finish:`; };
    $$('[data-step]').forEach(c => c.onchange = () => { tick(`tut-${id}-${c.dataset.step}`, c.checked); say(); }); say();
  },
  deep() {
    view.innerHTML = `${head('', '', 'lime', `Deep dives`, `The technical side of every lesson: the maths, what happens inside, code with its real output, common traps and the original papers. They are optional, and come on top of the 11 hours a week.`, '', { scene: 10 })}<section class="band"><div class="mb-8 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end"><label class="font-medium">Search<input type="search" id="find" placeholder="Try “gradient” or “cache”"></label>${pills('Level', ['All', ...STAGES.map(s => s.name)], 'All')}</div><p class="meta" id="count" role="status"></p><ol class="digs" id="digs"></ol></section>`;
    let lv = 'All'; const run = () => {
      const q = $('#find').value.trim().toLowerCase(), hit = S.deep.filter(d => (lv === 'All' || levelOf(d.n) === lv) && `lesson ${d.n} ${d.title} ${S.weeks[d.n - 1].title} ${S.weeks[d.n - 1].goal}`.toLowerCase().includes(q));
      const done = S.deep.filter(d => ticked('deep-' + d.n)).length;
      $('#count').textContent = hit.length ? `${hit.length} deep ${hit.length === 1 ? 'dive' : 'dives'}${done ? `, ${done} of ${S.deep.length} done` : ''}` : 'No match. Try a shorter word.';
      $('#digs').innerHTML = hit.map(d => `<li style="--c:${stage(d.n).c}" class="${ticked('deep-' + d.n) ? 'on' : ''}"><span class="num">${d.n}</span><div><a href="#deep-${d.n}">${esc(d.title)}</a><p>${esc(S.weeks[d.n - 1].title)}</p><p class="meta">About ${d.minutes} min · ${deepSay(d)}${ticked('deep-' + d.n) ? ' · done' : ''}</p></div></li>`).join('');
    }; $('#find').oninput = run; onPills(view.lastElementChild, x => { lv = x; run(); }); run();
  },
  projects() {
    view.innerHTML = `${head('s24', 'The robot stands in a gallery beside a model of the planets, a small machine, a bridge and a mechanical bird.', 'lime', `Projects`, `Build one a week and you finish with 13. All 52 are here. The checkpoints in weeks 4, 9 and 13 go into your portfolio.`)}<section class="band">${STAGES.map(s => `<div class="stage" style="--c:${s.c};margin-bottom:40px"><h2>${s.month}: ${s.name}</h2><ul class="list">${S.weeks.filter(w => w.n >= s.from && w.n <= s.to).map(w => `<li><a href="#build-${w.n}">${esc(w.project.title)}</a><p>${esc(w.project.intro)}</p><p class="meta">Lesson ${w.n}, week ${weekOf(w.n)} · about ${w.build} hours${buildOf(weekOf(w.n)) === w.n ? ' · <strong>your build that week</strong>' : ''}</p></li>`).join('')}</ul></div>`).join('')}</section>`;
  },
  reference() {
    const cats = [...new Set(S.reference.map(r => r.cat))].sort();
    view.innerHTML = `${head('s25', 'A round library with two floors of oak shelves under a glass dome.', 'aqua', `AI reference`, `${S.reference.length} terms in plain words, each linked to the lesson that teaches it.`)}<section class="band"><div class="tools"><label>Search<input type="search" id="find" placeholder="Try “embedding”"></label><label>Topic<select id="cat"><option value="">All topics</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select></label></div><p class="meta" id="count" role="status"></p><dl class="terms" id="terms"></dl></section>`;
    const run = () => {
      const q = $('#find').value.trim().toLowerCase(), c = $('#cat').value;
      const hit = S.reference.filter(r => (!c || r.cat === c) && (!q || (r.term + ' ' + r.def).toLowerCase().includes(q))).sort((a, b) => q ? b.term.toLowerCase().includes(q) - a.term.toLowerCase().includes(q) : 0);
      $('#count').textContent = hit.length ? `${hit.length} ${hit.length === 1 ? 'term' : 'terms'}` : 'No match. Try a shorter word.';
      $('#terms').innerHTML = hit.map(r => `<div><dt>${esc(r.term)}</dt><dd>${r.def}</dd><dd class="meta">${esc(r.cat)} · <a href="#lesson-${r.week}">Lesson ${r.week}</a></dd></div>`).join('');
    }; $('#find').oninput = $('#cat').onchange = run; run();
  },
  library() {
    view.innerHTML = `${head('s25', 'The robot climbs a ladder in a round library to reach a book.', 'gold', `Books worth your time`, `The free ones link to the author’s or publisher’s own edition. Many public libraries lend the others.`)}<section class="band">${S.library.map(g => `<h2>${esc(g.title)}</h2><ul class="list" style="margin-bottom:44px">${g.books.map(b => `<li>${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.title)}</a>` : `<strong>${esc(b.title)}</strong>`}<p>${esc(b.note)}</p><p class="meta">${esc(b.by)} · ${esc(b.level)}</p></li>`).join('')}</ul>`).join('')}</section>`;
  },
  newsletter() {
    view.innerHTML = `${head('s26', 'The robot seals an envelope with green wax.', 'lime', `Newsletter`, `One idea, a few links and something to try, once a week. News notes are added between issues.`)}<section class="band"><div class="two"><div><h2>Issues</h2><ul class="list">${S.issues.map(i => `<li><a href="#issue-${i.date}">${esc(i.title)}</a><p>${esc(i.summary)}</p><p class="meta">Issue ${i.no} · ${date(i.date)}</p></li>`).join('')}</ul></div><div><h2>News notes</h2><ul class="list">${S.news.slice(0, 30).map(newsItem).join('')}</ul></div></div></section>`;
  },
  issue(d) {
    const i = S.issues.find(x => x.date === d); if (!i) return pages.newsletter();
    view.innerHTML = `<section class="band field f-lime"><p>Issue ${i.no} · ${date(i.date)}</p><h1>${esc(i.title)}</h1></section><section class="band"><article class="prose" style="max-width:720px">${i.html}<p style="margin-top:32px"><a href="#newsletter">All issues</a></p></article></section>`;
  },
  changes() {
    const days = [...new Set(S.changes.map(c => c.date))];
    view.innerHTML = `${head('s29', 'Two robots put up a new oak bookcase and place the first books on it.', 'coral', `What’s new`, `Every change to this site, by day. An AI researches the web each day, improves something and records it here.`)}<section class="band">${days.map(d => `<div class="day"><h2>${date(d)}</h2><ul class="list">${S.changes.filter(c => c.date === d).map(change).join('')}</ul></div>`).join('')}</section>`;
  }
};
const deepSay = d => [d.formulas && `${d.formulas} ${d.formulas === 1 ? 'formula' : 'formulas'}`, d.code && `${d.code} code ${d.code === 1 ? 'sample' : 'samples'}`, 'original sources'].filter(Boolean).join(', ').replace(/, (?=[^,]*$)/, ' and ');
const change = c => `<li>${c.link ? `<a href="#${esc(c.link)}">${esc(c.title)}</a>` : `<strong>${esc(c.title)}</strong>`}<p>${esc(c.text)}</p><p class="meta">${esc(c.type)}</p></li>`;

/* ---------- tutor: uses the reader's own Claude account ---------- */
function tutor(w) {
  const box = $('#tutor'); if (!box || !sample) return; let talk = [], ctl = null;
  box.className = 'ask';
  box.innerHTML = `<h2>Ask the tutor</h2><p class="meta">Uses your own Claude account. It can be wrong.</p><div id="talk" aria-live="polite"></div><div class="row" id="chips">${['Explain it more simply', 'Give me a project hint', 'Ask me a harder question'].map(t => `<button type="button" class="chip">${t}</button>`).join('')}</div><form id="askf" style="margin-top:12px"><label for="askq">Your question</label><textarea id="askq" rows="3"></textarea><button class="btn" style="margin-top:10px">Ask</button></form>`;
  const q = $('#askq'); q.value = draft; q.oninput = () => { draft = q.value; };
  const lesson = new DOMParser().parseFromString(w.html, 'text/html').body.textContent;
  const send = async text => {
    if (!text.trim() || ctl) return; ctl = new AbortController();
    const me = document.createElement('p'), it = document.createElement('p'); me.className = 'say me'; it.className = 'say'; me.textContent = text; it.textContent = 'Thinking…'; $('#talk').append(me, it);
    q.value = draft = ''; const go = $('#askf button'); go.disabled = true;
    const dug = $('#dug .prose')?.cloneNode(true); dug?.querySelectorAll('math').forEach(m => { m.replaceWith(' ' + (m.querySelector('annotation')?.textContent || '') + ' '); });
    const setup = `You are a patient tutor in a three-month AI course. The student is in lesson ${w.n} of 52, "${w.title}". Goal: ${w.goal}\nProject: ${w.project.title}. ${w.project.steps.join(' ')}\n\n<lesson>\n${lesson}\n</lesson>${dug ? `\n\nThe student also opened this optional technical part.\n<deep-dive>\n${dug.textContent}\n</deep-dive>` : ''}\n\nAnswer in under 150 words of plain text with no Markdown. For the project, give a hint and not a full solution. If you are unsure, say so.`;
    try {
      const r = await sample([{ role: 'user', content: setup }, { role: 'assistant', content: 'Understood.' }, ...talk.slice(-6), { role: 'user', content: text }], { signal: ctl.signal, onText: ({ text: t }) => { if (t) it.textContent = t; } });
      it.textContent = r.text; talk.push({ role: 'user', content: text }, { role: 'assistant', content: r.text });
    } catch (e) {
      it.textContent = e?.code === 'rate_limited' ? 'You’ve reached a usage limit. Try again in a few minutes.' : e?.code === 'not_granted' ? 'The tutor needs your permission to use your Claude account.' : 'The tutor couldn’t answer. Try again.';
      if (!q.value) q.value = draft = text;
    }
    ctl = null; go.disabled = false;
  };
  $('#askf').onsubmit = e => { e.preventDefault(); send(q.value); };
  $('#chips').onclick = e => { const c = e.target.closest('.chip'); if (c) send(c.textContent); };
}

/* ---------- routing and start ---------- */
async function route(focus) {
  Player.stop();
  const h = location.hash.slice(1), m = h.match(/^(lesson|week|watch|build|deep)-(\d+)$/), pl = h.match(/^plan-(\d+)$/), tu = h.match(/^tutorial-([a-z0-9-]+)$/), is = h.match(/^issue-(\d{4}-\d\d-\d\d)$/), hw = h.match(/^hw-([a-z0-9-]+)$/);   /* week-n is the old address of lesson n */
  const name = m && +m[2] >= 1 && +m[2] <= 52 ? 'lesson' : pl && +pl[1] >= 1 && +pl[1] <= 13 ? 'plan' : is ? 'issue' : tu ? 'tutorial' : hw ? 'hwproject' : ['hardware', 'videos', 'labs', 'tutorials', 'deep', 'start', 'review', 'projects', 'reference', 'library', 'newsletter', 'changes'].includes(h) ? h : 'home';
  $$('.top nav a').forEach(a => { const on = a.hash === '#' + ({ issue: 'newsletter', tutorial: 'tutorials', hwproject: 'hardware', lesson: 'home', plan: 'home' }[name] || name); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (focus) scrollTo(0, 0);
  try { await pages[name](m ? +m[2] : pl ? +pl[1] : tu?.[1] ?? is?.[1] ?? hw?.[1], m?.[1]); clips(); } catch (e) { console.error(e); view.innerHTML = '<section class="band"><h1>This page didn’t load</h1><p>Check your connection, then try again.</p><button class="btn" type="button" id="retry">Try again</button></section>'; $('#retry').onclick = () => route(true); }
  if (focus) view.focus({ preventScroll: true }); const on = $('.top nav [aria-current]'); if (on) for (let e = on.parentElement; e && !e.matches('.top'); e = e.parentElement) if (e.scrollWidth > e.clientWidth) { const r = on.getBoundingClientRect(), q = e.getBoundingClientRect(); e.scrollLeft += r.left < q.left ? r.left - q.left : Math.max(0, r.right - q.right); }
}
async function connect() {
  if (!window.claude?.use) return;
  claude.use('sample').then(async s => { sample = s; const m = location.hash.match(/^#(?:lesson|week|watch|build|deep)-(\d+)$/); if (s && m && S && !$('#tutor')?.innerHTML) tutor(await week(+m[1])); }).catch(() => {});
  try {
    const [db, u] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !u) return;
    user = await u.id(); if (!user) return;
    const doc = db.doc(`data/users/${user}/progress`), snap = await doc.get();
    if (snap.metadata?.fromCache && !snap.exists) return;
    const before = JSON.stringify(st); if (snap.exists) st = merge(st, snap.data());
    dbdoc = doc; ready = true; save();
    if (JSON.stringify(st) !== before && S && /^#?(home)?$/.test(location.hash)) route(false);
  } catch { /* progress stays in this browser */ }
}
view.addEventListener('click', e => { const v = e.target.closest('[data-yt]'); if (v) tick('yt-' + v.dataset.yt, true); });
$('#still').onclick = () => { still = !still; try { localStorage.setItem('superreader-still', still ? '1' : '0'); } catch { /* this visit only */ } $$('video[data-clip]', view).forEach(clip); clips(); };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ draft }));
const boot = async d => {
  draft = d?.draft || '';
  try { S = await get('site.json'); } catch { view.innerHTML = '<section class="band"><h1>The course didn’t load</h1><p>Check your connection, then reload the page.</p></section>'; return; }
  note('Progress is saved in this browser.'); addEventListener('hashchange', () => route(true)); route(false); connect();
};
hot?.ready ? hot.ready(boot) : boot({});
}
