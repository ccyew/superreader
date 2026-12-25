// The special chapter "AI for hardware design": checks content/hardware/* and returns what site/data/hardware.json holds. Called by tools/build.mjs.
import { readdirSync, existsSync } from 'node:fs';
const FIELDS = ['Signal integrity', 'Power integrity', 'PCB layout', 'Thermal', 'x86 platform', 'Hardware validation', 'Edge design', 'Circuits and parts', 'Chips and FPGAs', 'Mechanical and production'];
const TRUST = ['Use it now', 'Try with care', 'Mostly research'], LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
export function hardware({ C, read, md, inline, bad, okUrl, isDate }) {
  if (!existsSync(C('hardware/chapter.md'))) return null;
  const rows = f => read('hardware/' + f).split('\n').filter(l => l.trim()).map(l => l.split(' | ').map(s => s.trim()));
  const own = h => h.replace(/\[([^\]]+)\]\((#[a-z0-9-]+)\)/g, '<a href="$2">$1</a>');   // links inside the site
  const [head, ...parts] = read('hardware/chapter.md').split(/^=== /m), g = k => head.match(new RegExp(`^${k}: (.*)$`, 'm'))?.[1];
  const part = Object.fromEntries(parts.map(p => { const i = p.indexOf('\n'); return [p.slice(0, i).trim(), p.slice(i + 1)]; }));
  for (const k of ['short', 'start', 'rules', 'quiz']) if (!part[k]) bad('Hardware chapter: no part ' + k);
  const quiz = (part.quiz || '').split(/^\?\? /m).slice(1).map(b => {
    const [q, ...ls] = b.trim().split('\n'), a = ls.filter(l => /^[-+] /.test(l)), why = ls.find(l => l.startsWith('! '));
    const ok = a.findIndex(l => l[0] === '+'); if (a.length < 3 || a.filter(l => l[0] === '+').length !== 1 || !why) bad('Hardware quiz: incomplete question ' + q);
    return { q: inline(q), a: a.map(l => inline(l.slice(2))), ok, why: inline((why || '! ').slice(2)) };
  });
  const areas = rows('areas.md').map(([id, field, title, what, trust, proof, check, by, urls]) => {
    const src = (urls || '').split(' '); if (!FIELDS.includes(field) || !TRUST.includes(trust) || !check || !by || !src.every(okUrl)) bad('Hardware area: bad row ' + id);
    return { id, field, title, what: inline(what), trust, proof: inline(proof), check: inline(check), by, src };
  });
  const plan = rows('plan.md').map(([no, id, field, area, title]) => {
    if (!title || !FIELDS.includes(field) || !areas.some(a => a.id === area)) bad('Hardware plan: bad row ' + no);
    return { no: +no, id, field, area, title };
  });
  if (plan.some((p, i) => p.no !== i + 1) || new Set(plan.map(p => p.id)).size !== plan.length) bad('Hardware plan must be numbered 1, 2, 3 and so on without gaps, each line with its own id');
  const projects = readdirSync(C('hardware/projects')).filter(f => f.endsWith('.md')).map(f => {
    const id = f.slice(0, -3), text = read('hardware/projects/' + f), src = [...text.matchAll(/^src: (.*)$/gm)].map(m => m[1].split(' | '));
    const [top, ...ps] = text.replace(/^src: .*\n?/gm, '').split(/^## /m), h = k => top.match(new RegExp(`^${k}: (.*)$`, 'm'))?.[1], last = ps.length - 1, next = ps[last]?.match(/^next: (.*)$/m)?.[1];
    if (next) ps[last] = ps[last].replace(/^next: .*$/m, '');
    const p = plan.find(x => x.id === id), title = top.match(/^# (.*)$/m)?.[1];
    if (!p || +h('no') !== p.no || h('field') !== p.field || h('area') !== p.area) bad(`Hardware project ${id}: number, field and area must match plan.md`);
    if (!title || !LEVELS.includes(h('level')) || !(+h('minutes') > 0) || !h('needs') || !h('intro') || !h('ai') || !h('check') || !next || ps.length < 4 || !src.length || src.some(s => !okUrl(s[1] || ''))) bad('Hardware project incomplete: ' + id);
    for (const [, code, out] of text.matchAll(/```python\n([^]*?)\n```\n(```out)?/g)) if (/(^|[\s:;])print\(/.test(code) && !/^def |^ +print/.test(code) && !out) bad(`Hardware project ${id}: a code block has no stored output; run python tools/hardware.py --write ${id}`);
    return { id, no: +h('no'), title, field: h('field'), area: h('area'), level: h('level'), minutes: +h('minutes'), needs: inline(h('needs') || ''), intro: inline(h('intro') || ''), ai: inline(h('ai') || ''), check: inline(h('check') || ''), next: inline(next || ''), src,
      steps: ps.map(x => { const i = x.indexOf('\n'); return { title: x.slice(0, i).trim(), html: md(x.slice(i)) }; }) };
  }).sort((a, b) => a.no - b.no);
  if (projects.some((p, i) => p.no !== i + 1)) bad('Hardware projects must be built in the order of plan.md, without gaps');
  if (plan.length < projects.length + 10) bad('Hardware plan is running out: keep at least 10 ideas that are not built yet');
  if (!isDate(g('checked') || '')) bad('Hardware chapter: no date in "checked"');
  return { title: g('title'), intro: g('intro'), checked: g('checked'), short: own(md(part.short || '')), start: own(md(part.start || '')), rules: own(md(part.rules || '')), quiz, fields: FIELDS, areas, plan, projects };
}
