// mulberry32: tiny seeded prng so every run is reproducible
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

// stable seed from the input colours
export function hashSeed(parts: number[]): number {
  let h = 2166136261;
  for (const p of parts) {
    h ^= Math.round(p);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
