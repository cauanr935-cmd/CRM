import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ceilDiv, formatBRL, parseBRL } from './money';

const normal = (s: string) => s.replace(/ /g, ' ');

describe('@etapa1 money', () => {
  it('AC-1.6-a formatBRL', () => {
    expect(normal(formatBRL(35300000))).toBe('R$ 353.000,00');
    expect(normal(formatBRL(-5))).toBe('-R$ 0,05');
  });
  it('AC-1.6-b parseBRL aceita os formatos da planilha', () => {
    expect(['R$ 1.234,56', '1234,56', '1.234', '1234.56'].map(parseBRL)).toEqual([123456, 123456, 123400, 123456]);
  });
  it.each(['abc', '-10', 'R$ -1,00', '', '1,234.56', '12.34,5', '99999999999999999'])('rejeita %s', (t) => {
    expect(() => parseBRL(t)).toThrow();
  });
  it('AC-1.6-c round-trip', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }), (x) => parseBRL(formatBRL(x)) === x),
      { numRuns: 1000 },
    );
  });
  it('ceilDiv inteiro', () => {
    expect([ceilDiv(0, 3), ceilDiv(6, 3), ceilDiv(7, 3), ceilDiv(2100, 70)]).toEqual([0, 2, 3, 30]);
    expect(() => ceilDiv(1, 0)).toThrow();
    expect(() => ceilDiv(1.5, 2)).toThrow();
    expect(() => formatBRL(1.5)).toThrow();
  });
});
