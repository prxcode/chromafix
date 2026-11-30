import { describe, expect, it } from 'vitest';
import { parsePatch } from '../../src/extension/shared/llm';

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
