'use strict';
/* Interactive labs. Each one: { id, week, title, ask, mount(box) }. mount returns nothing and must stop its own timers when box leaves the page. */
window.Labs = (() => {
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const rand = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const normal = r => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28318 * r());
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const fmt = (n, d = 0) => n.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
  let ids = 0;
  /* ---- small building blocks, styled with Tailwind utilities ---- */
  const slider = (key, label, min, max, step, value) => `<label class="block text-[15px] font-medium"><span class="flex justify-between gap-3"><span>${label}</span><output class="font-semibold tabular-nums" data-out="${key}"></output></span><input class="range mt-1 w-full" type="range" data-in="${key}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
  const stat = (key, label) => `<div class="min-w-24 border-l-4 border-link pl-3"><div class="text-[14px] text-soft">${label}</div><div class="font-display text-2xl font-bold tabular-nums" data-out="${key}"></div></div>`;
  const button = (key, text, quiet) => `<button type="button" class="btn ${quiet ? 'quiet' : ''}" data-do="${key}">${text}</button>`;
  const frame = (picture, controls, stats = '') => `<div class="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"><div>${picture}</div><div class="grid gap-5">${controls}${stats ? `<div class="flex flex-wrap gap-x-6 gap-y-4">${stats}</div>` : ''}<p class="m-0 min-h-[3.2em] text-[15.5px]" data-out="say" role="status"></p></div></div>`;
  const kit = box => ({
    set: (k, v) => box.querySelectorAll(`[data-out="${k}"]`).forEach(e => { e.textContent = v; }),
    val: k => +box.querySelector(`[data-in="${k}"]`).value,
    on: fn => box.querySelectorAll('[data-in]').forEach(e => e.addEventListener('input', () => fn(e.dataset.in))),
    act: (k, fn) => box.querySelector(`[data-do="${k}"]`).addEventListener('click', fn),
    pic: box.querySelector('[data-pic]'),
  });
  /* runs fn every ms while the lab is on the page and fn returns true */
  const loop = (box, ms, fn) => { let t = setInterval(() => { if (!box.isConnected || !fn()) { clearInterval(t); t = 0; } }, ms); return () => { clearInterval(t); t = 0; }; };
  const svg = (w, h, name) => `<svg data-pic viewBox="0 0 ${w} ${h}" class="block h-auto w-full rounded-lg bg-panel" role="img" aria-label="${name}"></svg>`;

  const list = [
    { id: 'learning-rate', week: 10, title: 'Roll a ball downhill', ask: 'How large can the steps get before learning explodes?',
      mount(box) {
        box.innerHTML = frame(svg(560, 330, 'A curve of loss against the parameter w, with a ball showing each training step'),
          slider('lr', 'Learning rate', 0, 100, 1, 42) + `<div class="row">${button('play', 'Play')}${button('step', 'One step', 1)}${button('reset', 'Start again', 1)}</div>`, stat('n', 'Step') + stat('w', 'w') + stat('loss', 'Loss'));
        const k = kit(box), X = w => 30 + (w + 1) * 50, Y = l => 292 - Math.min(l, 260) * 1.02, L = w => (3 * w - 12) ** 2;
        const lr = () => 10 ** (-3 + k.val('lr') / 100 * 2.12); let w, trail, stop = () => {};
        let curve = ''; for (let v = -1; v <= 9.01; v += .1) if (L(v) <= 262) curve += `${curve ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(L(v)).toFixed(1)}`;
        const off = () => w < -1.2 || w > 9.2;
        const draw = () => {
          k.set('lr', lr().toPrecision(2)); k.set('n', trail.length - 1); k.set('w', Math.abs(w) > 999 ? 'huge' : fmt(w, 2)); k.set('loss', L(w) > 99999 ? 'huge' : fmt(L(w), 2));
          const seen = trail.filter(v => v > -1.2 && v < 9.2 && L(v) < 262);
          k.pic.innerHTML = `<line x1="24" x2="540" y1="292" y2="292" stroke="var(--line)"/><path d="${curve}" fill="none" stroke="var(--link)" stroke-width="2.5"/><line x1="${X(4)}" x2="${X(4)}" y1="292" y2="300" stroke="var(--soft)"/><text x="${X(4)}" y="317" text-anchor="middle" class="tick">best w = 4</text><text x="30" y="24" class="tick">Loss</text>`
            + `<polyline points="${seen.map(v => X(v) + ',' + Y(L(v))).join(' ')}" fill="none" stroke="var(--c2)" stroke-width="2" stroke-dasharray="3 5"/>` + seen.map(v => `<circle cx="${X(v)}" cy="${Y(L(v))}" r="4" fill="var(--c2)"/>`).join('')
            + (off() || L(w) >= 262 ? `<text x="280" y="60" text-anchor="middle" class="tick" style="font-weight:600">The ball has left the picture</text>` : `<circle cx="${X(w)}" cy="${Y(L(w))}" r="11" fill="var(--c2)" stroke="var(--panel)" stroke-width="2"/>`);
          k.set('say', off() ? 'Each step overshoots further than the last. In real training you would see the loss turn into “not a number”.' : L(w) < .01 ? `Arrived in ${trail.length - 1} steps. Can you find a faster rate?` : trail.length < 2 ? 'Press Play, then change the rate and try again.' : lr() < .004 ? 'Safe but slow. In real training, slow is expensive.' : lr() > .056 ? 'It jumps across the valley each time.' : 'Rolling steadily towards the bottom.');
        };
        const step = () => { w -= lr() * 6 * (3 * w - 12); trail.push(w); draw(); return !off() && L(w) > .001 && trail.length < 80; };
        const reset = () => { stop(); w = 0; trail = [w]; draw(); };
        k.on(reset); k.act('reset', reset); k.act('step', () => { stop(); step(); }); k.act('play', () => { if (off() || L(w) < .01) reset(); stop(); stop = loop(box, calm() ? 500 : 260, step); }); reset();
      } },
    { id: 'threshold', week: 13, title: 'Move the line', ask: 'A model scores 60 payments. Where would you draw the line between “fraud” and “fine”?',
      mount(box) {
        box.innerHTML = frame(svg(560, 250, 'Sixty payments placed by score, with a line that decides which are flagged'), slider('t', 'Flag anything above', 0, 1, .01, .5), stat('p', 'Precision') + stat('r', 'Recall') + stat('f', 'F1'))
          + `<p class="meta mt-3 mb-0">Simulated scores. Crosses are fraud, rings are fine payments. The upper row is fraud.</p>`;
        const k = kit(box), r = rand(12), pts = [...Array(60)].map((_, i) => { const bad = i < 15; return { bad, s: Math.min(.98, Math.max(.02, (bad ? .66 : .34) + normal(r) * .16)), j: r() }; }), X = s => 20 + s * 520;
        const draw = () => {
          const t = k.val('t'), hit = pts.filter(p => p.s > t), tp = hit.filter(p => p.bad).length, fp = hit.length - tp, fn = 15 - tp, pr = hit.length ? tp / hit.length : NaN, re = tp / 15;
          k.set('t', fmt(t, 2)); k.set('p', hit.length ? fmt(pr * 100) + '%' : 'none'); k.set('r', fmt(re * 100) + '%'); k.set('f', tp ? fmt(2 * pr * re / (pr + re), 2) : '0.00');
          k.pic.innerHTML = `<rect x="${X(t)}" y="16" width="${Math.max(0, 540 - X(t))}" height="190" fill="var(--c2)" opacity=".13"/><line x1="${X(t)}" x2="${X(t)}" y1="10" y2="212" stroke="var(--ink)" stroke-width="2"/>`
            + pts.map(p => { const x = X(p.s), y = p.bad ? 32 + p.j * 62 : 122 + p.j * 74, o = p.s > t ? 1 : .55; return p.bad ? `<path d="M${x - 5} ${y - 5}l10 10m0-10l-10 10" stroke="var(--c2)" stroke-width="3" stroke-linecap="round" opacity="${o}"/>` : `<circle cx="${x}" cy="${y}" r="5" fill="none" stroke="var(--c1)" stroke-width="2.5" opacity="${o}"/>`; }).join('')
            + `<text x="20" y="236" class="tick">Score 0: looks fine</text><text x="540" y="236" text-anchor="end" class="tick">Score 1: looks like fraud</text>`;
          k.set('say', !hit.length ? 'Nothing is flagged, so all 15 frauds get through.' : `${hit.length} flagged: ${tp} real, ${fp} false ${fp === 1 ? 'alarm' : 'alarms'}. ${fn ? `${fn} ${fn === 1 ? 'fraud slips' : 'frauds slip'} through.` : 'No fraud slips through.'}`);
        }; k.on(draw); draw();
      } },
    { id: 'k-means', week: 15, title: 'Watch groups form', ask: 'K-means repeats two small moves. Does it always end in the same place?',
      mount(box) {
        box.innerHTML = frame(svg(560, 340, 'Points on a plane with moving group centres'), slider('k', 'Number of groups, k', 2, 4, 1, 3) + `<div class="row">${button('play', 'Play')}${button('step', 'Next move', 1)}${button('reset', 'New centres', 1)}</div>`, stat('n', 'Move') + stat('sse', 'Average distance'))
          + `<p class="meta mt-3 mb-0">Simulated points. Each group has its own colour and shape. Large outlined marks are the centres.</p>`;
        const k = kit(box), r = rand(5), blobs = [[130, 90], [420, 110], [280, 255]], pts = blobs.flatMap(([x, y]) => [...Array(26)].map(() => ({ x: x + normal(r) * 44, y: y + normal(r) * 34, g: -1 }))), pickr = rand(Date.now());
        const shape = (g, x, y, s, extra) => g < 0 ? `<circle cx="${x}" cy="${y}" r="${s * .8}" fill="var(--soft)" opacity=".6"/>` : [`<circle cx="${x}" cy="${y}" r="${s}"`, `<rect x="${x - s}" y="${y - s}" width="${2 * s}" height="${2 * s}"`, `<path d="M${x} ${y - s * 1.2}L${x + s * 1.2} ${y + s}H${x - s * 1.2}Z"`, `<path d="M${x} ${y - s * 1.35}L${x + s * 1.35} ${y}L${x} ${y + s * 1.35}L${x - s * 1.35} ${y}Z"`][g] + ` fill="var(--c${g + 1})" ${extra || ''}/>`;
        let c, n, turn, stop = () => {}, settled; const D = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
        const draw = say => { k.set('k', k.val('k')); k.set('n', n); const a = pts.filter(p => p.g >= 0); k.set('sse', a.length ? fmt(a.reduce((s, p) => s + D(p, c[p.g]), 0) / a.length, 1) : 'not yet'); k.pic.innerHTML = pts.map(p => shape(p.g, p.x, p.y, 4.5)).join('') + c.map((p, g) => shape(g, p.x, p.y, 11, 'stroke="var(--ink)" stroke-width="3"')).join(''); k.set('say', say); };
        const step = () => {
          if (settled) return false; n++;
          if (turn = !turn) { let moved = 0; pts.forEach(p => { const g = c.reduce((b, q, i) => D(p, q) < D(p, c[b]) ? i : b, 0); if (g !== p.g) { p.g = g; moved++; } }); if (!moved) { settled = true; draw('Settled: no point wants to change group. Try new centres and see whether you end up here again.'); return false; } draw(`Each point joins its nearest centre. ${moved} changed group.`); }
          else { c.forEach((q, i) => { const m = pts.filter(p => p.g === i); if (m.length) { q.x = m.reduce((s, p) => s + p.x, 0) / m.length; q.y = m.reduce((s, p) => s + p.y, 0) / m.length; } }); draw('Each centre moves to the middle of its group.'); }
          return true;
        };
        const reset = () => { stop(); n = 0; turn = settled = false; pts.forEach(p => { p.g = -1; }); c = [...Array(k.val('k'))].map(() => { const p = pts[Math.floor(pickr() * pts.length)]; return { x: p.x + 1, y: p.y + 1 }; }); draw('Centres start on random points. Press Play.'); };
        k.on(reset); k.act('reset', reset); k.act('step', () => { stop(); step(); }); k.act('play', () => { if (settled) reset(); stop(); stop = loop(box, 750, step); }); reset();
      } },
    { id: 'image-filter', week: 20, title: 'Slide a filter over a picture', ask: 'Draw something. Which parts of it does the filter notice, and what happens when the picture moves?',
      mount(box) {
        const N = 16, M = N - 2, S = 20, F = { v: ['Vertical edges', [-1, 0, 1, -1, 0, 1, -1, 0, 1], 'Squares mark where ink begins, reading left to right. Rings mark where it ends. Flat areas cancel out to zero.'], h: ['Horizontal edges', [-1, -1, -1, 0, 0, 0, 1, 1, 1], 'Squares mark where ink begins, reading top to bottom. Rings mark where it ends. Upright lines hardly show.'], o: ['Outline', [-1, -1, -1, -1, 8, -1, -1, -1, -1], 'The middle counts 8 and each neighbour −1, so flat areas cancel out. Squares sit just inside the outline, rings just outside.'], b: ['Blur', Array(9).fill(.1), 'Each result mixes nine pixels in equal parts, so hard edges turn soft.'] };
        const P = { box: ['Box', (r, c) => r > 3 && r < 12 && c > 2 && c < 10], t: ['Letter T', (r, c) => (r > 2 && r < 6 && c > 2 && c < 12) || (r > 5 && r < 13 && c > 5 && c < 9)], hill: ['Slope', (r, c) => r < 13 && r > 2 && c > 1 && c < r], none: ['Blank', () => false] };
        const pills = (key, o) => `<div class="flex flex-wrap gap-2">${Object.entries(o).map(([id, [t]]) => `<button type="button" class="pill" data-${key}="${id}">${t}</button>`).join('')}</div>`;
        const panel = (key, size, label, name, extra) => `<figure class="m-0"><figcaption class="mb-1 text-[15px] font-medium">${label}</figcaption><svg data-${key} viewBox="0 0 ${size * S} ${size * S}" class="block h-auto w-full rounded-lg bg-panel" aria-label="${name}" ${extra}></svg></figure>`;
        box.innerHTML = frame(`<div class="grid items-start gap-5 sm:grid-cols-2">${panel('src', N, 'Picture: draw here', 'Picture of 16 by 16 pixels. Arrow keys move the window, Space paints the middle pixel.', 'role="group" tabindex="0" style="touch-action:pan-y;cursor:crosshair"')}${panel('res', M, 'What the filter finds', 'Result of 14 by 14 values', 'role="img"')}</div><div class="row mt-5">${button('play', 'Slide the filter')}${button('move', 'Move picture right', 1)}</div>`,
          `<div><p class="mb-2 text-[15px] font-medium">Picture</p>${pills('p', P)}</div><div><p class="mb-2 text-[15px] font-medium">Filter</p>${pills('f', F)}</div><div class="grid max-w-60 grid-cols-3 gap-2" role="group" aria-label="The nine numbers of the filter">${[...Array(9)].map((_, i) => `<input data-in="${i}" type="number" min="-9" max="9" step="any" aria-label="Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}" class="min-h-11 w-full rounded-md border-2 border-line bg-bg px-1 text-center text-ink tabular-nums">`).join('')}</div>`, stat('sum', 'Total in the window') + stat('top', 'Strongest'))
          + `<p class="meta mt-3 mb-0">Ink counts as 1 and paper as 0. Each result is nine pixels times nine filter numbers, added up. Change any number to make your own filter. A picture that moves off the right side comes back on the left.</p>`;
        const k = kit(box), src = box.querySelector('[data-src]'), res = box.querySelector('[data-res]'), sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), Math.abs(v % 1) > .001 ? 1 : 0);
        let px, pic = 'box', fil = 'v', at = [4, 2], upto = M * M, stop = () => {}, pen = null;
        const total = (w, r, c) => { let s = 0; for (let i = 0; i < 9; i++) s += w[i] * px[(r + Math.floor(i / 3)) * N + c + i % 3]; return Math.abs(s) < 1e-9 ? 0 : s; };
        const draw = say => {
          const w = [...Array(9)].map((_, i) => Math.max(-9, Math.min(9, k.val(i) || 0))), out = [...Array(M * M)].map((_, i) => total(w, Math.floor(i / M), i % M)), top = out.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a, 0), [r, c] = at;
          src.innerHTML = px.map((v, i) => `<rect x="${i % N * S + .5}" y="${Math.floor(i / N) * S + .5}" width="${S - 1}" height="${S - 1}" fill="${v ? 'var(--ink)' : 'var(--tint)'}"/>`).join('') + `<rect x="${c * S}" y="${r * S}" width="${3 * S}" height="${3 * S}" fill="var(--c4)" fill-opacity=".22" stroke="var(--c4)" stroke-width="4"/>`;
          res.innerHTML = out.map((v, i) => { const x = i % M * S, y = Math.floor(i / M) * S, a = top ? Math.abs(v / top) : 0; return i >= upto || a < .01 ? `<circle cx="${x + S / 2}" cy="${y + S / 2}" r="1.5" fill="var(--soft)" opacity=".6"/>` : v > 0 ? `<rect x="${x + 1}" y="${y + 1}" width="${S - 2}" height="${S - 2}" fill="var(--c2)" opacity="${(.15 + a * .85).toFixed(2)}"/>` : `<circle cx="${x + S / 2}" cy="${y + S / 2}" r="${S / 2 - 3}" fill="none" stroke="var(--c1)" stroke-width="4" opacity="${(.15 + a * .85).toFixed(2)}"/>`; }).join('') + `<rect x="${c * S + 1}" y="${r * S + 1}" width="${S - 2}" height="${S - 2}" fill="none" stroke="var(--c4)" stroke-width="4"/>`;
          box.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === fil)); box.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === pic));
          k.set('sum', sign(out[r * M + c])); k.set('top', sign(top));
          if (say !== null) k.set('say', say || (!top ? 'No response anywhere. Draw something, or change the filter.' : fil ? F[fil][2] : 'Your own filter. In a real network, training chooses these numbers.'));
        };
        const all = () => { stop(); upto = M * M; }, look = (r, c) => { at = [Math.max(0, Math.min(M - 1, r)), Math.max(0, Math.min(M - 1, c))]; };
        const cell = (e, el, n) => { const b = el.getBoundingClientRect(), f = v => Math.max(0, Math.min(n - 1, Math.floor(v * n))); return [f((e.clientY - b.top) / b.height), f((e.clientX - b.left) / b.width)]; };
        const paint = (r, c, v) => { px[r * N + c] = v; pic = ''; look(r - 1, c - 1); draw(); };
        src.addEventListener('pointerdown', e => { all(); const [r, c] = cell(e, src, N); pen = 1 - px[r * N + c]; src.setPointerCapture(e.pointerId); paint(r, c, pen); });
        src.addEventListener('pointermove', e => { if (pen !== null) paint(...cell(e, src, N), pen); });
        ['pointerup', 'pointercancel'].forEach(t => src.addEventListener(t, () => { pen = null; }));
        src.addEventListener('keydown', e => { const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key], [r, c] = at; if (!d && e.key !== ' ') return; e.preventDefault(); all(); if (d) { look(r + d[0], c + d[1]); draw(`Row ${at[0] + 1}, column ${at[1] + 1} of the result.`); } else paint(r + 1, c + 1, 1 - px[(r + 1) * N + c + 1]); });
        res.addEventListener('click', e => { all(); look(...cell(e, res, M)); draw(); });
        const setPic = id => { pic = id; px = [...Array(N * N)].map((_, i) => +P[id][1](Math.floor(i / N), i % N)); }, setFil = id => { fil = id; F[id][1].forEach((v, i) => { box.querySelector(`[data-in="${i}"]`).value = v; }); };
        box.addEventListener('click', e => { const b = e.target.closest('[data-p],[data-f]'); if (!b) return; all(); if (b.dataset.p) setPic(b.dataset.p); else setFil(b.dataset.f); draw(); });
        k.on(() => { all(); fil = ''; draw(); });
        k.act('move', () => { all(); px = px.map((_, i) => px[i - i % N + (i % N + N - 1) % N]); draw(px.some(v => v) ? 'The picture moved one step right, and the result moved with it. The same filter finds the same pattern in a new place.' : 'There is nothing to move yet. Draw something first.'); });
        k.act('play', () => { stop(); upto = 0; k.set('say', 'The window visits every place in turn, using the same nine numbers each time.'); const jump = calm() ? M : 1; stop = loop(box, calm() ? 350 : 35, () => { upto += jump; const i = Math.min(upto, M * M) - 1; at = [Math.floor(i / M), i % M]; const end = upto >= M * M; draw(end ? '' : null); return !end; }); });
        setPic('box'); setFil('v'); draw();
      } },
    { id: 'attention', week: 22, title: 'What does “it” look at?', ask: 'Choose a word and see where its attention goes. Then hide the future.',
      mount(box) {
        const W = ['The', 'trophy', "didn't", 'fit', 'in', 'the', 'case', 'because', 'it', 'was', 'too', 'big'];
        /* hand-made features: thing, size, action, glue */
        const K = [[0, 0, 0, 1], [2, 1.2, 0, 0], [0, 0, 1, .6], [0, .8, 1.6, 0], [0, 0, 0, 1], [0, 0, 0, 1], [2, .5, 0, 0], [0, 0, .3, 1.2], [1, 0, 0, .4], [0, 0, .8, .6], [0, .9, 0, .5], [.2, 2, 0, 0]];
        const Q = K.map(v => v.slice()); Q[8] = [1.7, 1.1, 0, 0]; Q[11] = [1.4, 1, 0, 0]; Q[3] = [1.3, .3, .5, 0]; Q[9] = [1.2, .2, .4, 0];
        box.innerHTML = `<div class="grid gap-5"><div class="flex flex-wrap gap-x-1 gap-y-7 rounded-lg bg-panel px-4 pt-6 pb-12" data-words></div><label class="flex cursor-pointer items-center gap-3 font-medium"><input type="checkbox" class="size-5 accent-link" data-mask checked>Hide the future, as a language model must</label><p class="m-0" data-out="say" role="status"></p><p class="meta m-0">The numbers come from small hand-made vectors, to show the idea. In a real model they are learned.</p></div>`;
        const k = kit(box), area = box.querySelector('[data-words]'), mask = box.querySelector('[data-mask]'); let at = 8;
        area.innerHTML = W.map((w, i) => `<button type="button" data-w="${i}" class="word relative min-h-11 cursor-pointer rounded-md border-2 border-transparent bg-transparent px-2.5 text-lg text-ink"><span class="glow absolute inset-0 rounded bg-c2 transition-opacity duration-500" aria-hidden="true"></span><span class="relative">${E(w)}</span><span class="pct absolute top-full left-0 w-full pt-1 text-center text-[14px] text-soft tabular-nums"></span></button>`).join('');
        const draw = () => {
          const s = W.map((_, j) => mask.checked && j > at ? -1e9 : Q[at].reduce((t, q, d) => t + q * K[j][d], 0) * .9), m = Math.max(...s), e = s.map(x => Math.exp(x - m)), z = e.reduce((a, b) => a + b), p = e.map(x => x / z);
          area.querySelectorAll('.word').forEach((b, j) => { const cut = mask.checked && j > at; b.querySelector('.glow').style.opacity = p[j] * .85; b.querySelector('.pct').textContent = cut ? 'hidden' : fmt(p[j] * 100) + '%'; b.style.borderColor = j === at ? 'var(--ink)' : 'transparent'; b.setAttribute('aria-pressed', j === at); b.style.opacity = cut ? .5 : 1; });
          const top = p.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, 2); k.set('say', `“${W[at]}” looks most at “${W[top[0][1]]}” (${fmt(top[0][0] * 100)}%)${top[1][0] > .01 ? ` and “${W[top[1][1]]}” (${fmt(top[1][0] * 100)}%)` : ''}. The weights always add up to 100%.`);
        };
        area.addEventListener('click', e => { const b = e.target.closest('.word'); if (b) { at = +b.dataset.w; draw(); } }); mask.addEventListener('change', draw); draw();
      } },
    { id: 'temperature', week: 23, title: 'Turn up the temperature', ask: '“The cat sat on the …” What comes next, and how adventurous should the choice be?',
      mount(box) {
        const T = [['mat', 4.2], ['sofa', 3.4], ['floor', 3.1], ['chair', 2.8], ['roof', 2], ['keyboard', 1.4], ['moon', .2], ['idea', -1]];
        box.innerHTML = frame('<div class="grid gap-2 rounded-lg bg-panel p-4" data-bars></div>', slider('t', 'Temperature', .1, 2, .1, 1) + `<div class="row">${button('one', 'Pick one')}${button('many', 'Pick 20', 1)}</div>`) + `<p class="meta mt-3 mb-0">Example scores for eight words. A real model scores every token it knows.</p>`;
        const k = kit(box), bars = box.querySelector('[data-bars]'); let p, tally = T.map(() => 0);
        bars.innerHTML = T.map(([w]) => `<div class="grid grid-cols-[80px_1fr_52px] items-center gap-3 text-[15.5px]"><span>${w}</span><span class="h-5"><i class="block h-full min-w-0.5 rounded-r bg-c1 transition-[width] duration-300"></i></span><span class="text-right tabular-nums"></span></div>`).join('');
        const draw = () => { const t = k.val('t'), e = T.map(([, s]) => Math.exp((s - 4.2) / t)), z = e.reduce((a, b) => a + b); p = e.map(x => x / z); k.set('t', fmt(t, 1)); [...bars.children].forEach((r, i) => { r.children[1].firstChild.style.width = p[i] * 100 + '%'; r.children[2].textContent = p[i] < .001 ? '<0.1%' : fmt(p[i] * 100, 1) + '%'; }); };
        const pick = () => { let r = Math.random(), i = 0; while (i < T.length - 1 && (r -= p[i]) > 0) i++; return i; };
        k.on(() => { tally.fill(0); draw(); const t = k.val('t'); k.set('say', t < .4 ? 'Nearly always the same word: steady, and a little dull.' : t > 1.5 ? 'Unlikely words get a real chance: varied, and less reliable.' : 'A mix of likely words with some variety.'); });
        k.act('one', () => { k.set('say', `The cat sat on the ${T[pick()][0]}.`); });
        k.act('many', () => { tally.fill(0); for (let i = 0; i < 20; i++) tally[pick()]++; k.set('say', 'Twenty picks: ' + T.map(([w], i) => [w, tally[i]]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ') + '.'); });
        draw(); k.set('say', 'Move the slider, then pick some words.');
      } },
    { id: 'agent-errors', week: 31, title: 'Send out 100 agents', ask: 'Each step usually works. How many agents reach the end?',
      mount(box) {
        box.innerHTML = frame(svg(560, 300, 'One hundred dots. Agents that fail drop out as the steps go by'), slider('p', 'Chance that a step works', 80, 100, .5, 95) + slider('n', 'Steps in the task', 1, 50, 1, 20) + `<div>${button('go', 'Send them')}</div>`, stat('left', 'Still going') + stat('want', 'Expected'));
        const k = kit(box); let state, at, stop = () => {};
        const draw = () => { k.set('p', fmt(k.val('p'), 1) + '%'); k.set('n', k.val('n')); k.set('want', fmt(100 * (k.val('p') / 100) ** k.val('n')) + ' of 100'); k.set('left', state.filter(s => !s).length); k.pic.innerHTML = state.map((s, i) => { const x = 28 + i % 20 * 26.5, y = 34 + Math.floor(i / 20) * 52; return s ? `<path d="M${x - 6} ${y - 6}l12 12m0-12l-12 12" stroke="var(--c2)" stroke-width="2.5" stroke-linecap="round" opacity=".75"/><text x="${x}" y="${y + 23}" text-anchor="middle" class="tick tiny" style="font-size:12px">${s}</text>` : `<circle cx="${x}" cy="${y}" r="9" fill="var(--c1)"/>`; }).join(''); };
        const reset = () => { stop(); at = 0; state = Array(100).fill(0); draw(); k.set('say', 'Each dot is an agent. A cross shows the step where it failed.'); };
        const step = () => { at++; state = state.map(s => s || (Math.random() * 100 < k.val('p') ? 0 : at)); draw(); const n = k.val('n'), end = at >= n; k.set('say', end ? `${state.filter(s => !s).length} of 100 finished all ${n} steps. Checks that catch and repair a mistake raise the chance per step, and that is what helps most.` : `Step ${at} of ${n}`); return !end; };
        k.on(reset); k.act('go', () => { reset(); stop = loop(box, calm() ? 60 : 160, step); }); reset();
      } },
    { id: 'cost', week: 35, title: 'Where does the bill come from?', ask: 'Change the shape of your requests and see which change saves the most.',
      mount(box) {
        const num = (key, label, v) => `<label class="text-[15px] font-medium">${label}<input data-in="${key}" type="number" min="0" step="0.1" value="${v}" class="mt-1 block min-h-11 w-full rounded-md border-2 border-line bg-bg px-3 text-ink"></label>`;
        box.innerHTML = `<div class="grid gap-x-10 gap-y-6 lg:grid-cols-2"><div class="grid content-start gap-4">${slider('calls', 'Requests per day', 100, 20000, 100, 2000)}${slider('inp', 'Input tokens per request', 500, 50000, 500, 8000)}${slider('hit', 'Input read from the cache', 0, 95, 5, 0)}${slider('out', 'Output tokens per request', 50, 4000, 50, 600)}<div class="grid grid-cols-2 gap-3">${num('pi', '$ per million in', 3)}${num('po', '$ per million out', 15)}</div></div><div><p class="meta m-0">Cost for 30 days</p><p class="m-0 mb-4 font-display text-5xl font-bold tabular-nums" data-out="sum"></p><div class="grid gap-3" data-bars></div><p class="mt-5 mb-0 min-h-[3.2em]" data-out="say" role="status"></p></div></div><p class="meta mt-3 mb-0">Example prices: put in your provider’s own. Cached input is counted at a tenth of the input price, which is common but not universal. Writing to a cache can cost extra and is left out.</p>`;
        const k = kit(box), bars = box.querySelector('[data-bars]'), money = v => '$' + (v < 100 ? fmt(v, 2) : fmt(v));
        bars.innerHTML = ['New input', 'Cached input', 'Output'].map((t, i) => `<div><div class="flex justify-between"><span>${t}</span><span class="tabular-nums" data-v></span></div><div class="mt-1 h-4"><i class="block h-full min-w-0.5 rounded-r transition-[width] duration-300 ${['bg-c1', 'bg-c3', 'bg-c2'][i]}"></i></div></div>`).join('');
        const draw = () => {
          const v = key => k.val(key) || 0, m = v('calls') * 30 / 1e6, h = v('hit') / 100, parts = [m * v('inp') * (1 - h) * v('pi'), m * v('inp') * h * v('pi') * .1, m * v('out') * v('po')], sum = parts.reduce((a, b) => a + b);
          k.set('calls', fmt(v('calls'))); k.set('inp', fmt(v('inp'))); k.set('hit', v('hit') + '%'); k.set('out', fmt(v('out'))); k.set('sum', money(sum));
          [...bars.children].forEach((r, i) => { r.querySelector('[data-v]').textContent = money(parts[i]); r.querySelector('i').style.width = (sum ? parts[i] / sum * 100 : 0) + '%'; });
          const cache = m * v('inp') * Math.max(0, .9 - h) * v('pi') * .9, half = parts[2] / 2; k.set('say', cache < 1 && half < 1 ? 'There is little left to save here.' : cache > half ? `Best next move: reuse the start of your prompt. Caching 90% of the input would save about ${money(cache)}.` : `Best next move: ask for less. Halving the output would save about ${money(half)}.`);
        }; k.on(draw); draw();
      } },
    { id: 'model-memory', week: 41, title: 'Will it fit on my machine?', ask: 'Pick a model size and see how far you must shrink it.',
      mount(box) {
        box.innerHTML = `<div class="grid gap-6">${slider('b', 'Model size, in billions of parameters', 1, 120, 1, 14)}${slider('m', 'Memory on your machine', 4, 128, 4, 16)}<div class="grid gap-4 rounded-lg bg-panel p-4" data-bars></div><p class="m-0" data-out="say" role="status"></p><p class="meta m-0">Weights plus a rough 20% allowance, as in the lesson. A long context needs more, and your system needs some memory too.</p></div>`;
        const k = kit(box), bars = box.querySelector('[data-bars]'), B = [[16, 'full half-precision'], [8, 'hard to notice'], [4, 'small loss for most uses'], [2, 'large loss']];
        bars.innerHTML = B.map(([b, t]) => `<div><div class="flex flex-wrap justify-between gap-x-4"><span><strong>${b} bits</strong>, ${t}</span><span class="font-medium tabular-nums" data-v></span></div><div class="relative mt-1 h-5"><i class="block h-full rounded-r transition-[width] duration-300"></i><b class="absolute -top-1 -bottom-1 w-0.5 bg-ink transition-[left] duration-300"></b></div></div>`).join('');
        const draw = () => {
          const m = k.val('m'), b = k.val('b'), need = B.map(([x]) => b * x / 8 * 1.2), max = Math.max(need[0], m) * 1.02; k.set('b', b); k.set('m', m + ' GB');
          [...bars.children].forEach((r, i) => { const ok = need[i] <= m; r.querySelector('[data-v]').textContent = `${fmt(need[i], 1)} GB, ${ok ? 'fits' : 'too big'}`; const f = r.querySelector('i'); f.style.width = need[i] / max * 100 + '%'; f.style.background = ok ? 'var(--c1)' : 'var(--c2)'; r.querySelector('b').style.left = m / max * 100 + '%'; });
          const i = need.findIndex(x => x <= m); k.set('say', i < 0 ? 'Not even 2 bits fits. Choose a smaller model.' : i === 3 ? 'Only 2 bits fits, and that hurts quality. A smaller model at 4 bits is usually the better choice.' : `Start with ${B[i][0]} bits. The upright line marks your ${m} GB.`);
        }; k.on(draw); draw();
      } },
  ];
  const card = (lab, link) => `<article class="lab rounded-xl border-2 border-line bg-tint p-5 sm:p-7" id="lab-${lab.id}"><h3 class="m-0 text-2xl">${lab.title}</h3><p class="mt-1 mb-5">${lab.ask}${link ? ` <a href="#lesson-${lab.week}">Learn this in lesson ${lab.week}</a>` : ''}</p><div data-lab="${lab.id}"></div></article>`;
  const mountAll = root => root.querySelectorAll('[data-lab]:empty').forEach(b => list.find(l => l.id === b.dataset.lab).mount(b));
  return { list, card, mountAll, forWeek: n => list.filter(l => l.week === n) };
})();
