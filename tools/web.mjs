// Makes the public copy of the site in dist/, for Vercel. Usage: npm install && node tools/web.mjs
// It is site/ plus web/ and the Supabase library, without the presenter, whose clip shows the owner's face.
// The Claude page is published from site/ and doesn't use any of this, because it can't reach other services.
import { cpSync, rmSync, readdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
cpSync(join(root, 'site'), dist, { recursive: true, filter: f => !/^host-\d+\./.test(basename(f)) });
for (const f of readdirSync(join(dist, 'data')).filter(f => /^weeks-\d\.json$/.test(f))) {
  const p = join(dist, 'data', f), weeks = JSON.parse(readFileSync(p, 'utf8'));
  for (const w of weeks) delete w.host;
  writeFileSync(p, JSON.stringify(weeks));
}
cpSync(join(root, 'web'), dist, { recursive: true });
const page = join(dist, 'index.html'), html = readFileSync(page, 'utf8'), first = '<script src="labs.js"></script>';
if (!html.includes(first) || !html.includes('</head>')) throw Error('site/index.html changed: tools/web.mjs no longer knows where to add the account scripts');
writeFileSync(page, html.replace('</head>', '<link rel="stylesheet" href="account.css">\n<link rel="stylesheet" href="newsletter.css">\n</head>').replace(first, ['supabase', 'config', 'account'].map(f => `<script src="${f}.js"></script>`).join('\n') + '\n' + first).replace('</body>', '<script src="newsletter.js"></script>\n</body>'));
copyFileSync(join(root, 'node_modules/@supabase/supabase-js/dist/umd/supabase.js'), join(dist, 'supabase.js'));
console.log('Public copy written to dist/');
