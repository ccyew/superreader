// Reads content/*, checks it, writes site/data/*.json. Usage: node tools/build.mjs [--allow-removal]
// Formulas in content/deep/*.md ($...$ and $$...$$) become MathML here with KaTeX, installed outside this folder on first use.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
import { hardware } from './hardware-build.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const C = p => join(root, 'content', p), D = p => join(root, 'site/data', p);
const read = p => readFileSync(C(p), 'utf8');
const errors = [], bad = m => errors.push(m);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const okUrl = u => /^https?:\/\/[^\s"<>]+$/.test(u);
const mathDir = process.env.KATEX_DIR || '/tmp/katex', katexFile = join(mathDir, 'node_modules/katex/dist/katex.mjs');
if (!existsSync(katexFile)) { mkdirSync(mathDir, { recursive: true }); execSync('npm init -y && npm install --silent katex@0.16.22', { cwd: mathDir, stdio: ['ignore', 'ignore', 'inherit'] }); }
const katex = (await import(pathToFileURL(katexFile))).default;
// browsers ignore KaTeX's mathvariant for these letters and set functions such as log without a space
const LETTER = { 'double-struck': { E: '𝔼', R: 'ℝ' }, script: { N: '𝒩', L: 'ℒ' } }, thin = '<mspace width="0.1667em"></mspace>';
const tidy = h => h.replace(/<mi mathvariant="(double-struck|script)">(.)<\/mi>/g, (m, v, c) => LETTER[v][c] ? `<mi>${LETTER[v][c]}</mi>` : (bad(`No ${v} letter ${c} in LETTER`), m))
  .replace(/(<\/(?:mi|mn|msub|msup|mfrac|mrow)>)(<mi>(?:log|ln|max|min|cos|sin)<\/mi>)/g, `$1${thin}$2`).replace(/(<mi>(?:log|ln|max|min|cos|sin)<\/mi><mo>\u2061<\/mo>)(?!<mo|<mrow><mo)/g, `$1${thin}`);
const math = (t, displayMode) => { try { return tidy(katex.renderToString(t, { output: 'mathml', displayMode, strict: 'error' })); } catch (e) { bad(`Bad formula "${t.slice(0, 60)}": ${e.message}`); return ''; } };
const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d));

function inline(s, tex) {
  const keep = [], hold = h => `\u0000${keep.push(h) - 1}\u0000`;
  s = s.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`));
  if (tex) s = s.replace(/\$([^$]+)\$/g, (_, t) => hold(math(t, false)));
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => hold(`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`));
  s = esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(\S(?:.*?\S)?)\*/g, '<em>$1</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]);
}
function md(text, tex = false) {
  const out = [], lines = text.trim().split('\n');
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    if (l.startsWith('```')) {
      const shown = l.startsWith('```out'), code = []; i++;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      if (i >= lines.length) bad('Unclosed code block: ' + code[0]);
      i++; out.push(shown ? `<p class="meta">You should see</p><pre class="out" tabindex="0"><code>${esc(code.join('\n'))}</code></pre>` : `<pre tabindex="0"><code>${esc(code.join('\n'))}</code></pre>`);
    } else if (tex && l.startsWith('$$')) {
      const m = l.match(/^\$\$(.+)\$\$$/); if (!m) bad('A $$ formula must begin and end on one line: ' + l.slice(0, 60));
      out.push(`<div class="math" tabindex="0">${m ? math(m[1], true) : ''}</div>`); i++;
    } else if (l.startsWith('### ')) { out.push(`<h3>${inline(l.slice(4), tex)}</h3>`); i++; }
    else if (/^(- |\d+\. )/.test(l)) {
      const num = /^\d/.test(l), re = num ? /^\d+\. / : /^- /, items = [];
      while (i < lines.length && re.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(re, ''), tex)}</li>`);
      out.push(num ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
    } else if (!l.trim()) i++;
    else { const p = []; while (i < lines.length && lines[i].trim() && !/^(```|\$\$|### |- |\d+\. )/.test(lines[i])) p.push(lines[i++]); out.push(`<p>${inline(p.join(' '), tex)}</p>`); }
  }
  return out.join('\n');
}

