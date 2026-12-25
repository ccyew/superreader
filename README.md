# SuperReader

A three-month AI course, from beginner to advanced: 13 weeks, 52 lessons, quizzes, projects, interactive labs, tutorials, technical deep dives, a reference and a newsletter.

The live site is a Claude page: https://claude.ai/artifact/YNVoEzQgDWiCz3Yzkjusjs. Who can open it is set in the page's Share menu.

## What is where

- `content/`: the course text, in Markdown. Edit this.
- `content/hardware/`: the special chapter "AI for hardware design", with its projects and the queue of ideas for the next ones. One project a day is added, with no end.
- `site/`: the finished site. `site/data/*.json` and `site/style.css` are generated.
- `src/tailwind.css`: the source of the styles.
- `tools/`: builds and checks the site.
- `agents/`: the briefs of the three subagents that research, review and test the material. `reports/` holds their findings.
- `UPDATE.md`: how the daily update works, and its rules.

## Look at it on your computer

    python3 -m http.server 8000 --directory site

Then open http://localhost:8000. The AI tutor works only on the Claude page. Progress is saved in your browser.

## Build and check

You need Node.js, and Python with numpy and scikit-learn.

    python3 tools/deep.py
    python3 tools/tutorials.py
    sh tools/hardware.sh && python3 tools/hardware.py
    node tools/build.mjs
    sh tools/css.sh
    node tools/check.cjs

The first three run the code samples (the hardware projects also need Icarus Verilog, Yosys and ngspice, which `tools/hardware.sh` installs on Ubuntu), and the last opens every page in a browser, so it needs Playwright.

## Credits

The maths font, STIX Two Math, is under the SIL Open Font License 1.1 (https://github.com/stipub/stixfonts). Its licence is in `site/fonts/OFL.txt`. The pictures and clips were made with Higgsfield.

## The public copy with Supabase

The Claude page can't reach other services, so a second copy of the site runs on Vercel and talks to the Supabase project "SuperReader". `tools/web.mjs` makes it in `dist/` from `site/` and `web/`; `vercel.json` tells Vercel how.

    npm install
    npm run build
    python3 -m http.server 8000 --directory dist

- `web/config.js`: the project's address and publishable key. Both may be public.
- `web/account.js`: Google sign-in, and progress saved in the `progress` table. It answers `site/app.js` in place of the Claude page's own database, so `app.js` is the same in both copies. The button shows only once Google is switched on in Supabase.
- `node tools/check-account.cjs`: tests all that in a browser, without touching the real project.
- `web/newsletter.js`: the newsletter's email sign-up. It adds addresses to the `newsletter_subscribers` table through the database function `newsletter_subscribe`. Visitors can't read the list, only the owner can, in the Supabase dashboard. No emails are sent yet: that needs an email service, confirmation emails and unsubscribe links first. `node tools/check-newsletter.cjs` tests the form.
- `supabase/migrations/`: every change to the database, in order. Nothing reaches the hosted project without the owner's go-ahead.
