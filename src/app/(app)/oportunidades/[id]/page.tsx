import type { Metadata } from 'next';
import { DetalheOportunidade } from '@/features/oportunidade/detalhe';

export const metadata: Metadata = { title: 'Oportunidade' };

export default async function PaginaOportunidade({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A chave zera o estado da tela ao trocar de oportunidade.
  return <DetalheOportunidade key={id} id={id} />;
}