const weeks = [];
for (const f of readdirSync(C('weeks')).filter(f => f.endsWith('.md')).sort()) {
  for (const block of read('weeks/' + f).split(/^=== /m).slice(1)) {
    const [head, ...rest] = block.split('\n');
    const [n, title, hours] = head.split(' | ').map(s => s.trim());
    const w = { n: +n, title, hours: +hours, quiz: [], res: [] };
    const goal = rest.find(l => l.startsWith('> ')); w.goal = goal?.slice(2);
    let cur = null, inCode = false, mode = 'lesson'; const lesson = [], steps = [], intro = [];
    for (const l of rest) {
      if (l.startsWith('```') && mode === 'lesson') inCode = !inCode;
      if (l === goal) continue;
      if (inCode) { lesson.push(l); continue; }
      if (l.startsWith('?? ')) { mode = 'quiz'; cur = { q: inline(l.slice(3)), a: [], ok: -1 }; w.quiz.push(cur); }
      else if (l.startsWith('## ')) { mode = 'project'; w.project = { title: l.slice(3) }; }
      else if (l.startsWith('res: ')) { const [t, u] = l.slice(5).split(' | '); if (!okUrl(u || '')) bad(`Lesson ${n}: bad link ${l}`); w.res.push([t, u]); }
      else if (l.startsWith('Done: ')) w.project.done = inline(l.slice(6));
      else if (mode === 'lesson') lesson.push(l);
      else if (mode === 'quiz') {
        if (l.startsWith('+ ')) { if (cur.ok >= 0) bad(`Lesson ${n}: two right answers`); cur.ok = cur.a.length; cur.a.push(inline(l.slice(2))); }
        else if (l.startsWith('- ')) cur.a.push(inline(l.slice(2)));
        else if (l.startsWith('! ')) cur.why = inline(l.slice(2));
        else if (l.trim()) bad(`Lesson ${n}: stray quiz line "${l}"`);
      } else if (/^\d+\. /.test(l)) steps.push(inline(l.replace(/^\d+\. /, '')));
      else if (l.trim()) intro.push(l);
    }
    w.html = md(lesson.join('\n'));
    if (w.project) Object.assign(w.project, { steps, intro: inline(intro.join(' ')) });
    if (!w.goal) bad(`Lesson ${n}: no goal`);
    if (!(w.hours > 0)) bad(`Lesson ${n}: no hours`);
    if (lesson.join(' ').split(/\s+/).length < 120) bad(`Lesson ${n}: lesson too short`);
    if (w.quiz.length < 4) bad(`Lesson ${n}: fewer than 4 questions`);
    for (const q of w.quiz) if (q.ok < 0 || q.a.length < 3 || !q.why) bad(`Lesson ${n}: incomplete question "${q.q}"`);
    if (!w.project?.done || steps.length < 2) bad(`Lesson ${n}: incomplete project`);
    if (!w.res.length) bad(`Lesson ${n}: no further reading`);
    weeks.push(w);
  }
}
// The presenter: `lesson | clip in site/art | seconds | name | label | second caption | second caption ...`. A lesson without a line has no presenter.
if (existsSync(C('presenter.md'))) for (const l of read('presenter.md').split('\n').filter(x => /^\d+ \|/.test(x))) {
  const [n, clip, seconds, name, label, ...caps] = l.split(' | ').map(x => x.trim()), w = weeks.find(x => x.n === +n);
  for (const f of [clip + '.mp4', clip + '.webp']) if (!existsSync(join(root, 'site/art', f))) bad('Missing presenter file: site/art/' + f);
  if (!w || !(+seconds > 0) || !label || !caps.length || caps.some(c => !/^[\d.]+ \S/.test(c))) bad('Bad presenter line: ' + l.slice(0, 80));
  else w.host = { src: 'art/' + clip, seconds: +seconds, name, label, lines: caps.map(c => ({ at: parseFloat(c), text: c.replace(/^[\d.]+ /, '') })) };
}
// Short silent clips that show one idea: `lesson | heading they follow, or - for the start | what the picture shows | caption`. Files: site/art/iNN.webp and .mp4, each with a small -m version.
const clipFiles = pic => ['.webp', '-m.webp', '.mp4', '-m.mp4'].map(x => pic + x).filter(f => !existsSync(join(root, 'site/art', f)));
for (const l of read('clips.md').split('\n').filter(x => x.trim())) {
  const [n, after, alt, text] = l.split(' | ').map(x => x.trim()), w = weeks.find(x => x.n === +n), pic = 'i' + n.padStart(2, '0');
  if (!w || !text || w.clip) { bad('Bad clip line: ' + l.slice(0, 80)); continue; }
  for (const f of clipFiles(pic)) bad('Missing clip file: site/art/' + f);
  if (after !== '-' && !w.html.includes(`<h3>${esc(after)}</h3>`)) bad(`Clip ${n}: lesson has no heading "${after}"`);
  w.clip = { pic, after: after === '-' ? '' : after, alt, text };
}
if (weeks.length !== 52 || weeks.some((w, i) => w.n !== i + 1)) bad('Lessons must be exactly 1 to 52, in order; people\'s saved progress depends on it');

