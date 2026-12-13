'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import type { OportunidadeDTO } from '@/contracts/api';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useOwnerFiltro } from '@/features/shell/use-owner-filtro';
import { FASES, ordemDe } from '@/domain/fases';
import { api, ApiError, mensagemDeErro } from '@/lib/api-client';
import {
  formatBRL,
  formatData,
  formatMes,
  ROTULO_MOTIVO_PERDA,
  ROTULO_ORIGEM,
  ROTULO_STATUS,
  rotuloFase,
} from '@/lib/formatos';
import { useConsulta } from '@/lib/use-consulta';
import { FormAtividade } from './atividade';
import { DialogoGanhar, DialogoPerder } from './dialogos';
import { FormularioOportunidade } from './formulario';
import { LinhaDoTempo } from './linha-do-tempo';

const STATUS_VARIANTE = { ABERTA: 'default', GANHA: 'sucesso', PERDIDA: 'critico' } as const;

function Dado({ rotulo, testid, children }: { rotulo: string; testid?: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-600">{rotulo}</dt>
      <dd data-testid={testid} className="font-medium break-words">
        {children}
      </dd>
    </div>
  );
}

export function DetalheOportunidade({ id }: { id: string }) {
  const toast = useToast();
  const { href } = useOwnerFiltro();
  const consulta = useConsulta(['oportunidade', id], async () => {
    const [oportunidade, { itens: historico }, { itens: atividades }] = await Promise.all([
      api.oportunidades.obter(id),
      api.oportunidades.historico(id),
      api.oportunidades.atividades(id),
    ]);
    return { oportunidade, historico, atividades };
  });
  const [dialogo, setDialogo] = useState<'ganhar' | 'perder' | 'editar'>();
  const [ocupado, setOcupado] = useState(false);
  const [pedirIndicacoes, setPedirIndicacoes] = useState(false);

  if (consulta.erro) {
    if (consulta.erro instanceof ApiError && consulta.erro.code === 'NAO_ENCONTRADO') {
      return (
        <EmptyState
          titulo="Oportunidade não encontrada"
          descricao="Ela não existe ou você não tem acesso a ela."
          acao={
            <Link href={href('/pipeline')} className={buttonVariants({ variant: 'outline' })}>
              Voltar ao pipeline
            </Link>
          }
        />
      );
    }
    return <ErrorState erro={consulta.erro} onTentarNovamente={() => void consulta.recarregar()} />;
  }
  if (!consulta.dados) return <LoadingState />;

  const { oportunidade: o, historico, atividades } = consulta.dados;
  const aberta = o.status === 'ABERTA';
  const proxima = FASES.find((f) => f.ordem === ordemDe(o.fase) + 1);

  async function agir(acao: () => Promise<OportunidadeDTO>, sucesso: string) {
    setOcupado(true);
    try {
      await acao();
      toast({ titulo: sucesso, variante: 'sucesso' });
    } catch (erro) {
      toast({ titulo: 'Não foi possível concluir', descricao: mensagemDeErro(erro), variante: 'erro' });
    }
    // Também em caso de erro: a oportunidade pode ter mudado em outra tela.
    await consulta.recarregar();
    setOcupado(false);
  }

  function concluir(titulo: string) {
    setDialogo(undefined);
    toast({ titulo, variante: 'sucesso' });
    void consulta.recarregar();
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href={href('/pipeline')} className="self-start text-sm text-indigo-700 underline">
        Voltar ao pipeline
      </Link>
      <PageHeader
        titulo={o.titulo}
        descricao={o.empresaNome}
        acoes={
          <>
            {aberta ? (
              <>
                <Button
                  disabled={!proxima}
                  carregando={ocupado}
                  onClick={() =>
                    proxima &&
                    void agir(
                      () => api.oportunidades.moverFase(o.id, { fase: proxima.fase }),
                      `Fase alterada para ${proxima.rotulo}`,
                    )
                  }
                >
                  Avançar fase
                </Button>
                <Button variant="secondary" disabled={ocupado} onClick={() => setDialogo('ganhar')}>
                  Ganhar
                </Button>
                <Button variant="outline" disabled={ocupado} onClick={() => setDialogo('perder')}>
                  Perder
                </Button>
              </>
            ) : (
              <Button
                carregando={ocupado}
                onClick={() => {
                  setPedirIndicacoes(false);
                  void agir(() => api.oportunidades.reabrir(o.id), 'Oportunidade reaberta');
                }}
              >
                Reabrir
              </Button>
            )}
            <Button variant="outline" disabled={ocupado} onClick={() => setDialogo('editar')}>
              Editar
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge data-testid="detalhe-fase">
          {rotuloFase(o.fase)} · {o.probabilidade}%
        </Badge>
        <Badge data-testid="detalhe-status" variant={STATUS_VARIANTE[o.status]}>
          {ROTULO_STATUS[o.status]}
        </Badge>
      </div>

      {pedirIndicacoes && o.status === 'GANHA' && (
        <Alert variant="sucesso" titulo="Peça indicações agora" data-testid="lembrete-indicacoes">
          O cliente acabou de dizer sim: é a melhor hora para pedir o contato de quem mais pode precisar de você.
        </Alert>
      )}

      {o.alertas.length > 0 && (
        <ul aria-label="Alertas" data-testid="alertas" className="flex flex-col gap-2">
          {o.alertas.map((a) => (
            <li key={a.codigo}>
              <Alert variant={a.severidade === 'critico' ? 'erro' : 'aviso'} data-testid={`alerta-${a.codigo}`}>
                {a.mensagem}
              </Alert>
            </li>
          ))}
        </ul>
      )}

      <Card>
        <CardContent className="pt-4">
          <dl className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
            <Dado rotulo="Valor" testid="detalhe-valor">
              {formatBRL(o.valorCentavos)}
            </Dado>
            <Dado rotulo="Valor ponderado" testid="detalhe-ponderado">
              {formatBRL(o.ponderadoCentavos)}
            </Dado>
            <Dado rotulo="Mês previsto">{formatMes(o.mesExpectativa)}</Dado>
            <Dado rotulo="Responsável">{o.ownerNome}</Dado>
            <Dado rotulo="Origem">{ROTULO_ORIGEM[o.origem]}</Dado>
            <Dado rotulo="Indicada por">{o.indicadaPorEmpresaNome ?? '—'}</Dado>
            <Dado rotulo="Próxima ação" testid="detalhe-proxima-acao">
              {o.proximaAcao ?? '—'}
            </Dado>
            <Dado rotulo="Data da próxima ação">{formatData(o.proximaAcaoEm)}</Dado>
            {o.status === 'GANHA' && (
              <>
                <Dado rotulo="Valor fechado">
                  {o.valorFechadoCentavos === null ? '—' : formatBRL(o.valorFechadoCentavos)}
                </Dado>
                <Dado rotulo="Fechada em">{formatData(o.fechadaEm)}</Dado>
              </>
            )}
            {o.status === 'PERDIDA' && (
              <>
                <Dado rotulo="Motivo da perda">{o.motivoPerda ? ROTULO_MOTIVO_PERDA[o.motivoPerda] : '—'}</Dado>
                <Dado rotulo="Detalhe da perda">{o.detalhePerda || '—'}</Dado>
              </>
            )}
          </dl>
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Registrar atividade</CardTitle>
          </CardHeader>
          <CardContent>
            <FormAtividade oportunidadeId={o.id} onRegistrada={consulta.recarregar} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Linha do tempo</CardTitle>
          </CardHeader>
          <CardContent>
            <LinhaDoTempo historico={historico} atividades={atividades} />
          </CardContent>
        </Card>
      </div>

      <DialogoGanhar
        open={dialogo === 'ganhar'}
        oportunidade={o}
        onFechar={() => setDialogo(undefined)}
        onFeito={() => {
          setPedirIndicacoes(true);
          concluir('Oportunidade ganha');
        }}
      />
      <DialogoPerder
        open={dialogo === 'perder'}
        oportunidade={o}
        onFechar={() => setDialogo(undefined)}
        onFeito={() => concluir('Oportunidade marcada como perdida')}
      />
      <Dialog
        open={dialogo === 'editar'}
        onOpenChange={() => setDialogo(undefined)}
        title="Editar oportunidade"
        className="max-w-2xl"
        data-testid="dialogo-editar"
      >
        <FormularioOportunidade
          oportunidade={o}
          onSalvo={() => concluir('Alterações salvas')}
          onCancelar={() => setDialogo(undefined)}
        />
      </Dialog>
    </div>
  );
}
