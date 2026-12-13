import type { Metadata } from 'next';
import { NovaOportunidade } from '@/features/oportunidade/nova';

export const metadata: Metadata = { title: 'Nova oportunidade' };

export default function PaginaNovaOportunidade() {
  return <NovaOportunidade />;
}
