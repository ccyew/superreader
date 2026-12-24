'use strict';
/* Turns a lesson into a short film: moving captions, key terms and code, with an optional Claude voice. Made in the page, so it costs nothing to add a lesson. */
window.Player = (() => {
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const PACE = 62; let tts = null, live = null;
  const ready = window.claude?.use ? claude.use('tts').then(t => { tts = t; return t; }).catch(() => null) : Promise.resolve(null);
  const sentences = t => t.replace(/\s+/g, ' ').trim().split(/(?<=[.?!]["”’)]?)\s+(?=[A-Z“"'0-9])/).filter(Boolean);
  /* small moving pictures, picked by what a section talks about. First match wins. 120 x 120, drawn in the stage colour */
  const line = 'fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"';
  const dot = (x, y, r, c = '', d = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" class="${c}" style="animation-delay:${d}s"/>`;
  const PICTURES = [
    [/secret|attack|inject|secur|permission|sandbox|safety|privacy|leak/i, `<path d="M60 12l40 14v30c0 26-17 42-40 52-23-10-40-26-40-52V26z" ${line}/><path d="M42 60l13 13 25-28" ${line} class="m-draw" pathLength="1"/>`],
    [/attention|query|queries|retriev|search|passage|chunk/i, `<path d="M16 24h52M16 44h52M16 64h36M16 84h44" ${line} opacity=".45"/><g class="m-scan"><circle cx="62" cy="44" r="21" ${line}/><path d="M78 60l20 20" ${line}/></g>`],
    [/gradient|slope|learning rate|loss|descent|optimi/i, `<path d="M10 18C26 104 94 104 110 18" ${line} opacity=".5"/><g class="m-roll">${dot(60, 74, 9)}</g>`],
    [/agent|loop|again|repeat|iterat/i, `<path d="M60 20a40 40 0 1 1-34 19" ${line} opacity=".5"/><path d="M22 24l3 17 17-4" ${line} opacity=".5"/><g class="m-turn">${dot(60, 20, 9)}</g>`],
    [/network|neuron|layer|transformer|parameter|weights/i, [28, 60, 92].flatMap(a => [40, 80].map(b => `<path d="M20 ${a}L60 ${b}L100 60" ${line} opacity=".3" stroke-width="2.5"/>`)).join('') + [28, 60, 92].map((y, i) => dot(20, y, 8, 'm-beat', i * .1)).join('') + dot(60, 40, 8, 'm-beat', .5) + dot(60, 80, 8, 'm-beat', .6) + dot(100, 60, 10, 'm-beat', 1)],
    [/cost|price|cheap|faster|speed|latency|memory|time/i, `<circle cx="60" cy="62" r="42" ${line} opacity=".5"/><path d="M60 62V34" ${line} class="m-hand"/>${dot(60, 62, 5)}`],
    [/token|word|text|prompt|language|write|read/i, [[14, 24, 34], [54, 24, 20], [80, 24, 26], [14, 52, 22], [42, 52, 40], [14, 80, 46], [66, 80, 18]].map(([x, y, w], i) => `<rect x="${x}" y="${y}" width="${w}" height="16" rx="4" fill="currentColor" class="m-type" style="animation-delay:${i * .28}s"/>`).join('')],
    [/group|cluster|sort|class|categor|vector|embedding|meaning/i, [[30, 34], [44, 26], [38, 48], [84, 40], [94, 54], [80, 58], [52, 90], [66, 98], [68, 82]].map(([x, y], i) => dot(x, y, 6, 'm-beat', Math.floor(i / 3) * .5)).join('') + `<circle cx="37" cy="36" r="21" ${line} opacity=".45" stroke-width="2.5"/><circle cx="86" cy="50" r="19" ${line} opacity=".45" stroke-width="2.5"/><circle cx="62" cy="90" r="19" ${line} opacity=".45" stroke-width="2.5"/>`],
    [/measure|metric|test|score|average|data|chart|statistic|sample|eval/i, `<path d="M14 104h92" ${line} opacity=".5"/>` + [[22, 34], [44, 58], [66, 46], [88, 78]].map(([x, h], i) => `<rect x="${x}" y="${100 - h}" width="14" height="${h}" rx="3" fill="currentColor" class="m-grow" style="animation-delay:${i * .18}s"/>`).join('')],
  ];
  const FLOW = `<rect x="42" y="38" width="36" height="44" rx="8" ${line}/><path d="M8 60h26M86 60h26" ${line} opacity=".4"/>${dot(12, 60, 6, 'm-pass')}`;
  const picture = s => { const t = s.lines.map(l => l.text || '').join(' '), hit = PICTURES.find(([re]) => re.test(s.title)) || PICTURES.map(x => [(t.match(new RegExp(x[0], 'gi')) || []).length, x]).sort((a, b) => b[0] - a[0]).filter(x => x[0] > 1).map(x => x[1])[0]; return `<svg viewBox="0 0 120 120" class="block h-24 w-24 overflow-visible sm:h-44 sm:w-44">${hit ? hit[1] : FLOW}</svg>`; };
  function script(w) {
    const doc = new DOMParser().parseFromString(w.html, 'text/html'), scenes = [{ title: w.title, lines: [{ kind: 'title', text: w.title, say: `Lesson ${w.n}. ${w.title}.` }, { kind: 'text', text: 'By the end you can: ' + w.goal[0].toLowerCase() + w.goal.slice(1) }] }];
    let s = scenes[0];
    for (const el of doc.body.children) {
      if (el.tagName === 'H3') { s = { title: el.textContent, lines: [] }; scenes.push(s); continue; }
      if (el.tagName === 'PRE') { s.lines.push({ kind: 'code', code: el.textContent, say: 'Here it is in code. Read it line by line, and pause if you need longer.' }); continue; }
      const terms = [...el.querySelectorAll('strong')].map(b => b.textContent.replace(/[.:,]$/, ''));
      for (const p of el.matches('ul,ol') ? el.children : [el]) for (const t of sentences(p.textContent)) s.lines.push({ kind: p.tagName === 'LI' ? 'point' : 'text', text: t, terms: terms.filter(x => t.includes(x)) });
    }
    scenes.push({ title: 'Now you', lines: [{ kind: 'text', text: 'Now try the quiz below. The project that goes with it is called: ' + w.project.title + '.' }] });
    return scenes.filter(x => x.lines.length);
  }
  const long = l => l.kind === 'code' ? Math.min(16000, 3500 + l.code.split('\n').length * 750) : l.kind === 'title' ? 2600 : 900 + l.text.length * PACE;
  function mount(box, w, color, autoplay, back) {
    stop();
    const scenes = script(w), lines = scenes.flatMap((s, i) => s.lines.map(l => ({ ...l, scene: i }))), total = lines.reduce((a, l) => a + long(l), 0), upto = i => lines.slice(0, i).reduce((a, l) => a + long(l), 0);
    const mins = Math.max(1, Math.round(total / 60000)); let i = -1, on = false, timer = 0, sound = false, run = 0, speed = 1, held = false;
    box.innerHTML = `<div class="film relative overflow-hidden rounded-xl bg-[#06332c] text-white" style="--c:${color}">${back ? `<img class="film-bg" src="${back}" alt="">` : ''}
      <div class="relative flex min-h-[600px] flex-col px-5 pt-5 pb-3 sm:min-h-[540px] sm:px-9 sm:pt-7">
        <div class="flex items-baseline justify-between gap-4 text-[15px] font-medium"><span data-scene style="color:var(--c)"></span><span class="flex-none text-[#b9d3ca]" data-time></span></div>
        <div class="grid grow content-center items-center gap-x-8 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto]"><div class="sm:order-2" data-pic aria-hidden="true" style="color:var(--c)"></div><div data-stage></div></div>
        <div class="flex min-h-9 flex-wrap items-center gap-2" data-terms aria-hidden="true"></div>
        <div class="relative mt-3 h-11" data-track></div>
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1"><button type="button" class="filmbtn" data-b="back">Back</button><button type="button" class="filmbtn min-w-24 bg-lime! text-[#00352d]!" data-b="play">Play</button><button type="button" class="filmbtn" data-b="on">Next</button><button type="button" class="filmbtn ml-auto" data-b="speed">Speed 1×</button><button type="button" class="filmbtn" data-b="sound" hidden>Voice on</button></div>
        <p class="m-0 min-h-6 text-[14.5px] text-[#b9d3ca]" data-note role="status"></p>
      </div></div>`;
    const $ = k => box.querySelector(k), stage = $('[data-stage]'), btn = k => box.querySelector(`[data-b="${k}"]`), note = t => { $('[data-note]').textContent = t; };
    let x = 0; $('[data-track]').innerHTML = `<div class="absolute top-1/2 right-2 left-2 h-1.5 -translate-y-1/2 rounded bg-white/20"><i data-fill class="block h-full rounded" style="background:var(--c);width:0"></i></div>` + scenes.map((s, n) => { const at = x / total; x += s.lines.reduce((a, l) => a + long(l), 0); return `<button type="button" data-go="${n}" aria-label="Go to: ${E(s.title)}" title="${E(s.title)}" class="group absolute top-0 h-11 w-8 -translate-x-1/2 cursor-pointer border-0 bg-transparent p-0" style="left:calc(8px + (100% - 16px) * ${at.toFixed(4)})"><span class="mx-auto block size-4 rounded-full border-3 bg-[#06332c] transition-transform group-hover:scale-140" style="border-color:var(--c)"></span></button>`; }).join('');
    const poster = () => { stage.innerHTML = `<div><p class="m-0 text-[#cfe3dc]">Watch this lesson</p><p class="m-0 max-w-[22ch] font-display text-[clamp(30px,5vw,54px)] leading-[1.08] font-bold tracking-tight">${E(w.title)}</p><p class="mt-3 mb-0 text-[#cfe3dc]">About ${mins} ${mins === 1 ? 'minute' : 'minutes'}, with captions. The full lesson is written out below.</p></div>`; $('[data-scene]').textContent = `Lesson ${w.n}`; $('[data-pic]').dataset.k = ''; $('[data-pic]').innerHTML = picture({ title: w.title, lines: scenes.flatMap(s => s.lines) }); clock(0); };
    const mmss = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
    const clock = ms => { $('[data-time]').textContent = `${mmss(ms / speed)} of ${mmss(total / speed)}`; $('[data-fill]').style.width = ms / total * 100 + '%'; };
    function show(n) {
      i = n; const l = lines[n], ms = long(l) / speed; $('[data-scene]').textContent = scenes[l.scene].title; clock(upto(n));
      if (l.kind === 'code') stage.innerHTML = `<pre class="m-0! max-h-[290px]" tabindex="0"><code>${l.code.split('\n').map((c, j, a) => `<span class="codeline" style="animation-delay:${(j / a.length * ms * .8 / 1000).toFixed(2)}s">${E(c) || ' '}</span>`).join('')}</code></pre>`;
      else {
        const parts = l.text.split(' '), each = Math.min(.09, ms * .55 / parts.length / 1000), bold = new Set((l.terms || []).flatMap(t => t.split(' ')).map(t => t.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean));
        stage.innerHTML = `<p class="m-0 ${l.kind === 'title' ? 'max-w-[22ch] font-display text-[clamp(34px,6vw,64px)] leading-[1.05] font-bold tracking-tight' : 'max-w-[38ch] text-[clamp(21px,2.9vw,33px)] leading-[1.34] font-medium'} ${l.kind === 'point' ? 'border-l-6 pl-5' : ''}" style="border-color:var(--c)">${parts.map((t, j) => `<span class="pop" style="animation-delay:${(j * each).toFixed(2)}s${bold.has(t.replace(/[^\p{L}\p{N}]/gu, '')) ? ';color:var(--c)' : ''}">${E(t)}</span>`).join(' ')}</p>`;
      }
      const art = $('[data-pic]'), want = l.kind === 'code' ? '' : String(l.scene); if (art.dataset.k !== want) { art.dataset.k = want; art.innerHTML = want ? picture(scenes[l.scene]) : ''; }
      const seen = [...new Set(lines.slice(0, n + 1).filter(y => y.scene === l.scene).flatMap(y => y.terms || []))].filter(t => t.length < 30).slice(-4);
      const row = $('[data-terms]'), key = seen.join('|'); if (row.dataset.k !== key) { row.dataset.k = key; row.innerHTML = seen.map(t => `<span class="pop rounded-md bg-white/12 px-3 py-1 text-[15px] font-medium">${E(t)}</span>`).join(''); }
    }
    const paint = () => { btn('play').textContent = on ? 'Pause' : i >= 0 ? 'Resume' : 'Play'; btn('sound').textContent = sound ? 'Voice on' : 'Voice off'; btn('sound').hidden = !tts; box.firstChild.classList.toggle('held', !on); };
    const quiet = () => { run++; clearTimeout(timer); held = false; if (tts) try { tts.stop(); } catch { /* nothing was speaking */ } };
    const end = () => { quiet(); on = false; i = -1; poster(); clock(total); btn('play').textContent = 'Play again'; $('[data-terms]').textContent = ''; $('[data-terms]').dataset.k = ''; box.dispatchEvent(new CustomEvent('watched')); };
    function silent(n) { const me = run; if (n >= lines.length) return end(); show(n); timer = setTimeout(() => { if (me === run && on && box.isConnected) silent(n + 1); }, long(lines[n]) / speed); }
    function from(n) {
      quiet(); on = true; paint(); btn('play').textContent = 'Pause'; const me = run;
      if (!sound || !tts) return silent(n);
      show(n); let reached = n;
      const off = tts.onLine?.(({ id }) => { if (me === run && id != null) { reached = +id; if (reached !== i) show(reached); } });
      tts.speak(lines.slice(n).map((l, j) => ({ text: (l.say || l.text).slice(0, 1900), id: String(n + j), language: 'en' })), { rate: Math.min(1.5, speed) })
        .then(() => { if (me === run) end(); }, e => {
          if (me !== run) return;
          if (held || e?.code === 'viewer_stopped' || e?.code === 'stopped') { held = false; on = false; paint(); return; }
          note(e?.code === 'rate_limited' ? 'The voice has reached a usage limit, so this carries on with captions.' : e?.code === 'busy' ? 'The voice is busy, so this carries on with captions.' : 'The voice isn’t available right now, so this carries on with captions.');
          sound = false; from(reached);
        }).finally(() => { if (typeof off === 'function') off(); });
    }
    const toggle = () => {
      if (on) { on = false; clearTimeout(timer); if (sound && tts) { held = true; tts.pause(); } else run++; paint(); return; }
      if (held && sound && tts) { held = false; on = true; tts.resume(); paint(); return; }
      from(Math.max(0, i));
    };
    const jump = s => from(lines.findIndex(l => l.scene === Math.min(scenes.length - 1, Math.max(0, s))));
    box.onclick = e => {
      const g = e.target.closest('[data-go]'), b = e.target.closest('[data-b]')?.dataset.b; if (g) return jump(+g.dataset.go);
      if (b === 'play') toggle(); if (b === 'back') jump(i < 0 ? 0 : i > lines.findIndex(l => l.scene === lines[i].scene) ? lines[i].scene : lines[i].scene - 1); if (b === 'on') { if (i >= 0 && lines[i].scene === scenes.length - 1) end(); else jump(i < 0 ? 0 : lines[i].scene + 1); }
      if (b === 'speed') { speed = { 1: 1.25, 1.25: 1.5, 1.5: .8, .8: 1 }[speed]; btn('speed').textContent = `Speed ${speed}×`; if (on) { if (sound && tts?.setRate) { tts.setRate(speed); clock(upto(i)); } else from(i); } else { clock(i < 0 ? 0 : upto(i)); if (held) quiet(); } }
      if (b === 'sound') { sound = !sound; note(''); const was = on; if (was) from(i); else { quiet(); paint(); } }
    };
    live = { box, quiet }; poster(); ready.then(t => { if (t && live?.box === box) { if (i < 0) sound = true; paint(); } });
    if (autoplay) { box.scrollIntoView({ block: 'center' }); Promise.race([ready, new Promise(r => setTimeout(r, 1200))]).then(() => { if (live?.box === box && !on) from(0); }); }
  }
  function stop() { live?.quiet(); live = null; }
  return { mount, stop };
})();
