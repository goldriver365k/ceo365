import { describe, expect, it } from 'vitest';
import { calculators } from '../src/data/catalog';
import { glossary } from '../src/data/glossary';

describe('용어설명', () => {
  it('용어는 겹치지 않고, 모두 자세한 풀이가 있으며, 관련 계산기가 실제로 있다', () => {
    expect(new Set(glossary.map((g) => g.t)).size).toBe(glossary.length);
    for (const g of glossary) {
      expect(g.m.length, g.t).toBeGreaterThan(20);
      if (g.c) expect(calculators.some((c) => c.slug === g.c), `${g.t} → ${g.c}`).toBe(true);
    }
  });
});
