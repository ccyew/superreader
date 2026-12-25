'use strict';
/* The special chapter "AI for hardware design": #hardware is the chapter, #hw-<id> one project. app.js calls it with its own helpers (kit). */
const Hardware = (() => {
  let data;
  const load = kit => (data ||= kit.get('hardware.json').catch(e => { data = null; throw e; }));
  const TINT = { 'Signal integrity': 'aqua', 'Power integrity': 'gold', 'PCB layout': 'lime', 'Thermal': 'coral', 'x86 platform': 'aqua', 'Hardware validation': 'gold', 'Edge design': 'lime', 'Circuits and parts': 'lime', 'Chips and FPGAs': 'aqua', 'Mechanical and production': 'coral' };
  const stepsDone = (kit, p) => p.steps.filter((_, i) => kit.ticked(`hw-${p.id}-${i}`)).length;
  const card = (kit, p) => { const d = stepsDone(kit, p); return `<a class="tile gap-2" href="#hw-${p.id}"><span class="text-[14.5px] text-soft">Project ${p.no} · ${kit.esc(p.field)}</span><strong class="font-display text-[22px] leading-tight">${kit.esc(p.title)}</strong><span class="text-[15.5px]">${p.intro}</span><span class="mt-auto pt-3 text-[14.5px] text-soft">${p.level} · about ${p.minutes} min${d ? ` · ${d} of ${p.steps.length} steps done` : ''}</span></a>`; };
  const host = u => { const x = new URL(u); return x.hostname.replace(/^www\./, '') + (x.hostname === 'arxiv.org' ? x.pathname.replace('/abs', '') : ''); };

  async function chapter(view, kit) {
    const H = await load(kit); if (location.hash !== '#hardware') return;
    const { esc } = kit, built = H.projects.length, all = ['All', ...H.fields], coming = H.plan.filter(p => p.no > built);
    view.innerHTML = `${kit.head('s10', 'The robot adjusts the brass gears of an open clock movement with fine tweezers.', 'aqua', esc(H.title), esc(H.intro), '<p class="crumb">Special chapter</p>', { after: `<p class="row mb-0"><a class="btn" href="#hw-${H.projects.at(-1).id}">Open the newest project</a></p>` })}
      <section class="band"><div class="two"><div><h2>The short answer</h2><div class="prose">${H.short}</div></div><div><h2>Where to begin</h2><div class="prose">${H.start}</div></div></div></section>
      <section class="band tint" id="areas"><h2>${H.areas.length} places where AI can help</h2><p>Each has the evidence, the check that you must do, and our view of how far to trust it. Sources checked on ${kit.date(H.checked)}.</p>
        <div class="my-6" data-set="area">${kit.pills('Field', all, 'All')}</div><p class="meta" data-n role="status"></p><ul class="list" data-areas></ul></section>
      <section class="band" id="built"><h2>${built} real projects, and one more every day</h2><p>There is no last one. The ideas come from new research and from what earlier projects taught us. Each is run and checked before it appears here. The code uses free tools, and the output is what it printed for us.</p>
        <div class="my-6" data-set="work">${kit.pills('Field', all, 'All')}</div><div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-work></div>
        ${coming.length ? `<h3>Ideas we may build next</h3><p>A better idea can jump the queue.</p><ul class="list" data-next></ul><details class="mt-4"><summary class="min-h-11 cursor-pointer py-2 font-medium text-link">Show all ${coming.length} ideas</summary><ol class="mt-3 list-none p-0 sm:columns-2 sm:gap-x-12" data-plan></ol></details>` : ''}</section>
      <section class="band tint"><div class="two"><div><h2>Rules that save boards</h2><div class="prose">${H.rules}</div></div><div><h2>Check yourself</h2><div data-quiz></div><p data-score role="status"></p></div></div></section>`;
    const $ = s => view.querySelector(s);
    const areas = f => {
      const hit = H.areas.filter(a => f === 'All' || a.field === f);
      $('[data-n]').textContent = `${hit.length} ${hit.length === 1 ? 'area' : 'areas'}`;
      $('[data-areas]').innerHTML = hit.map(a => { const ps = H.projects.filter(p => p.area === a.id); return `<li class="grid gap-x-10 gap-y-2 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]"><div><h3 class="m-0!">${esc(a.title)}</h3><p class="meta">${esc(a.field)}</p><p><strong>${a.trust}</strong></p></div><div><p class="mt-0!">${a.what}</p><p><strong>Evidence:</strong> ${a.proof}</p><p><strong>You check:</strong> ${a.check}</p><p class="meta">Source: ${esc(a.by)}, ${a.src.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>`).join(' and ')}</p>${ps.length ? `<p>Try it: ${ps.map(p => `<a href="#hw-${p.id}">${esc(p.title)}</a>`).join(', ')}</p>` : ''}</div></li>`; }).join('');
    };
    const work = f => {
      const hit = H.projects.filter(p => f === 'All' || p.field === f), nx = coming.filter(p => f === 'All' || p.field === f);
      $('[data-work]').innerHTML = [...hit].reverse().map(p => card(kit, p)).join('') || '<p>The first project for this field is on its way.</p>';
      if ($('[data-next]')) $('[data-next]').innerHTML = nx.slice(0, 5).map(p => `<li><strong>${esc(p.title)}</strong><p class="meta">${esc(p.field)}</p></li>`).join('') || '<li>No idea is waiting for this field. The next search may bring one.</li>';
    };
    kit.onPills($('[data-set=area]'), areas); kit.onPills($('[data-set=work]'), work); areas('All'); work('All');
    if ($('[data-plan]')) $('[data-plan]').innerHTML = coming.map(p => `<li class="break-inside-avoid border-t border-line py-2 text-[15.5px]">${esc(p.title)}</li>`).join('');
    let right = 0, asked = 0;
    H.quiz.forEach((q, i) => $('[data-quiz]').append(kit.question(q, 900 + i, ok => { asked++; right += ok; if (asked === H.quiz.length) $('[data-score]').innerHTML = `<strong>${right} of ${asked} right.</strong>`; })));
  }

  async function project(view, kit, id) {
    const H = await load(kit), p = H.projects.find(x => x.id === id); if (location.hash !== '#hw-' + id) return; if (!p) { location.replace('#hardware'); return; }
    const { esc } = kit, f = TINT[p.field], before = H.projects.find(x => x.no === p.no - 1), after = H.projects.find(x => x.no === p.no + 1);
    view.innerHTML = `<section class="band field f-${f}"><p><a href="#hardware">AI for hardware design</a> · project ${p.no} · ${esc(p.field)} · ${p.level} · about ${p.minutes} minutes</p><h1>${esc(p.title)}</h1><p>${p.intro}</p><p class="mb-0"><strong>You need:</strong> ${p.needs}</p></section>
      <section class="band"><div><div class="max-w-[860px] pl-5"><p><strong>What AI does here:</strong> ${p.ai}</p><p><strong>What stays with you:</strong> ${p.check}</p><p class="mb-8!"><strong>How to run it:</strong> Put the Python code of all steps in one file, in order, and run the file again after each step. Later steps use names from earlier ones.</p>
      ${p.steps.map((x, i) => `<section class="step relative border-l-4 pb-10 pl-8 sm:pl-12" style="--c:var(--dot);border-color:var(--c)"><h2 class="mb-3! flex items-center gap-4 text-[26px]!"><span class="stop-dot -ml-[56px] sm:-ml-[72px]">${i + 1}</span>${esc(x.title)}</h2><div class="prose">${x.html}</div><label class="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-3 font-medium"><input type="checkbox" class="size-[22px] accent-link" data-hw="${i}" ${kit.ticked(`hw-${id}-${i}`) ? 'checked' : ''}>I’ve done this step</label></section>`).join('')}
      <div class="done"><strong data-say role="status"></strong> ${p.next}</div>
      <h3>Sources</h3><ul class="list">${p.src.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul>
      <div class="nextprev">${before ? `<a href="#hw-${before.id}">Project ${before.no}: ${esc(before.title)}</a>` : '<span></span>'}${after ? `<a href="#hw-${after.id}">Project ${after.no}: ${esc(after.title)}</a>` : '<a href="#hardware">Back to the chapter</a>'}</div></div></div></section>`;
    view.querySelector('.step')?.parentElement.classList.add('f-' + f); kit.copyButtons(view);
    const say = () => { const d = stepsDone(kit, p); view.querySelector('[data-say]').textContent = d === p.steps.length ? 'You built it. Take it further:' : `${d} of ${p.steps.length} steps done. When you finish:`; };
    view.querySelectorAll('[data-hw]').forEach(c => c.onchange = () => { kit.tick(`hw-${id}-${c.dataset.hw}`, c.checked); say(); }); say();
  }
  return { chapter, project };
})();
