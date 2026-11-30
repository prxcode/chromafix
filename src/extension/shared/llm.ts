import type { Issue } from './messages';

export type Provider = 'gemini' | 'openai';

export interface AiSettings {
  preset: string;
  provider: Provider;
  key: string;
  model: string;
  // only for openai-compatible servers (ollama, lm studio, openrouter, ...)
  baseUrl: string;
}

export interface AiPatch {
  css: string;
  explanation: string;
}

export interface AiPreset {
  id: string;
  label: string;
  provider: Provider;
  baseUrl: string;
  model: string;
  help: string;
}

// model ids change often: the help text says where to copy the current one
export const AI_PRESETS: AiPreset[] = [
  { id: 'gemini', label: 'Google Gemini (free tier)', provider: 'gemini', baseUrl: '', model: 'gemini-2.5-flash', help: 'Get a key at aistudio.google.com (it works for every Gemini model). Press Connect and a Flash model is picked for you.' },
  { id: 'nvidia', label: 'NVIDIA build (Nemotron)', provider: 'openai', baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/llama-3.3-nemotron-super-49b-v1', help: 'Free credits at build.nvidia.com. Open a model there and copy its exact model id if this one has changed.' },
  { id: 'groq', label: 'Groq (free tier)', provider: 'openai', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', help: 'Free key at console.groq.com. Very fast. Check the model list there if this id has changed.' },
  { id: 'openrouter', label: 'OpenRouter', provider: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: '', help: 'Key at openrouter.ai. Pick any model id; ids ending in :free cost nothing.' },
  { id: 'ollama', label: 'Ollama (local, works offline)', provider: 'openai', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5-coder:7b', help: 'No key. Install Ollama, then run: ollama pull qwen2.5-coder:7b. If you get 403, set OLLAMA_ORIGINS=chrome-extension://*' },
  { id: 'custom', label: 'Other OpenAI-compatible server', provider: 'openai', baseUrl: '', model: '', help: 'Any server with a /chat/completions endpoint.' },
];

export const DEFAULT_AI: AiSettings = {
  preset: 'ollama',
  provider: 'openai',
  key: '',
  model: 'qwen2.5-coder:7b',
  baseUrl: 'http://localhost:11434/v1',
};

export const GEMINI_DEFAULT_MODEL = 'gemini-2.5-flash';

// kept in local storage only, never synced and never in the repo
export async function getAi(): Promise<AiSettings> {
  const { ai } = await chrome.storage.local.get('ai');
  return { ...DEFAULT_AI, ...(ai ?? {}) };
}

export async function setAi(ai: AiSettings): Promise<void> {
  await chrome.storage.local.set({ ai });
}

export function endpointOrigin(ai: AiSettings): string {
  return ai.provider === 'gemini' ? 'https://generativelanguage.googleapis.com' : new URL(ai.baseUrl).origin;
}

const SYSTEM = [
  'You are a senior front-end accessibility engineer.',
  'You receive one WCAG colour issue found on a live web page, the HTML of the affected component, and colours that a deterministic optimiser already verified as distinguishable for protan, deutan and tritan vision while keeping contrast.',
  'Write a CSS patch a developer can paste into their stylesheet to fix the issue permanently.',
  'Rules: return JSON only, shaped {"css": string, "explanation": string}.',
  'Use the suggested colours unless the issue is about contrast, in which case use the suggested colour or darker/lighter.',
  'Also add a non-colour cue where it fits: underline for links, border-style or a ::after icon for form state, stroke-dasharray for chart lines, a ::before icon for status badges.',
  'Use selectors that match the given HTML. Prefer the selectors in the deterministic patch. Use !important only for inline or presentation-attribute colours.',
  'Keep the css under 40 lines. Explanation: at most 2 sentences.',
].join(' ');

function userPrompt(issue: Issue, feedback?: string[]): string {
  const body = {
    wcag: issue.sc,
    title: issue.title,
    detail: issue.detail,
    current_colours: issue.colours,
    suggested_colours: issue.suggested,
    deterministic_patch: issue.css,
    component_html: issue.snippet,
  };
  let text = `Issue:\n${JSON.stringify(body, null, 2)}`;
  if (feedback?.length) text += `\n\nYour previous patch was applied to the live page and failed verification:\n- ${feedback.join('\n- ')}\nReturn a corrected patch.`;
  return text;
}

export async function generatePatch(ai: AiSettings, issue: Issue, feedback?: string[]): Promise<AiPatch> {
  const prompt = userPrompt(issue, feedback);
  let text = '';
  if (ai.provider === 'gemini') {
    const model = ai.model || GEMINI_DEFAULT_MODEL;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': ai.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      }),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  } else {
    const res = await fetch(`${ai.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(ai.key ? { authorization: `Bearer ${ai.key}` } : {}) },
      body: JSON.stringify({
        model: ai.model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Model server ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    text = data?.choices?.[0]?.message?.content ?? '';
  }
  return parsePatch(text);
}

// models wrap json in prose or code fences; take the first object that parses
export function parsePatch(text: string): AiPatch {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidates = [text, fenced?.[1] ?? '', text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)];
  for (const c of candidates) {
    try {
      const d = JSON.parse(c.trim());
      if (typeof d.css === 'string' && d.css.trim()) return { css: d.css.trim(), explanation: String(d.explanation ?? '') };
    } catch {
      // try the next candidate
    }
  }
  const css = text.match(/```css\s*([\s\S]*?)```/)?.[1];
  if (css) return { css: css.trim(), explanation: '' };
  throw new Error('The model did not return a usable CSS patch');
}

// ask the provider which models this key can use
export async function listModels(ai: AiSettings): Promise<string[]> {
  if (ai.provider === 'gemini') {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': ai.key } });
    if (!res.ok) throw new Error(res.status === 400 || res.status === 403 ? 'Gemini rejected this key' : `Gemini ${res.status}`);
    const data = await res.json();
    return (data.models ?? [])
      .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m: { name: string }) => m.name.replace(/^models\//, ''))
      .filter((id: string) => id.startsWith('gemini') && !/embedding|tts|image|audio|live/.test(id));
  }
  const res = await fetch(`${ai.baseUrl.replace(/\/$/, '')}/models`, { headers: ai.key ? { authorization: `Bearer ${ai.key}` } : {} });
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'The server rejected this key' : `Model server ${res.status}`);
  const data = await res.json();
  return (data.data ?? data.models ?? []).map((m: { id?: string; name?: string }) => m.id ?? m.name ?? '').filter(Boolean);
}

// keep the chosen model if the key can use it, else the newest stable gemini flash, else the first one
export function pickModel(ids: string[], current: string, provider: Provider): string {
  if (current && ids.includes(current)) return current;
  if (provider === 'gemini') {
    const version = (id: string) => Number(id.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
    const flash = ids.filter((id) => /flash/.test(id) && !/lite|thinking/.test(id));
    const stable = flash.filter((id) => !/preview|exp/.test(id));
    const pool = stable.length ? stable : flash;
    if (pool.length) return [...pool].sort((a, b) => version(b) - version(a) || a.length - b.length)[0];
  }
  return ids[0] ?? current;
}
