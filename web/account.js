'use strict';
/* Accounts on the public site: Google sign-in, and progress saved in Supabase.
   site/app.js asks window.claude for a database and a user. The Claude page has the real one; here this file answers instead,
   so app.js is the same in both places. What only Claude can do (the tutor and the voice) is answered with null, which hides it. */
{
const KEY = 'superreader-v1', sb = supabase.createClient(SUPABASE.url, SUPABASE.key, { auth: { flowType: 'pkce' } });
const session = sb.auth.getSession().then(r => r.data.session).catch(() => null);
const fail = e => { if (e) throw e; };
/* The same rule as merge() in app.js: for each record, the newest change wins. So an old tab can't undo what another device saved. */
const newest = (a, b) => !a ? b : !b ? a : (b.t > a.t ? b : a);
function merge(a, b) {
  if (!b) return a;
  const o = { ...b, ...a, start: newest(a.start, b.start) };
  for (const k of ['weeks', 'miss', 'more']) { o[k] = {}; for (const id of new Set([...Object.keys(a[k] || {}), ...Object.keys(b[k] || {})])) o[k][id] = newest(a[k]?.[id], b[k]?.[id]); }
  return o;
}
async function read(id) { const { data, error } = await sb.from('progress').select('data').eq('user_id', id).maybeSingle(); fail(error); return data?.data; }
const doc = id => ({
  async get() { const d = await read(id); return { exists: !!d, data: () => d }; },
  async set(mine) { const { error } = await sb.from('progress').upsert({ user_id: id, data: merge(mine, await read(id)), updated_at: new Date().toISOString() }); fail(error); },
});
window.claude = { async use(name) {
  const s = await session; if (!s) return null;
  return name === 'user' ? { id: async () => s.user.id } : name === 'db' ? { doc: () => doc(s.user.id) } : null;
} };

/* The button. It appears only once Google sign-in is switched on in Supabase. */
(async () => {
  const s = await session, b = document.createElement('button'); b.type = 'button'; b.className = 'account';
  if (s) {
    b.textContent = 'Sign out'; b.title = 'Signed in as ' + (s.user.email || 'a reader');
    b.onclick = async () => {
      b.disabled = true;
      try { const mine = JSON.parse(localStorage.getItem(KEY)); if (mine) await doc(s.user.id).set(mine); }
      catch { b.disabled = false; b.textContent = 'Couldn’t save. Try again'; return; }
      await sb.auth.signOut({ scope: 'local' }); try { localStorage.removeItem(KEY); } catch { /* nothing kept here */ } location.reload();   /* the next person on this device starts clean */
    };
  } else {
    const on = await fetch(SUPABASE.url + '/auth/v1/settings', { headers: { apikey: SUPABASE.key } }).then(r => r.json()).then(j => j.external?.google).catch(() => false);
    if (!on) return;
    b.textContent = 'Sign in with Google';
    b.onclick = async () => {
      b.disabled = true; try { sessionStorage.setItem('superreader-back', location.hash); } catch { /* back to the home page then */ }
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } });
      if (error) { b.disabled = false; b.textContent = 'Sign-in failed. Try again'; }
    };
  }
  document.querySelector('.top .brand').after(b);
})();
/* After Google sends the reader back, return to the page they were on. */
session.then(s => { try { const h = sessionStorage.getItem('superreader-back'); sessionStorage.removeItem('superreader-back'); if (s && h && !location.hash) location.hash = h; } catch { /* stay here */ } });
}
