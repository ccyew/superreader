// Shows a lesson or tutorial as a learner sees it, with the quiz answers left out. Used by the beginner tester (agents/beginner.md).
// node tools/learner.mjs 27 | 27 deep | before 27 | answers 27 | tutorial <id> | hardware <id>
import { readFileSync } from 'fs';
const data = f => JSON.parse(readFileSync(new URL(`../site/data/${f}.json`, import.meta.url)));
const plain = h => h
  .replace(/<math[\s\S]*?<annotation[^>]*>([\s\S]*?)<\/annotation>[\s\S]*?<\/math>/g, ' $1 ').replace(/<math[\s\S]*?<\/math>/g, m => ` ${m.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()} `)
  .replace(/<li[^>]*>/g, '\n- ').replace(/<h\d[^>]*>/g, '\n\n## ').replace(/<pre[^>]*class="out"[^>]*>/g, '\n[output]\n').replace(/<pre[^>]*>/g, '\n[code]\n').replace(/<\/(p|pre|h\d|ul|ol)>/g, '\n')
  .replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
const [a, b] = process.argv.slice(2);
const number = v => { const n = +v; if (!(n >= 1 && n <= 52)) { console.error('Give a lesson number from 1 to 52'); process.exit(1); } return n; };
const lesson = n => data(`weeks-${Math.ceil(n / 13)}`)[(n - 1) % 13];
if (a === 'before') {
  const n = number(b); for (const w of data('site').weeks.slice(0, n - 1)) console.log(`${w.n}. ${w.title}: ${plain(w.goal)}`);
  console.log('\nTerms explained so far: ' + data('site').reference.filter(r => r.week < n).map(r => r.term).join(', '));
} else if (a === 'answers') {
  lesson(number(b)).quiz.forEach((q, i) => console.log(`${i + 1}. ${plain(q.a[q.ok])}. ${plain(q.why)}`));
} else if (a === 'tutorial') {
  const t = data('tutorials'), one = (Array.isArray(t) ? t : Object.values(t)).find(x => x.id === b); if (!one) { console.error('No such tutorial'); process.exit(1); }
  const text = v => typeof v === 'string' ? plain(v) : Array.isArray(v) ? v.map(text).join('\n\n') : v && typeof v === 'object' ? Object.values(v).map(text).join('\n') : String(v); console.log(text(one));
} else if (a === 'hardware') {
  const p = data('hardware').projects.find(x => x.id === b); if (!p) { console.error('No such hardware project'); process.exit(1); }
  console.log(`# ${p.title}\n${p.level}, about ${p.minutes} minutes\n${plain(p.intro)}\nYou need: ${plain(p.needs)}\nWhat AI does here: ${plain(p.ai)}\nWhat stays with you: ${plain(p.check)}\n\n${p.steps.map((s, i) => `# Step ${i + 1}: ${s.title}\n${plain(s.html)}`).join('\n\n')}\n\nNext: ${plain(p.next)}`);
} else {
  const n = number(a), w = lesson(n), p = w.project;
  console.log(`# Lesson ${n}: ${w.title}\nGoal: ${plain(w.goal)}\n\n${plain(w.html)}\n\n## Quiz`);
  w.quiz.forEach((q, i) => console.log(`\n${i + 1}. ${plain(q.q)}\n${q.a.map((x, j) => `   ${'abcdef'[j]}) ${plain(x)}`).join('\n')}`));
  console.log(`\n## Project: ${p.title}\n${plain(p.intro)}\n${p.steps.map((s, i) => `${i + 1}. ${plain(s)}`).join('\n')}\nDone when: ${plain(p.done)}`);
  if (b === 'deep') { const d = data(`deep-${Math.ceil(n / 13)}`)[(n - 1) % 13]; console.log(`\n# Deep dive: ${d.title ?? ''}\n${plain(d.html)}`); }
}
