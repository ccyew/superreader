# SuperReader

A three-month AI course, from beginner to advanced: 13 weeks, 52 lessons, quizzes, projects, interactive labs, tutorials, technical deep dives, a reference and a newsletter.

The live site is a Claude page: https://claude.ai/artifact/YNVoEzQgDWiCz3Yzkjusjs. Who can open it is set in the page's Share menu.

## What is where

- `content/`: the course text, in Markdown. Edit this.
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
    node tools/build.mjs
    sh tools/css.sh
    node tools/check.cjs

The first two run the code samples, and the last opens every page in a browser, so it needs Playwright.

## Credits

The maths font, STIX Two Math, is under the SIL Open Font License 1.1 (https://github.com/stipub/stixfonts). Its licence is in `site/fonts/OFL.txt`. The pictures and clips were made with Higgsfield.
