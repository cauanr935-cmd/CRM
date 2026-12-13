import { describe, expect, it } from 'vitest';
import { mesAtual, mesDe, parseMesPlanilha } from './datas';

describe('@etapa1 datas', () => {
  it('AC-1.6-d usa o fuso de São Paulo', () => {
    expect(mesDe(new Date('2027-04-01T02:00:00Z'))).toBe('2027-03');
    expect(mesAtual(new Date('2027-03-15T12:00:00-03:00'))).toBe('2027-03');
  });
  it.each([
    ['03/2027', '2027-03'], ['3/2027', '2027-03'], ['2027-03', '2027-03'], ['março/2027', '2027-03'],
    ['Março/2027', '2027-03'], ['marco 2027', '2027-03'], ['Mar/27', '2027-03'], ['dezembro de 2027', '2027-12'],
  ])('AC-1.6-e aceita %s', (entrada, saida) => expect(parseMesPlanilha(entrada)).toBe(saida));
  it.each(['13/2027', '2027/03', 'xyz/2027', '', '00/2027'])('AC-1.6-e rejeita "%s"', (t) => {
    expect(() => parseMesPlanilha(t)).toThrow();
  });
});
