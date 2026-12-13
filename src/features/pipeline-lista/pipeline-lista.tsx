'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, Download, Lock, Plus, Upload } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TableBody, TableFooter, TableHeader, TableRow, TableCell } from '@/components/ui/table';
import type { OportunidadesQuery } from '@/contracts/api';
import { FASES, type Fase } from '@/domain/fases';
import { useSessao } from '@/features/shell/sessao';
import { useOwnerFiltro } from '@/features/shell/use-owner-filtro';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { formatBRL, ROTULO_STATUS } from '@/lib/formatos';
import { useConsulta } from '@/lib/use-consulta';
import { ImportarCsv } from './importar-csv';
import { Linha } from './linha';
import { ordenar, type Coluna, type Ordem } from './ordenacao';

type Status = NonNullable<OportunidadesQuery['status']>;

const COLUNAS: Array<{ id: Coluna; rotulo: string; calculada?: boolean; numerica?: boolean }> = [
  { id: 'empresa', rotulo: 'Empresa' },
  { id: 'valor', rotulo: 'Valor', numerica: true },
  { id: 'fase', rotulo: 'Fase' },
  { id: 'mes', rotulo: 'Mês de Fechamento' },
  { id: 'probabilidade', rotulo: '% Chance', calculada: true, numerica: true },
  { id: 'ponderado', rotulo: 'Pipeline Balanceado', calculada: true, numerica: true },
];

export function PipelineLista() {
  const { ownerId, href } = useOwnerFiltro();
  const { isGestor } = useSessao();
  const [status, setStatus] = useState<Status | ''>('ABERTA');
  const [fase, setFase] = useState<Fase | ''>('');
  const [mes, setMes] = useState('');
  const [ordem, setOrdem] = useState<Ordem | null>(null);
  const [importando, setImportando] = useState(false);
  const [resumoImportacao, setResumoImportacao] = useState<string | null>(null);

  const query: OportunidadesQuery = {
    ownerId,
    status: status || undefined,
    fase: fase || undefined,
    mes: mes || undefined,
  };
  const consulta = useConsulta(['pipeline-lista', ownerId, status, fase, mes], () => api.oportunidades.listar(query));
  const { dados } = consulta;
  const mostrarDono = isGestor && !ownerId;

  const alternarOrdem = (coluna: Coluna) =>
    setOrdem((atual) => ({ coluna, desc: atual?.coluna === coluna && !atual.desc }));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        titulo="Pipeline"
        descricao="Edite valor, fase e mês direto na tabela. As colunas em cinza são calculadas."
        acoes={
          <>
            <Button variant="outline" onClick={() => setImportando(true)}>
              <Upload aria-hidden className="size-4" />
              Importar CSV
            </Button>
            <a
              href={api.csv.urlExportar({ ownerId, status: status || undefined })}
              download
              className={buttonVariants({ variant: 'outline' })}
            >
              <Download aria-hidden className="size-4" />
              Exportar CSV
            </a>
            <Link href={href('/oportunidades/nova')} className={buttonVariants()}>
              <Plus aria-hidden className="size-4" />
              Nova oportunidade
            </Link>
          </>
        }
      />

      {resumoImportacao && (
        <Alert variant="info" data-testid="resumo-importacao" className="flex items-start justify-between gap-3">
          <p>{resumoImportacao}</p>
          <Button variant="ghost" size="sm" onClick={() => setResumoImportacao(null)}>
            Dispensar
          </Button>
        </Alert>
      )}

      <div role="group" aria-label="Filtros" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="filtro-status">Status</Label>
          <Select id="filtro-status" className="w-40" value={status} onChange={(e) => setStatus(e.target.value as Status | '')}>
            <option value="">Todos</option>
            {Object.entries(ROTULO_STATUS).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="filtro-fase">Fase</Label>
          <Select id="filtro-fase" className="w-44" value={fase} onChange={(e) => setFase(e.target.value as Fase | '')}>
            <option value="">Todas</option>
            {FASES.map((f) => (
              <option key={f.fase} value={f.fase}>
                {f.rotulo}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="filtro-mes">Mês</Label>
          <Input
            id="filtro-mes"
            type="month"
            className="w-44"
            value={mes}
            // Ano digitado pela metade ("0002") ainda não é um filtro.
            onChange={(e) => setMes(/^(0|$)/.test(e.target.value) ? '' : e.target.value)}
          />
        </div>
      </div>

      {consulta.carregando ? (
        <LoadingState />
      ) : consulta.erro || !dados ? (
        <ErrorState erro={consulta.erro} onTentarNovamente={consulta.recarregar} />
      ) : dados.itens.length === 0 ? (
        <EmptyState titulo="Nenhuma oportunidade aqui" descricao="Ajuste os filtros, crie uma oportunidade ou importe um CSV." />
      ) : (
        <Table label="Oportunidades do pipeline">
          <TableHeader>
            <TableRow>
              {COLUNAS.map((c) => {
                const ativa = ordem?.coluna === c.id;
                const Icone = !ativa ? ArrowUpDown : ordem.desc ? ArrowDown : ArrowUp;
                return (
                  <th
                    key={c.id}
                    scope="col"
                    aria-sort={ativa ? (ordem.desc ? 'descending' : 'ascending') : undefined}
                    className={cn(
                      'px-3 py-2 text-left font-semibold whitespace-nowrap text-slate-700',
                      c.numerica && 'text-right',
                      c.calculada && 'bg-slate-200',
                    )}
                  >
                    <button type="button" className="inline-flex items-center gap-1" onClick={() => alternarOrdem(c.id)}>
                      {c.calculada && <Lock aria-hidden className="size-3" />}
                      {c.rotulo}
                      {c.calculada && <span className="sr-only"> (calculada, somente leitura)</span>}
                      <Icone aria-hidden className="size-3" />
                    </button>
                  </th>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {ordenar(dados.itens, ordem).map((o) => (
              <Linha
                key={o.id}
                oportunidade={o}
                href={href(`/oportunidades/${o.id}`)}
                mostrarDono={mostrarDono}
                onSalvo={consulta.recarregar}
              />
            ))}
          </TableBody>
          <TableFooter data-testid="rodape">
            <TableRow>
              <th scope="row" className="px-3 py-2 text-left">
                Totais <span className="block text-xs font-normal text-slate-600">somente abertas</span>
              </th>
              <TableCell className="text-right whitespace-nowrap">
                <span className="block text-xs font-normal text-slate-600">Bruto</span>
                <span data-testid="total-bruto">{formatBRL(dados.resumo.brutoCentavos)}</span>
              </TableCell>
              <TableCell colSpan={3} />
              <TableCell className="text-right whitespace-nowrap">
                <span className="block text-xs font-normal text-slate-600">Balanceado</span>
                <span data-testid="total-balanceado">{formatBRL(dados.resumo.ponderadoCentavos)}</span>
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      )}

      <ImportarCsv
        open={importando}
        onOpenChange={setImportando}
        onImportado={(resumo) => {
          setResumoImportacao(resumo);
          void consulta.recarregar();
        }}
      />
    </div>
  );
}
