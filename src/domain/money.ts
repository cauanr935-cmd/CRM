/** Dinheiro é sempre inteiro em centavos (RN-07). */

function garantirInteiroSeguro(n: number): void {
  if (!Number.isSafeInteger(n)) throw new Error(`Valor deve ser um inteiro seguro: ${n}`);
}

export function formatBRL(centavos: number): string {
  garantirInteiroSeguro(centavos);
  const abs = Math.abs(centavos);
  const resto = abs % 100;
  const reais = String((abs - resto) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${centavos < 0 ? '-' : ''}R$ ${reais},${String(resto).padStart(2, '0')}`;
}

/** Soma de centavos que falha em vez de perder precisão (RN-07). */
export function somarCentavos(valores: number[]): number {
  return valores.reduce((soma, v) => {
    const total = soma + v;
    garantirInteiroSeguro(total);
    return total;
  }, 0);
}

/**
 * Vírgula é sempre decimal. Sem vírgula, ponto seguido de exatamente 3 dígitos é milhar;
 * caso contrário, é decimal. Negativos e texto inválido geram erro.
 */
export function parseBRL(texto: string): number {
  const limpo = texto.replace(/\s/g, '').replace(/^R\$/i, '');
  const invalido = new Error(`Valor monetário inválido: "${texto}"`);
  let reais: string;
  let fracao = '';
  if (limpo.includes(',')) {
    const m = /^(\d+|\d{1,3}(?:\.\d{3})+),(\d{1,2})$/.exec(limpo);
    if (!m) throw invalido;
    [, reais, fracao] = m;
  } else if (/^(\d+|\d{1,3}(?:\.\d{3})+)$/.test(limpo)) {
    reais = limpo;
  } else {
    const m = /^(\d+)\.(\d{1,2})$/.exec(limpo);
    if (!m) throw invalido;
    [, reais, fracao] = m;
  }
  const centavos = Number(reais.replace(/\./g, '')) * 100 + Number(fracao.padEnd(2, '0'));
  if (!Number.isSafeInteger(centavos)) throw invalido;
  return centavos;
}

/** Divisão inteira arredondada para cima, para inteiros com a >= 0 e b > 0 (RN-16). */
export function ceilDiv(a: number, b: number): number {
  garantirInteiroSeguro(a);
  garantirInteiroSeguro(b);
  if (a < 0 || b <= 0) throw new Error(`ceilDiv exige a >= 0 e b > 0: ${a}, ${b}`);
  const resto = a % b;
  return (a - resto) / b + (resto > 0 ? 1 : 0);
}
