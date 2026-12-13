import { describe, expect, it } from 'vitest';
import { FASES } from './fases';

describe('@etapa0 RN-01', () => {
  it('tem 6 fases em ordem com as probabilidades do método', () => {
    expect(FASES.map((f) => f.ordem)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(FASES.map((f) => f.probabilidade)).toEqual([0, 10, 25, 50, 75, 90]);
  });
});
