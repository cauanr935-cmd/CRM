'use client';

import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { useToast } from '@/components/ui/toast';
import { useOwnerFiltro } from '@/features/shell/use-owner-filtro';
import { FormularioOportunidade } from './formulario';

export function NovaOportunidade() {
  const router = useRouter();
  const toast = useToast();
  const { href } = useOwnerFiltro();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageHeader titulo="Nova oportunidade" />
      <Card>
        <CardContent className="pt-4">
          <FormularioOportunidade
            onSalvo={(o) => {
              toast({ titulo: 'Oportunidade criada', variante: 'sucesso' });
              router.push(href(`/oportunidades/${o.id}`));
            }}
            onCancelar={() => router.push(href('/pipeline'))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