// the optional technical part of each lesson
const deep = readdirSync(C('deep')).filter(f => f.endsWith('.md')).sort().flatMap(f => read('deep/' + f).split(/^=== /m).slice(1)).map(block => {
  const [head, ...rest] = block.split('\n'), [n, title, minutes] = head.split(' | ').map(s => s.trim());
  const src = rest.filter(l => l.startsWith('src: ')).map(l => l.slice(5).split(' | ')), body = rest.filter(l => !l.startsWith('src: ')).join('\n');
  if (!title || !(+minutes > 0) || !src.length || src.some(s => !okUrl(s[1] || ''))) bad(`Deep dive ${n}: needs a title, minutes and working source links`);
  if (body.split(/\s+/).length < 200) bad(`Deep dive ${n}: too short`);
  if (!body.includes('### Technical traps') && +n !== 51) bad(`Deep dive ${n}: no technical traps`);
  for (const [, code, out] of body.matchAll(/```python\n([^]*?)\n```\n(```out)?/g)) if (code.includes('print(') && !out) bad(`Deep dive ${n}: a code block has no stored output; run python tools/deep.py --write ${n}`);
  return { n: +n, title, minutes: +minutes, html: md(body, true), src };
}).sort((a, b) => a.n - b.n);
if (deep.length !== 52 || deep.some((d, i) => d.n !== i + 1)) bad('There must be one deep dive for each lesson, 1 to 52');

const rows = f => read(f).split('\n').filter(l => l.trim()).map(l => l.split(' | ').map(s => s.trim()));
// the 13 calendar weeks of four lessons each; `build` is the lesson whose project we suggest for that week
const plan = rows('plan.md').map(([w, title, text, build, alt]) => {
  if (!alt || Math.ceil(+build / 4) !== +w) bad('Bad plan row: ' + title);
  const pic = 's' + String(w).padStart(2, '0');
  for (const f of [pic + '.webp', pic + '-m.webp']) if (!existsSync(join(root, 'site/art', f))) bad('Missing picture: site/art/' + f);
  return { w: +w, title, text, build: +build, alt, clip: existsSync(join(root, 'site/art', pic + '.mp4')) };
});
if (plan.length !== 13 || plan.some((p, i) => p.w !== i + 1)) bad('plan.md must have weeks 1 to 13, in order');

const reference = rows('reference.md').map(([term, cat, week, def]) => {
  if (!def || !(+week >= 1 && +week <= 52)) bad('Bad reference row: ' + term);
  return { term, cat, week: +week, def: inline(def || '') };
}).sort((a, b) => a.term.localeCompare(b.term, 'en'));
if (new Set(reference.map(r => r.term.toLowerCase())).size !== reference.length) bad('Duplicate reference term');
const library = []; let group;
for (const l of read('library.md').split('\n').filter(l => l.trim())) {
  if (l.startsWith('# ')) { group = { title: l.slice(2), books: [] }; library.push(group); continue; }
  const [title, by, level, note, url] = l.split('|').map(s => s.trim());
  if (!note || (url && !okUrl(url))) bad('Bad library row: ' + l);
  group.books.push({ title, by, level, note, url: url || '' });
}
const videos = rows('videos.md').map(([week, id, title, by, why]) => {
  if (!(+week >= 1 && +week <= 52) || !/^[\w-]{11}$/.test(id) || !why) bad('Bad video row: ' + title);
  return { week: +week, id, title, by, why };
});
if (new Set(videos.map(v => v.id)).size !== videos.length) bad('The same video is listed twice');
for (const w of weeks) if (!videos.some(v => v.week === w.n)) bad(`Lesson ${w.n}: no video`);
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const tutorials = readdirSync(C('tutorials')).filter(f => f.endsWith('.md')).map(f => {
  const [head, ...parts] = read('tutorials/' + f).split(/^## /m), g = k => head.match(new RegExp(`^${k}: (.*)$`, 'm'))?.[1];
  const last = parts.length - 1, next = parts[last]?.match(/^next: (.*)$/m)?.[1]; if (next) parts[last] = parts[last].replace(/^next: .*$/m, '');
  const t = { id: f.slice(0, -3), title: head.match(/^# (.*)$/m)?.[1], level: g('level'), week: +g('week'), minutes: +g('minutes'), needs: inline(g('needs') || ''), intro: inline(g('intro') || ''), next: inline(next || ''),
    steps: parts.map(p => { const i = p.indexOf('\n'); return { title: p.slice(0, i).trim(), html: md(p.slice(i)) }; }) };
  if (!/^[a-z0-9-]+$/.test(t.id) || !t.title || !LEVELS.includes(t.level) || !(t.week >= 1 && t.week <= 52) || !(t.minutes > 0) || !t.needs || !t.intro || !t.next || t.steps.length < 3) bad('Incomplete tutorial: ' + f);
  return t;
}).sort((a, b) => a.week - b.week);
const news = rows('news.md').map(([date, title, text, url, week]) => {
  if (!isDate(date) || !okUrl(url || '') || !(+week >= 1 && +week <= 52)) bad('Bad news row: ' + title);
  return { date, title, text, url, week: +week };
}).sort((a, b) => b.date.localeCompare(a.date));
const TYPES = ['Feature', 'Lesson', 'Reference', 'News', 'Project', 'Quiz', 'Fix', 'Video', 'Tutorial', 'Lab', 'Deep dive'];
const changes = rows('changes.md').map(([date, type, title, text, link]) => {
  if (!isDate(date) || !TYPES.includes(type) || !text) bad('Bad change row: ' + title);
  return { date, type, title, text, link: link || '' };
}).sort((a, b) => b.date.localeCompare(a.date));
const issues = readdirSync(C('issues')).filter(f => f.endsWith('.md')).sort().map((f, i) => {
  const [head, ...body] = read('issues/' + f).split('\n---\n');
  const g = k => head.match(new RegExp(`^${k}: (.*)$`, 'm'))?.[1];
  const date = f.slice(0, 10); if (!isDate(date) || !g('title') || !g('summary')) bad('Bad issue: ' + f);
  return { no: i + 1, date, title: g('title'), summary: g('summary'), html: md(body.join('\n---\n')) };
}).reverse();

// the special chapter, content/hardware
const hw = hardware({ C, read, md, inline, bad, okUrl, isDate });

if (existsSync(D('site.json')) && !process.argv.includes('--allow-removal')) {
  const old = JSON.parse(readFileSync(D('site.json'), 'utf8'));
  for (const [k, now] of Object.entries({ reference, news, changes, issues, tutorials, videos }))
    if (old[k] && now.length < old[k].length) bad(`${k} shrank from ${old[k].length} to ${now.length}`);
}
if (hw && existsSync(D('hardware.json')) && JSON.parse(readFileSync(D('hardware.json'), 'utf8')).projects.length > hw.projects.length) bad('hardware projects shrank');
if (errors.length) { console.error('NOT BUILT\n- ' + errors.join('\n- ')); process.exit(1); }
mkdirSync(D(''), { recursive: true });
const strip = h => h.replace(/<[^>]+>/g, ' ');
// about how long the lesson's film runs; site/player.js works out the exact time
const film = w => Math.max(1, Math.round((strip(w.html).length * 62 + 25000) / 60000));
const place = [1, 3, 6, 9, 12, 13, 17, 19, 22, 25, 27, 31, 38, 42, 47].map(n => ({ n, ...weeks[n - 1].quiz[1] }));
writeFileSync(D('site.json'), JSON.stringify({
  updated: changes[0].date,
  plan,
  // `hours` in the lesson files is the lesson, about one hour, plus its project
  weeks: weeks.map(({ n, title, hours, goal, project, html }) => ({ n, title, goal, build: hours - 1, film: film({ html }), project: { title: project.title, intro: strip(project.intro), done: strip(project.done) } })),
  deep: deep.map(({ n, title, minutes, html }) => ({ n, title, minutes, formulas: (html.match(/<math/g) || []).length, code: (html.match(/<pre tabindex/g) || []).length })),
  hardware: hw && { title: hw.title, intro: hw.intro, built: hw.projects.length, areas: hw.areas.length },
  place, reference, library, news, changes, issues, videos,
  tutorials: tutorials.map(({ steps, ...t }) => ({ ...t, steps: steps.length })),
}, null, 1));
writeFileSync(D('tutorials.json'), JSON.stringify(tutorials, null, 1));
if (hw) writeFileSync(D('hardware.json'), JSON.stringify(hw, null, 1));
for (let q = 0; q < 4; q++) {
  writeFileSync(D(`weeks-${q + 1}.json`), JSON.stringify(weeks.slice(q * 13, q * 13 + 13), null, 1));
  writeFileSync(D(`deep-${q + 1}.json`), JSON.stringify(deep.slice(q * 13, q * 13 + 13), null, 1));
}
console.log(`Built: ${weeks.length} lessons in ${plan.length} weeks, ${weeks.reduce((s, w) => s + w.quiz.length, 0)} questions, ${deep.length} deep dives, ${reference.length} terms, ${news.length} news, ${issues.length} issues, ${videos.length} videos, ${tutorials.length} tutorials, ${hw?.projects.length ?? 0} hardware projects, ${changes.length} changes, about ${52 + plan.reduce((s, p) => s + weeks[p.build - 1].hours - 1, 0)} hours on the main path`);
