import type { Metadata } from 'next';
import { CalculadoraMetaReversa } from '@/features/meta-reversa/calculadora';

export const metadata: Metadata = { title: 'Meta Reversa' };

export default function PaginaMetaReversa() {
  return <CalculadoraMetaReversa />;
}
