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
    const doc = new DOMParser().parseFromString(w.html, 'text/html'), scenes = [{ title: w.title, name: 'Introduction', lines: [{ kind: 'title', text: w.title, say: `Lesson ${w.n}. ${w.title}.` }, { kind: 'text', text: 'By the end you can: ' + w.goal[0].toLowerCase() + w.goal.slice(1) }] }];
    let s = scenes[0];
    for (const el of doc.body.children) {
      if (el.tagName === 'H3') { s = { title: el.textContent, lines: [] }; scenes.push(s); continue; }
      if (el.tagName === 'PRE') { s.lines.push({ kind: 'code', code: el.textContent, say: 'Here it is in code. Read it line by line, and pause if you need longer.' }); continue; }
      const terms = [...el.querySelectorAll('strong')].map(b => b.textContent.replace(/[.:,]$/, ''));
      for (const p of el.matches('ul,ol') ? el.children : [el]) for (const t of sentences(p.textContent)) s.lines.push({ kind: p.tagName === 'LI' ? 'point' : 'text', text: t, terms: terms.filter(x => t.includes(x)) });
    }
    scenes.push({ title: 'Now you', lines: [{ kind: 'text', text: 'Now try the quiz below. The project that goes with it is called: ' + w.project.title + '.' }] });
    if (w.host) scenes.unshift({ title: 'Welcome', lines: [{ kind: 'host', text: w.host.lines.map(x => x.text).join(' ') }] });
    return scenes.filter(x => x.lines.length);
  }
  const pace = l => l.kind === 'code' ? Math.min(16000, 3500 + l.code.split('\n').length * 750) : l.kind === 'title' ? 2600 : 900 + l.text.length * PACE;
  function mount(box, w, color, autoplay, back) {
    stop();
    const host = w.host, still = matchMedia('(prefers-reduced-motion:reduce)').matches, long = l => l.kind === 'host' ? host.seconds * 1000 : pace(l);
    const scenes = script(w), lines = scenes.flatMap((s, i) => s.lines.map(l => ({ ...l, scene: i }))), total = lines.reduce((a, l) => a + long(l), 0), upto = i => lines.slice(0, i).reduce((a, l) => a + long(l), 0);
    const mins = Math.max(1, Math.round(total / 60000)); let i = -1, on = false, timer = 0, sound = !!host, clip = null, run = 0, speed = 1, held = false, now = 0, startAt = 0, drag = null, wait = 0;
    box.innerHTML = `<div class="film relative overflow-hidden rounded-xl bg-[#06332c] text-white" style="--c:${color}">${back ? `<img class="film-bg" src="${back}" alt="">` : ''}
      <div class="relative flex min-h-[600px] flex-col px-5 pt-5 pb-3 sm:min-h-[540px] sm:px-9 sm:pt-7">
        <div class="flex items-baseline justify-between gap-4 text-[15px] font-medium"><span data-scene style="color:var(--c)"></span><span class="flex-none text-[#b9d3ca]" data-time></span></div>
        <div class="grid grow content-center items-center gap-x-8 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto]"><div class="sm:order-2" data-pic aria-hidden="true" style="color:var(--c)"></div><div data-stage></div></div>
        <div class="flex min-h-9 flex-wrap items-center gap-2" data-terms aria-hidden="true"></div>
        <div class="relative mt-3 h-11 cursor-pointer touch-pan-y rounded select-none" data-track role="slider" tabindex="0" aria-label="Place in the film" aria-valuemin="0" aria-valuemax="${Math.round(total / 1000)}" aria-valuenow="0"></div>
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1"><button type="button" class="filmbtn" data-b="back">Back</button><button type="button" class="filmbtn min-w-24 bg-lime! text-[#00352d]!" data-b="play">Play</button><button type="button" class="filmbtn" data-b="on">Next</button><button type="button" class="filmbtn ml-auto" data-b="speed">Speed 1×</button><button type="button" class="filmbtn" data-b="sound" hidden>Voice on</button></div>
        <div class="parts relative mt-2 flex gap-2 overflow-x-auto py-1 sm:flex-wrap" data-parts role="group" aria-label="Parts of this film"></div>
        <p class="m-0 min-h-6 text-[14.5px] text-[#b9d3ca]" data-note role="status"></p>
      </div></div>`;
    const $ = k => box.querySelector(k), stage = $('[data-stage]'), btn = k => box.querySelector(`[data-b="${k}"]`), note = t => { $('[data-note]').textContent = t; };
    const track = $('[data-track]'), parts = $('[data-parts]'), starts = scenes.map((_, n) => upto(lines.findIndex(l => l.scene === n)));
    track.innerHTML = `<div class="pointer-events-none absolute top-1/2 right-2 left-2 h-1.5 -translate-y-1/2 rounded bg-white/20"><i data-fill class="block h-full rounded" style="background:var(--c);width:0"></i>${starts.map(t => `<span class="absolute top-1/2 h-3.5 w-[3px] -translate-1/2 rounded bg-white/60" style="left:${(t / total * 100).toFixed(2)}%"></span>`).join('')}<span data-knob class="absolute top-1/2 left-0 size-5 -translate-1/2 rounded-full border-3 border-[#06332c] bg-white"></span></div><span data-tip class="pointer-events-none absolute bottom-10 z-10 max-w-[min(300px,80%)] truncate rounded-md bg-white px-3 py-1 text-[14.5px] font-medium text-[#00352d]" hidden></span>`;
    parts.innerHTML = scenes.map((s, n) => `<button type="button" class="filmpart" data-go="${n}"><span data-from class="text-[#b9d3ca]"></span> ${E(s.name || s.title)}</button>`).join('');
    const poster = () => { stage.innerHTML = `<div><p class="m-0 text-[#cfe3dc]">Watch this lesson</p><p class="m-0 max-w-[22ch] font-display text-[clamp(30px,5vw,54px)] leading-[1.08] font-bold tracking-tight">${E(w.title)}</p><p class="mt-3 mb-0 text-[#cfe3dc]">About ${mins} ${mins === 1 ? 'minute' : 'minutes'}, with captions. The full lesson is written out below.</p></div>`; $('[data-scene]').textContent = `Lesson ${w.n}`; $('[data-pic]').dataset.k = ''; $('[data-pic]').innerHTML = picture({ title: w.title, lines: scenes.flatMap(s => s.lines) }); clock(0); mark(-1); };
    const mmss = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
    const clock = ms => { $('[data-time]').textContent = `${mmss(ms / speed)} of ${mmss(total / speed)}`; $('[data-fill]').style.width = $('[data-knob]').style.left = ms / total * 100 + '%'; track.setAttribute('aria-valuenow', Math.round(ms / 1000)); track.setAttribute('aria-valuetext', `${mmss(ms / speed)}, ${partAt(ms)}`); now = ms; };
    const partAt = ms => { const s = scenes[starts.findLastIndex(t => t <= ms)] || scenes[0]; return s.name || s.title; };
    const times = () => parts.querySelectorAll('[data-from]').forEach((x, n) => { x.textContent = mmss(starts[n] / speed); });
    /* show which part is playing, and keep it in sight in the row without moving the page */
    const mark = n => { for (const b of parts.children) { const here = +b.dataset.go === n; if (here === b.hasAttribute('aria-current')) continue; b.toggleAttribute('aria-current', here); if (here) { b.setAttribute('aria-current', 'true'); parts.scrollLeft = b.offsetLeft - 12; } } };
    const say = t => { const x = host.lines.findLast(y => y.at <= t + .05) || host.lines[0], k = String(x.at); if (stage.firstChild?.dataset?.at !== k) stage.innerHTML = `<p data-at="${k}" class="m-0 max-w-[30ch] text-[clamp(21px,2.6vw,30px)] leading-[1.34] font-medium">${E(x.text)}</p>`; };
    /* the presenter: a short clip with its own sound. With reduced motion the still picture stays and only the voice plays */
    const meet = () => `<figure class="m-0 w-full sm:w-[min(340px,40vw)]"><img src="${E(host.src)}.webp" alt="${E(host.name)}, who presents this lesson" class="block aspect-4/3 w-full rounded-lg object-cover" ${still ? '' : 'hidden'}><video src="${E(host.src)}.mp4" poster="${E(host.src)}.webp" preload="auto" playsinline class="aspect-4/3 w-full rounded-lg object-cover" ${still ? 'hidden' : ''}></video><figcaption class="mt-2 text-[14.5px] text-[#b9d3ca]">${E(host.label)}</figcaption></figure>`;
    function present(n, at) {
      const me = run, next = () => { if (me === run && on && box.isConnected) from(n + 1); }; show(n); clip = $('[data-pic] video'); const v = clip; v.currentTime = at; say(at); clock(upto(n) + at * 1000);
      v.muted = !sound; v.playbackRate = speed; v.onended = next; v.onerror = next; v.ontimeupdate = () => { if (me === run) { say(v.currentTime); clock(upto(n) + v.currentTime * 1000); } };
      v.play().catch(() => { if (me !== run || !on) return; sound = false; v.muted = true; paint(); note('Your browser started this without sound. Press “Voice off” to hear it.'); v.play().catch(next); });
    }
    function show(n) {
      i = n; const l = lines[n], ms = long(l) / speed; $('[data-scene]').textContent = scenes[l.scene].title; clock(upto(n)); mark(l.scene);
      if (l.kind === 'host') say(0);
      else if (l.kind === 'code') stage.innerHTML = `<pre class="m-0! max-h-[290px]" tabindex="0"><code>${l.code.split('\n').map((c, j, a) => `<span class="codeline" style="animation-delay:${(j / a.length * ms * .8 / 1000).toFixed(2)}s">${E(c) || ' '}</span>`).join('')}</code></pre>`;
      else {
        const parts = l.text.split(' '), each = Math.min(.09, ms * .55 / parts.length / 1000), bold = new Set((l.terms || []).flatMap(t => t.split(' ')).map(t => t.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean));
        stage.innerHTML = `<p class="m-0 ${l.kind === 'title' ? 'max-w-[22ch] font-display text-[clamp(34px,6vw,64px)] leading-[1.05] font-bold tracking-tight' : 'max-w-[38ch] text-[clamp(21px,2.9vw,33px)] leading-[1.34] font-medium'} ${l.kind === 'point' ? 'border-l-6 pl-5' : ''}" style="border-color:var(--c)">${parts.map((t, j) => `<span class="pop" style="animation-delay:${(j * each).toFixed(2)}s${bold.has(t.replace(/[^\p{L}\p{N}]/gu, '')) ? ';color:var(--c)' : ''}">${E(t)}</span>`).join(' ')}</p>`;
      }
      const art = $('[data-pic]'), want = l.kind === 'code' ? '' : String(l.scene); if (art.dataset.k !== want) { art.dataset.k = want; art.innerHTML = l.kind === 'host' ? meet() : want ? picture(scenes[l.scene]) : ''; art.toggleAttribute('aria-hidden', l.kind !== 'host'); if (l.kind !== 'host') art.setAttribute('aria-hidden', 'true'); }
      const seen = [...new Set(lines.slice(0, n + 1).filter(y => y.scene === l.scene).flatMap(y => y.terms || []))].filter(t => t.length < 30).slice(-4);
      const row = $('[data-terms]'), key = seen.join('|'); if (row.dataset.k !== key) { row.dataset.k = key; row.innerHTML = seen.map(t => `<span class="pop rounded-md bg-white/12 px-3 py-1 text-[15px] font-medium">${E(t)}</span>`).join(''); }
    }
    const paint = () => { btn('play').textContent = on ? 'Pause' : i >= 0 ? 'Resume' : 'Play'; btn('sound').textContent = sound ? 'Voice on' : 'Voice off'; btn('sound').hidden = !tts && !host; box.firstChild.classList.toggle('held', !on); };
    const quiet = () => { run++; clearTimeout(timer); clearTimeout(wait); held = false; if (clip) { clip.pause(); clip = null; } if (tts) try { tts.stop(); } catch { /* nothing was speaking */ } };
    const end = () => { quiet(); on = false; i = -1; poster(); clock(total); btn('play').textContent = 'Play again'; $('[data-terms]').textContent = ''; $('[data-terms]').dataset.k = ''; box.dispatchEvent(new CustomEvent('watched')); };
    function silent(n) { const me = run; if (n >= lines.length) return end(); show(n); timer = setTimeout(() => { if (me === run && on && box.isConnected) silent(n + 1); }, long(lines[n]) / speed); }
    function from(n, at = 0) {
      quiet(); drag = null; startAt = 0; on = true; box.firstChild.classList.remove('scrub'); paint(); btn('play').textContent = 'Pause'; const me = run;
      if (lines[n]?.kind === 'host') return present(n, at);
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
      if (clip) { on = !on; if (on) clip.play(); else clip.pause(); return paint(); }
      if (on) { on = false; clearTimeout(timer); if (sound && tts) { held = true; tts.pause(); } else run++; paint(); return; }
      if (held && sound && tts) { held = false; on = true; tts.resume(); paint(); return; }
      from(Math.max(0, i), startAt);
    };
    const jump = s => from(lines.findIndex(l => l.scene === Math.min(scenes.length - 1, Math.max(0, s))));
    /* moving to any place: the captions follow the hand, and the film goes on from the start of that sentence (the presenter's clip from the exact second) */
    const peek = ms => {
      if (!drag) { drag = { play: on || i < 0 }; quiet(); on = false; box.firstChild.classList.add('scrub'); }
      ms = Math.min(total, Math.max(0, ms)); let n = 0; while (n < lines.length - 1 && upto(n + 1) <= ms) n++;
      if (n !== i || !stage.querySelector('.pop,.codeline,[data-at]')) show(n);
      startAt = 0; if (lines[n].kind === 'host') { startAt = Math.min(host.seconds - .3, (ms - upto(n)) / 1000); say(startAt); const v = $('[data-pic] video'); if (v) v.currentTime = startAt; }
      clock(ms);
    };
    const settle = () => { clearTimeout(wait); if (!drag) return; const { play } = drag; drag = null; if (play) return from(i, startAt); clock(upto(i) + startAt * 1000); paint(); };
    const tip = $('[data-tip]'), place = e => { const r = track.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left - 8) / (r.width - 16))) * total; };
    const hint = ms => { tip.hidden = false; tip.textContent = `${mmss(ms / speed)}  ${partAt(ms)}`; const w = track.clientWidth, half = tip.offsetWidth / 2; tip.style.left = Math.min(w - half * 2, Math.max(0, 8 + (w - 16) * ms / total - half)) + 'px'; };
    let down = false;
    track.onpointerdown = e => { if (e.button) return; down = true; track.setPointerCapture(e.pointerId); peek(place(e)); hint(place(e)); };
    track.onpointermove = e => { if (down) peek(place(e)); if (down || e.pointerType === 'mouse') hint(place(e)); };
    track.onpointerup = track.onpointercancel = e => { if (!down) return; down = false; if (e.pointerType !== 'mouse') tip.hidden = true; settle(); };
    track.onpointerleave = () => { if (!down) tip.hidden = true; };
    track.onkeydown = e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Math.max(0, i), d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], p = { PageDown: -1, PageUp: 1 }[e.key], inClip = lines[n].kind === 'host'; let to;
      if (d) { const t = now + d * 3000; to = inClip && t < upto(n + 1) ? t : i < 0 ? 0 : d < 0 && n && lines[n - 1].kind === 'host' ? upto(n) - 3000 : upto(Math.min(lines.length - 1, Math.max(0, n + d))); }
      else if (p) to = starts[Math.min(scenes.length - 1, Math.max(0, lines[n].scene + p))]; else if (e.key === 'Home') to = 0; else if (e.key === 'End') to = starts.at(-1); else return;
      e.preventDefault(); peek(to); clearTimeout(wait); wait = setTimeout(settle, 450); /* a held key makes one jump, so the voice starts once */
    };
    box.onclick = e => {
      const g = e.target.closest('[data-go]'), b = e.target.closest('[data-b]')?.dataset.b; if (g) return jump(+g.dataset.go);
      if (b === 'play') toggle(); if (b === 'back') jump(i < 0 ? 0 : i > lines.findIndex(l => l.scene === lines[i].scene) ? lines[i].scene : lines[i].scene - 1); if (b === 'on') { if (i >= 0 && lines[i].scene === scenes.length - 1) end(); else jump(i < 0 ? 0 : lines[i].scene + 1); }
      if (b === 'speed') { speed = { 1: 1.25, 1.25: 1.5, 1.5: .8, .8: 1 }[speed]; btn('speed').textContent = `Speed ${speed}×`; times(); if (clip) clip.playbackRate = speed; else if (on) { if (sound && tts?.setRate) { tts.setRate(speed); clock(upto(i)); } else from(i); } else { clock(i < 0 ? 0 : upto(i)); if (held) quiet(); } }
      if (b === 'sound') { sound = !sound; note(''); const was = on; if (clip) { clip.muted = !sound; paint(); } else if (was) from(i); else { quiet(); paint(); } }
    };
    live = { box, quiet }; times(); poster(); ready.then(t => { if (t && live?.box === box) { if (i < 0) sound = true; paint(); } });
    if (autoplay) { box.scrollIntoView({ block: 'center' }); Promise.race([ready, new Promise(r => setTimeout(r, 1200))]).then(() => { if (live?.box === box && !on) from(0); }); }
  }
  function stop() { live?.quiet(); live = null; }
  return { mount, stop };
})();
