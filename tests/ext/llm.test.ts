import { describe, expect, it } from 'vitest';
import { parsePatch, pickModel } from '../../src/extension/shared/llm';

describe('parsePatch', () => {
  it('reads plain json', () => {
    expect(parsePatch('{"css":"a{text-decoration:underline}","explanation":"x"}').css).toBe('a{text-decoration:underline}');
  });
  it('reads json inside a code fence with prose around it', () => {
    const t = 'Here you go:\n```json\n{"css": ".chip { color: #000 }", "explanation": "darker"}\n```\nThanks';
    expect(parsePatch(t)).toEqual({ css: '.chip { color: #000 }', explanation: 'darker' });
  });
  it('falls back to a css code block', () => {
    expect(parsePatch('```css\n.x{fill:#123456}\n```').css).toBe('.x{fill:#123456}');
  });
  it('throws when there is no css', () => {
    expect(() => parsePatch('sorry, I cannot help')).toThrow();
    expect(() => parsePatch('{"css": ""}')).toThrow();
  });
});

describe('pickModel', () => {
  const ids = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro', 'gemini-3.0-flash-preview'];
  it('keeps the chosen model when the key can use it', () => {
    expect(pickModel(ids, 'gemini-2.5-pro', 'gemini')).toBe('gemini-2.5-pro');
  });
  it('picks the newest stable non-lite flash for gemini', () => {
    expect(pickModel(ids, 'gemini-9-flash', 'gemini')).toBe('gemini-2.5-flash');
  });
  it('falls back to a preview flash when no stable one exists', () => {
    expect(pickModel(['gemini-3.0-flash-preview', 'gemini-2.5-pro'], '', 'gemini')).toBe('gemini-3.0-flash-preview');
  });
  it('uses the first model for other providers', () => {
    expect(pickModel(['a', 'b'], 'zzz', 'openai')).toBe('a');
  });
});
