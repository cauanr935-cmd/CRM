import type { Metadata } from 'next';
import { ListaEmpresas } from '@/features/empresas/lista';

export const metadata: Metadata = { title: 'Empresas' };

export default function PaginaEmpresas() {
  return <ListaEmpresas />;
}
