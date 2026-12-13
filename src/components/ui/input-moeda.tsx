'use client';

import { useState, type ComponentProps } from 'react';
import { formatBRL, parseBRL } from '@/domain/money';
import { Input } from './input';

export type InputMoedaProps = Omit<ComponentProps<typeof Input>, 'value' | 'defaultValue' | 'onChange' | 'type'> & {
  /** Centavos inteiros; `null` = vazio ou inválido. */
  value: number | null;
  onValueChange: (centavos: number | null) => void;
};

function ler(texto: string): number | null {
  try {
    return parseBRL(texto);
  } catch {
    return null;
  }
}

/** Campo de dinheiro: aceita "50000", "50.000,00" ou "R$ 1.234,56" e formata ao sair. */
export function InputMoeda({ value, onValueChange, onBlur, ...props }: InputMoedaProps) {
  const formatado = value === null ? '' : formatBRL(value);
  const [rascunho, setRascunho] = useState<string | null>(null);
  // O rascunho só vale enquanto concorda com o valor de fora (um reset do formulário o descarta).
  const texto = rascunho !== null && ler(rascunho) === value ? rascunho : formatado;

  return (
    <Input
      inputMode="decimal"
      placeholder="R$ 0,00"
      {...props}
      value={texto}
      onChange={(e) => {
        setRascunho(e.target.value);
        onValueChange(ler(e.target.value));
      }}
      onBlur={(e) => {
        // Texto inválido fica na tela para a pessoa corrigir.
        if (value !== null) setRascunho(null);
        onBlur?.(e);
      }}
    />
  );
}
