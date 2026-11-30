import { beforeEach, describe, expect, it } from 'vitest';
import { getSite, setSite } from '../../src/extension/shared/storage';

// minimal in-memory chrome.storage.local
let store: Record<string, unknown> = {};
beforeEach(() => {
  store = {};
  (globalThis as unknown as { chrome: unknown }).chrome = {
    storage: {
      local: {
        get: async (k: string) => (k in store ? { [k]: structuredClone(store[k]) } : {}),
        set: async (o: Record<string, unknown>) => Object.assign(store, structuredClone(o)),
      },
    },
  };
});

describe('site memory', () => {
  it('clearing rules really clears them (regression: shared default object)', async () => {
    const site = await getSite('https://a.test');
    site.rules['#ff0000'] = '#0072b2';
    await setSite('https://a.test', site);
    await setSite('https://a.test', { ...site, rules: {} });
    expect((await getSite('https://a.test')).rules).toEqual({});
    expect((await getSite('https://b.test')).rules).toEqual({});
  });

  it('keeps sites separate and drops empty entries', async () => {
    await setSite('https://a.test', { auto: true, rules: {} });
    await setSite('https://b.test', { auto: false, rules: { '#111111': '#222222' } });
    expect(await getSite('https://a.test')).toEqual({ auto: true, rules: {} });
    expect((await getSite('https://b.test')).rules).toEqual({ '#111111': '#222222' });
    await setSite('https://a.test', { auto: false, rules: {} });
    expect(Object.keys(store.sites as object)).toEqual(['https://b.test']);
  });
});
