import { build, context } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const watch = process.argv.includes('--watch');
const out = 'dist';

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// static files: manifest, icons, popup html/css
cpSync('public', out, { recursive: true, filter: (p) => !p.endsWith('.gitkeep') });
cpSync('src/extension/popup/popup.html', `${out}/popup.html`);
cpSync('src/extension/popup/popup.css', `${out}/popup.css`);

const options = {
  entryPoints: {
    content: 'src/extension/content/index.ts',
    popup: 'src/extension/popup/popup.ts',
    background: 'src/extension/background/index.ts',
    headless: 'src/extension/content/headless.ts',
  },
  outdir: out,
  bundle: true,
  format: 'iife',
  target: 'chrome110',
  sourcemap: watch ? 'inline' : false,
  logLevel: 'info',
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
