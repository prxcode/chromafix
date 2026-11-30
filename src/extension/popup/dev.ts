import type { Audit, Issue, Msg, PageState, PreviewResult } from '../shared/messages';
import { AI_PRESETS, endpointOrigin, GEMINI_DEFAULT_MODEL, generatePatch, getAi, listModels, pickModel, setAi, type AiPreset, type AiSettings } from '../shared/llm';

export interface DevContext {
  send: (msg: Msg) => Promise<PageState>;
  note: (text: string) => void;
  showError: (e: unknown) => void;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
let audit: Audit | null = null;
let ai: AiSettings;
let ctx: DevContext;

export async function initDev(c: DevContext): Promise<void> {
  ctx = c;
  ai = await getAi();
  const { dev } = await chrome.storage.sync.get('dev');
  setDev(!!dev);
  renderAi();

  $('dev-toggle').addEventListener('click', async () => {
    const on = $('dev-toggle').getAttribute('aria-pressed') !== 'true';
    setDev(on);
    await chrome.storage.sync.set({ dev: on });
  });

  $('audit').addEventListener('click', async () => {
    try {
      $('audit').textContent = 'Auditing…';
      const s = await ctx.send({ kind: 'AUDIT' });
      audit = s.audit;
      $<HTMLInputElement>('highlight').disabled = false;
      $<HTMLInputElement>('highlight').checked = true;
      await ctx.send({ kind: 'HIGHLIGHT', on: true });
      renderAudit();
    } catch (e) {
      ctx.showError(e);
    } finally {
      $('audit').textContent = 'Run audit again';
    }
  });

  $<HTMLInputElement>('highlight').addEventListener('change', (e) => {
    ctx.send({ kind: 'HIGHLIGHT', on: (e.target as HTMLInputElement).checked }).catch(ctx.showError);
  });
  $('copy-css').addEventListener('click', () => copy(audit?.css ?? '', 'CSS patch copied'));
  $('copy-md').addEventListener('click', () => copy(audit?.markdown ?? '', 'Markdown report copied'));
  $('issues').addEventListener('click', onIssueAction);

  // picking a provider fills in its url and a starting model
  $('ai-preset').addEventListener('change', () => {
    const p = presetOf($<HTMLSelectElement>('ai-preset').value);
    $<HTMLInputElement>('ai-base').value = p.baseUrl;
    $<HTMLInputElement>('ai-model').value = p.model;
    showPreset(p);
  });
  $('ai-save').addEventListener('click', async () => {
    const p = presetOf($<HTMLSelectElement>('ai-preset').value);
    const next: AiSettings = {
      preset: p.id,
      provider: p.provider,
      baseUrl: $<HTMLInputElement>('ai-base').value.trim(),
      model: $<HTMLInputElement>('ai-model').value.trim(),
      key: $<HTMLInputElement>('ai-key').value.trim(),
    };
    if (p.provider === 'openai' && !/^https?:\/\//.test(next.baseUrl)) return ctx.note('Add the server URL first');
    if (p.provider === 'gemini' && !next.key) return ctx.note('Paste your Gemini API key first');
    const btn = $<HTMLButtonElement>('ai-save');
    try {
      // ask for access to this one endpoint while we still have the click
      const granted = await chrome.permissions.request({ origins: [`${endpointOrigin(next)}/*`] });
      if (!granted) return ctx.note('Permission to reach the model server was not granted');
      btn.disabled = true;
      btn.textContent = 'Connecting…';
      // ask the provider which models this key can use and pick one
      let models: string[] = [];
      try {
        models = await listModels(next);
      } catch (e) {
        if (!next.model) throw e;
      }
      next.model = pickModel(models, next.model || (p.provider === 'gemini' ? GEMINI_DEFAULT_MODEL : ''), p.provider);
      if (!next.model) return ctx.note('No models found. Type a model id.');
      fillModels(models);
      $<HTMLInputElement>('ai-model').value = next.model;
      ai = next;
      await setAi(ai);
      ctx.note(models.length ? `Connected · ${models.length} models available · using ${next.model}` : `Saved · using ${next.model} (could not list models)`);
    } catch (e) {
      ctx.showError(e);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Connect';
    }
  });
}

function setDev(on: boolean): void {
  $('dev-toggle').setAttribute('aria-pressed', String(on));
  $('user-mode').hidden = on;
  $('dev-mode').hidden = !on;
  document.querySelector<HTMLElement>('.site')!.hidden = on;
}

// suggestions for the model box; the user can still type any id
function fillModels(ids: string[]): void {
  $('ai-models').innerHTML = ids.map((id) => `<option value="${esc(id)}"></option>`).join('');
}

function presetOf(id: string): AiPreset {
  return AI_PRESETS.find((p) => p.id === id) ?? AI_PRESETS[AI_PRESETS.length - 1];
}

function renderAi(): void {
  const sel = $<HTMLSelectElement>('ai-preset');
  sel.innerHTML = AI_PRESETS.map((p) => `<option value="${p.id}">${p.label}</option>`).join('');
  // settings saved before presets existed fall back to a matching preset
  const id = ai.preset || (ai.provider === 'gemini' ? 'gemini' : AI_PRESETS.find((p) => p.baseUrl && p.baseUrl === ai.baseUrl)?.id ?? 'custom');
  sel.value = id;
  $<HTMLInputElement>('ai-base').value = ai.baseUrl;
  $<HTMLInputElement>('ai-model').value = ai.model;
  $<HTMLInputElement>('ai-key').value = ai.key;
  showPreset(presetOf(id));
}

function showPreset(p: AiPreset): void {
  const local = p.id === 'ollama';
  $('ai-base').hidden = p.provider === 'gemini';
  (document.querySelector('label[for="ai-base"]') as HTMLElement).hidden = p.provider === 'gemini';
  $<HTMLInputElement>('ai-key').placeholder = local ? 'Not needed for local models' : 'Paste your key (stays in this browser)';
  $('ai-help').textContent = p.help;
}

function renderAudit(): void {
  if (!audit) return;
  $('audit-card').hidden = false;
  const names: Record<string, string> = { '1.4.1': 'colour only', '1.4.3': 'text contrast', '1.4.11': 'graphics contrast' };
  $('audit-counts').innerHTML = audit.issues.length
    ? Object.entries(audit.counts).map(([sc, n]) => `<div><span class="num">${n}</span><span class="cap">${sc} ${names[sc] ?? ''}</span></div>`).join('')
    : `<div><span class="num">0</span><span class="cap">issues found</span></div>`;
  $('audit-meta').textContent = `${audit.issues.length} issue${audit.issues.length === 1 ? '' : 's'} · ${audit.ms} ms · numbered on the page`;
  $('issues').innerHTML = audit.issues
    .map((i) => {
      const changed = i.suggested.join() !== i.colours.join();
      const sw = (hs: string[]) => `<span class="sw">${hs.map((h) => `<span style="background:${h}"></span>`).join('')}</span>`;
      return `<li data-id="${i.id}">
        <div class="t">${esc(i.title)}<span class="sc">WCAG ${i.sc}</span></div>
        <div class="d">${esc(i.detail)}</div>
        ${changed ? `<div class="swap">${sw(i.colours)}<span class="arrow">→</span>${sw(i.suggested)}</div>` : ''}
        <div class="acts">
          <button class="link" data-act="preview">Preview fix</button>
          <button class="link" data-act="copy">Copy CSS</button>
          <button class="link" data-act="ai">AI patch</button>
          <button class="link" data-act="undo">Undo preview</button>
        </div>
        <div class="out"></div>
      </li>`;
    })
    .join('');
}

async function onIssueAction(e: Event): Promise<void> {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
  const li = btn?.closest<HTMLLIElement>('li[data-id]');
  if (!btn || !li || !audit) return;
  const issue = audit.issues.find((i) => i.id === li.dataset.id)!;
  const out = li.querySelector<HTMLElement>('.out')!;
  try {
    switch (btn.dataset.act) {
      case 'copy':
        return copy(issue.css, 'CSS copied');
      case 'undo':
        await ctx.send({ kind: 'PREVIEW_CSS', css: null, issueId: issue.id });
        out.innerHTML = '';
        return;
      case 'preview': {
        const s = await ctx.send({ kind: 'PREVIEW_CSS', css: issue.css, issueId: issue.id });
        out.innerHTML = verdict(s.preview, 'Deterministic patch') + `<pre>${esc(issue.css)}</pre>`;
        return;
      }
      case 'ai':
        return aiPatch(issue, out, btn);
    }
  } catch (err) {
    ctx.showError(err);
  }
}

// generate, apply on the live page, measure; retry once with the failure reasons
async function aiPatch(issue: Issue, out: HTMLElement, btn: HTMLButtonElement): Promise<void> {
  if (ai.provider === 'gemini' && !ai.key) {
    ($('ai-box') as HTMLDetailsElement).open = true;
    return ctx.note('Add a Gemini API key first, or use a local model');
  }
  const ok = await chrome.permissions.contains({ origins: [`${endpointOrigin(ai)}/*`] });
  if (!ok) {
    ($('ai-box') as HTMLDetailsElement).open = true;
    return ctx.note('Press Save in AI code patches to allow the model server');
  }
  btn.disabled = true;
  let feedback: string[] | undefined;
  let last: { css: string; explanation: string; result: PreviewResult | null } | null = null;
  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      out.innerHTML = `<div class="verdict">Asking the model (try ${attempt})…</div>`;
      const patch = await generatePatch(ai, issue, feedback);
      const s = await ctx.send({ kind: 'PREVIEW_CSS', css: patch.css, issueId: issue.id });
      last = { ...patch, result: s.preview };
      if (s.preview?.pass) break;
      feedback = s.preview?.notes ?? ['verification failed'];
    }
    if (!last) return;
    const label = last.result?.pass ? 'AI patch' : 'AI patch, failed after 2 tries, do not ship';
    out.innerHTML = verdict(last.result, label) + (last.explanation ? `<div class="d">${esc(last.explanation)}</div>` : '') +
      `<pre>${esc(last.css)}</pre><button class="link" data-copy-ai>Copy AI patch</button>`;
    out.querySelector('[data-copy-ai]')!.addEventListener('click', () => copy(last!.css, 'AI patch copied'));
  } catch (e) {
    out.innerHTML = `<div class="verdict fail">${esc(e instanceof Error ? e.message : String(e))}</div>`;
  } finally {
    btn.disabled = false;
  }
}

function verdict(r: PreviewResult | null, label: string): string {
  if (!r) return `<div class="verdict fail">${label}: could not verify</div>`;
  const nums = r.worstAfter ? ` · worst ΔE00 ${r.worstBefore.toFixed(1)} → ${r.worstAfter.toFixed(1)}` : '';
  return `<div class="verdict ${r.pass ? 'pass' : 'fail'}">${r.pass ? '✓ Verified on this page' : '✕ Did not pass'} · ${esc(label)}${nums}</div>` +
    `<div class="d">${r.notes.map(esc).join(' · ')}</div>`;
}

async function copy(text: string, msg: string): Promise<void> {
  await navigator.clipboard.writeText(text);
  ctx.note(msg);
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
