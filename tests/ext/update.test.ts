import { describe, expect, it } from 'vitest';
import { isNewer } from '../../src/extension/shared/update';

describe('isNewer', () => {
  it('compares dotted versions numerically', () => {
    expect(isNewer('1.10.0', '1.9.9')).toBe(true);
    expect(isNewer('v1.1.0', '1.0.0')).toBe(true);
    expect(isNewer('1.0.0', '1.0.0')).toBe(false);
    expect(isNewer('1.0', '1.0.1')).toBe(false);
    expect(isNewer('2.0.0', '10.0.0')).toBe(false);
  });
});
