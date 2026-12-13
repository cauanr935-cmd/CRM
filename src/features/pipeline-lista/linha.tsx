'use client';

import Link from 'next/link';
import { useState, type KeyboardEvent } from 'react';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/input-moeda';
import { Select } from '@/components/ui/select';
import { TableCell, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import type { OportunidadeDTO, OportunidadeEditar } from '@/contracts/api';
import { FASES, type Fase } from '@/domain/fases';
import { api, ApiError, mensagemDeErro } from '@/lib/api-client';
import { formatBRL, formatPercentual, ROTULO_STATUS } from '@/lib/formatos';

interface Props {
  oportunidade: OportunidadeDTO;
  href: string;
  mostrarDono: boolean;
  /** Busca a lista de novo: o balanceado e os totais vêm da API. */
  onSalvo: () => Promise<void>;
}

/** Enter confirma (saindo do campo) e Esc desfaz. */
function teclas(e: KeyboardEvent<HTMLInputElement>, desfazer: () => void) {
  if (e.key === 'Enter') e.currentTarget.blur();
  if (e.key === 'Escape') desfazer();
}

export function Linha({ oportunidade: o, href, mostrarDono, onSalvo }: Props) {
  const toast = useToast();
  // `undefined` = o campo mostra o que veio da API.
  const [valor, setValor] = useState<number | null | undefined>(undefined);
  const [mes, setMes] = useState<string | undefined>(undefined);
  const [fase, setFase] = useState<Fase | undefined>(undefined);
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const nome = `${o.empresaNome}, ${o.titulo}`;
  const valorInvalido = valor === null;

  const falhou = (erro: unknown) => toast({ titulo: 'Não foi possível salvar', descricao: mensagemDeErro(erro), variante: 'erro' });

  async function editar(dados: OportunidadeEditar) {
    setSalvando(true);
    try {
      await api.oportunidades.editar(o.id, dados);
      await onSalvo();
    } catch (erro) {
      falhou(erro);
    } finally {
      // Só descarta o que foi enviado: algo digitado durante o envio continua no campo.
      setValor((v) => (v === dados.valorCentavos ? undefined : v));
      setMes((m) => (m === dados.mesExpectativa ? undefined : m));
      setSalvando(false);
    }
  }

  function confirmarValor() {
    if (valor === undefined || valor === null) return; // Texto inválido fica para corrigir.
    if (valor === o.valorCentavos) setValor(undefined);
    else void editar({ valorCentavos: valor });
  }

  function confirmarMes() {
    if (mes === undefined) return;
    if (mes === o.mesExpectativa || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(mes)) setMes(undefined);
    else void editar({ mesExpectativa: mes });
  }

  async function mover(nova: Fase, confirmarPulo?: boolean) {
    setFase(nova);
    setSalvando(true);
    try {
      await api.oportunidades.moverFase(o.id, { fase: nova, confirmarPulo });
      await onSalvo();
      setFase(undefined);
      setConfirmando(false);
    } catch (erro) {
      // RN-28: quem decide se houve pulo é o servidor; a escolha fica na tela até a resposta.
      if (erro instanceof ApiError && erro.code === 'PULO_NAO_CONFIRMADO') setConfirmando(true);
      else {
        falhou(erro);
        setFase(undefined);
        setConfirmando(false);
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <TableRow data-testid="linha-oportunidade" aria-busy={salvando || undefined}>
      <th scope="row" className="min-w-44 px-3 py-2 text-left align-middle font-medium">
        <Link href={href} className="text-indigo-700 underline underline-offset-4">
          {o.empresaNome}
        </Link>
        <span className="block text-xs font-normal text-slate-600">
          {o.titulo}
          {mostrarDono && ` · ${o.ownerNome}`}
          {o.status !== 'ABERTA' && ` · ${ROTULO_STATUS[o.status]}`}
        </span>
      </th>
      <TableCell>
        <InputMoeda
          aria-label={`Valor de ${nome}`}
          aria-invalid={valorInvalido || undefined}
          title={valorInvalido ? 'Valor inválido' : undefined}
          className="min-w-36 text-right"
          value={valor === undefined ? o.valorCentavos : valor}
          onValueChange={setValor}
          onBlur={confirmarValor}
          onKeyDown={(e) => teclas(e, () => setValor(undefined))}
        />
        {valorInvalido && (
          <p role="alert" className="text-xs text-red-700">
            Valor inválido
          </p>
        )}
      </TableCell>
      <TableCell>
        <Select
          aria-label={`Fase de ${nome}`}
          className="min-w-40"
          disabled={o.status !== 'ABERTA'}
          value={fase ?? o.fase}
          onChange={(e) => {
            if (!salvando) void mover(e.target.value as Fase);
          }}
        >
          {FASES.map((f) => (
            <option key={f.fase} value={f.fase}>
              {f.rotulo}
            </option>
          ))}
        </Select>
        <ConfirmDialog
          open={confirmando}
          onOpenChange={(aberto) => {
            if (aberto) return;
            setConfirmando(false);
            setFase(undefined);
          }}
          title="Pular fases"
          description="Pular fases é colher a fruta verde. Confirmar?"
          carregando={salvando}
          onConfirm={() => fase && void mover(fase, true)}
        />
      </TableCell>
      <TableCell>
        <Input
          type="month"
          aria-label={`Mês de fechamento de ${nome}`}
          className="min-w-40"
          value={mes ?? o.mesExpectativa}
          onChange={(e) => setMes(e.target.value)}
          onBlur={confirmarMes}
          onKeyDown={(e) => teclas(e, () => setMes(undefined))}
        />
      </TableCell>
      <TableCell data-testid="probabilidade" className="bg-slate-100 text-right text-slate-700">
        {formatPercentual(o.probabilidade)}
      </TableCell>
      <TableCell data-testid="ponderado" className="bg-slate-100 text-right whitespace-nowrap text-slate-700">
        {formatBRL(o.ponderadoCentavos)}
      </TableCell>
    </TableRow>
  );
}
