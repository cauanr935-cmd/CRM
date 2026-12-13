import type { Metadata } from 'next';
import { DetalheEmpresa } from '@/features/empresas/detalhe';

export const metadata: Metadata = { title: 'Empresa' };

export default async function PaginaEmpresa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A chave zera o estado da tela ao trocar de empresa.
  return <DetalheEmpresa key={id} id={id} />;
}
