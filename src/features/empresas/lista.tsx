'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api-client';
import { useConsulta } from '@/lib/use-consulta';
import { DialogoEmpresa } from './formulario-empresa';

export function ListaEmpresas() {
  const router = useRouter();
  const toast = useToast();
  const [texto, setTexto] = useState('');
  const [filtro, setFiltro] = useState({ q: '', page: 1 });
  const [criando, setCriando] = useState(false);
  const { q, page } = filtro;

  // Espera a pessoa parar de digitar; uma busca nova volta para a primeira página.
  useEffect(() => {
    const espera = setTimeout(() => {
      const novo = texto.trim();
      setFiltro((atual) => (atual.q === novo ? atual : { q: novo, page: 1 }));
    }, 300);
    return () => clearTimeout(espera);
  }, [texto]);

  const consulta = useConsulta(['empresas', q, page], () => api.empresas.listar({ q: q || undefined, page }));
  const { dados } = consulta;
  const paginas = dados ? Math.max(1, Math.ceil(dados.total / dados.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        titulo="Empresas"
        descricao="Clientes e prospects do time, com seus contatos."
        acoes={
          <Button onClick={() => setCriando(true)}>
            <Plus aria-hidden className="size-4" />
            Nova empresa
          </Button>
        }
      />

      <div role="search" className="flex max-w-sm flex-col gap-1">
        <Label htmlFor="busca-empresa">Buscar por nome</Label>
        <Input id="busca-empresa" type="search" maxLength={200} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>

      {consulta.carregando ? (
        <LoadingState />
      ) : consulta.erro || !dados ? (
        <ErrorState erro={consulta.erro} onTentarNovamente={consulta.recarregar} />
      ) : dados.itens.length === 0 ? (
        <EmptyState
          titulo="Nenhuma empresa encontrada"
          descricao={q ? 'Tente outro nome ou cadastre uma nova empresa.' : 'Cadastre a primeira empresa.'}
        />
      ) : (
        <Table label="Empresas">
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Segmento</TableHead>
              <TableHead>Site</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dados.itens.map((e) => (
              <TableRow key={e.id} data-testid="linha-empresa">
                <th scope="row" className="px-3 py-2 text-left font-medium">
                  <Link href={`/empresas/${e.id}`} className="text-indigo-700 underline underline-offset-4">
                    {e.nome}
                  </Link>
                </th>
                <TableCell>{e.segmento ?? '—'}</TableCell>
                <TableCell className="break-all">{e.site ?? '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {dados && dados.total > 0 && (
        <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-3">
          <p data-testid="paginacao" className="text-sm text-slate-600">
            Página {dados.page} de {paginas} · {dados.total} {dados.total === 1 ? 'empresa' : 'empresas'}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setFiltro({ q, page: page - 1 })}>
              Anterior
            </Button>
            <Button variant="outline" size="sm" disabled={page >= paginas} onClick={() => setFiltro({ q, page: page + 1 })}>
              Próxima
            </Button>
          </div>
        </nav>
      )}

      <DialogoEmpresa
        open={criando}
        onOpenChange={setCriando}
        onSalvo={(empresa) => {
          toast({ titulo: 'Empresa criada', variante: 'sucesso' });
          router.push(`/empresas/${empresa.id}`);
        }}
      />
    </div>
  );
}
