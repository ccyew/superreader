'use strict';
/* Newsletter sign-up on the public site: a form on the Newsletter page and under each issue. The address goes to Supabase, where visitors can add but never read.
   site/app.js draws the pages and is shared with the Claude page, which can't reach Supabase, so the form is added from here. */
{
const sb = supabase.createClient(SUPABASE.url, SUPABASE.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'newsletter' } });
const view = document.getElementById('view');
const form = () => {
  const s = document.createElement('section'); s.className = 'band'; s.id = 'signup';
  s.innerHTML = `<form class="signup"><h2>Get the newsletter by email</h2>
    <p>One idea, a few links and something to try, once a week. Emails haven’t started yet: join now and you’ll be on the list when they do.</p>
    <label for="signup-email">Email address</label>
    <div class="signup-row"><input id="signup-email" name="email" type="email" autocomplete="email" maxlength="254" required placeholder="you@example.com"><button class="btn" type="submit">Sign up</button></div>
    <p class="signup-trap" aria-hidden="true"><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></p>
    <p class="signup-note">We keep your address only to send this newsletter.</p>
    <p class="signup-say" role="status"></p></form>`;
  const f = s.firstElementChild, say = s.querySelector('.signup-say'), b = s.querySelector('button');
  f.onsubmit = async e => {
    e.preventDefault(); b.disabled = true; say.textContent = 'Signing you up…';
    let error = null;
    if (!f.website.value) try { ({ error } = await sb.rpc('newsletter_subscribe', { address: f.email.value })); } catch (x) { error = x; }   /* only a robot fills the hidden box */
    b.disabled = false;
    if (!error) { f.reset(); say.textContent = 'Thanks, your address is on the list.'; }
    else say.textContent = error.code === '23514' ? 'That address doesn’t look right. Please check it.' : 'That didn’t work, so you’re not signed up yet. Please try again later.';
  };
  return s;
};
const add = () => {
  const h = location.hash; if (view.querySelector('#signup') || !/^#(newsletter$|issue-)/.test(h)) return;
  const first = view.querySelector('section.band:not(.field)'); if (!first) return;
  h === '#newsletter' ? first.before(form()) : first.after(form());
};
new MutationObserver(add).observe(view, { childList: true }); add();
}
