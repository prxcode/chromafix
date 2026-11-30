import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// usage: npm run audit -- <url or file> [--out report.md] [--css patch.css] [--max 0] [--json]
interface Issue {
  sc: string;
  title: string;
  detail: string;
  css: string;
}
interface Audit {
  issues: Issue[];
  counts: Record<string, number>;
  css: string;
  markdown: string;
  ms: number;
}

const ROOT = resolve(import.meta.dirname, '..');

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const target = process.argv.slice(2).find((a) => !a.startsWith('--') && process.argv[process.argv.indexOf(a) - 1]?.startsWith('--') !== true);
  if (!target) {
    console.error('usage: npm run audit -- <url or file> [--out report.md] [--css patch.css] [--max 0] [--json]');
    process.exit(2);
  }
  const bundle = resolve(ROOT, 'dist/headless.js');
  if (!existsSync(bundle)) throw new Error('dist/headless.js missing, run npm run build first');
  const url = /^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href;

  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addScriptTag({ path: bundle });
  const audit = (await page.evaluate(() => window.chromafixHeadless!.audit())) as Audit;
  await browser.close();

  const out = arg('--out');
  const css = arg('--css');
  if (out) writeFileSync(out, audit.markdown);
  if (css) writeFileSync(css, audit.css + '\n');

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ url, counts: audit.counts, issues: audit.issues.map(({ sc, title, detail }) => ({ sc, title, detail })) }, null, 2));
  } else {
    console.log(`ChromaFix audit · ${url} · ${audit.ms} ms`);
    if (!audit.issues.length) console.log('No colour accessibility issues found.');
    audit.issues.forEach((i, k) => console.log(`${String(k + 1).padStart(2)}. [WCAG ${i.sc}] ${i.title}\n    ${i.detail}`));
    if (out) console.log(`Report written to ${out}`);
    if (css) console.log(`CSS patch written to ${css}`);
  }

  // fail the ci job when there are more issues than allowed
  const max = Number(arg('--max') ?? 0);
  process.exit(audit.issues.length > max ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
