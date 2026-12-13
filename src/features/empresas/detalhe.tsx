'use client';

import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useSessao } from '@/features/shell/sessao';
import { api, ApiError } from '@/lib/api-client';
import { useConsulta } from '@/lib/use-consulta';
import { Contatos } from './contatos';
import { mensagemDeEscrita } from './erros';
import { DialogoEmpresa } from './formulario-empresa';
import { OportunidadesDaEmpresa } from './oportunidades';

/** O site é texto livre: sem esquema http(s), vira https. Assim nunca sai um link `javascript:`. */
const linkDoSite = (site: string) => (/^https?:\/\//i.test(site) ? site : `https://${site}`);

export function DetalheEmpresa({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const { usuario, isGestor } = useSessao();
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [falhaExclusao, setFalhaExclusao] = useState<string | null>(null);

  const consulta = useConsulta(['empresa', id], () => api.empresas.obter(id));
  const empresa = consulta.dados;

  const voltar = (
    <Link href="/empresas" className="inline-flex items-center gap-1 self-start text-sm text-indigo-700 underline underline-offset-4">
      <ArrowLeft aria-hidden className="size-4" />
      Empresas
    </Link>
  );

  if (consulta.carregando) return <LoadingState />;
  if (consulta.erro || !empresa) {
    return (
      <div className="flex flex-col gap-4">
        {voltar}
        <ErrorState erro={consulta.erro} onTentarNovamente={consulta.recarregar} />
      </div>
    );
  }

  // RN-31: o servidor é quem garante; aqui só não oferecemos o que ele recusaria.
  const podeEditar = isGestor || empresa.criadoPorId === usuario.id;

  async function excluir() {
    setExcluindo(true);
    setFalhaExclusao(null);
    try {
      await api.empresas.excluir(id);
      toast({ titulo: 'Empresa excluída', variante: 'sucesso' });
      router.push('/empresas');
    } catch (erro) {
      // A conta inclui oportunidades que a pessoa não vê (de outros vendedores ou já excluídas).
      setFalhaExclusao(
        erro instanceof ApiError && erro.code === 'EMPRESA_COM_OPORTUNIDADES'
          ? `${erro.message} Isso vale também para oportunidades excluídas ou de outros vendedores, que não aparecem para você.`
          : mensagemDeEscrita(erro),
      );
      setConfirmando(false);
      setExcluindo(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {voltar}
      <PageHeader
        titulo={empresa.nome}
        descricao={
          <>
            {empresa.segmento ?? 'Segmento não informado'}
            {empresa.site && (
              <>
                {' · '}
                <a href={linkDoSite(empresa.site)} target="_blank" rel="noreferrer" className="break-all underline">
                  {empresa.site}
                </a>
              </>
            )}
          </>
        }
        acoes={
          podeEditar && (
            <>
              <Button variant="outline" onClick={() => setEditando(true)}>
                <Pencil aria-hidden className="size-4" />
                Editar empresa
              </Button>
              <Button variant="destructive" onClick={() => setConfirmando(true)}>
                <Trash2 aria-hidden className="size-4" />
                Excluir empresa
              </Button>
            </>
          )
        }
      />

      {!podeEditar && (
        <Alert data-testid="somente-leitura">
          Somente leitura: só quem cadastrou esta empresa ou um gestor pode alterar a empresa e os contatos.
        </Alert>
      )}
      {falhaExclusao && (
        <Alert variant="erro" data-testid="erro-exclusao">
          {falhaExclusao}
        </Alert>
      )}

      <Contatos empresaId={id} podeEditar={podeEditar} />
      <OportunidadesDaEmpresa empresa={empresa} />

      <DialogoEmpresa
        open={editando}
        onOpenChange={setEditando}
        empresa={empresa}
        onSalvo={async () => {
          await consulta.recarregar();
          setEditando(false);
          toast({ titulo: 'Empresa salva', variante: 'sucesso' });
        }}
      />
      <ConfirmDialog
        open={confirmando}
        onOpenChange={setConfirmando}
        title="Excluir empresa"
        description={`Excluir ${empresa.nome} e os contatos dela? Não é possível desfazer.`}
        confirmLabel="Excluir"
        variant="destructive"
        carregando={excluindo}
        onConfirm={() => void excluir()}
      />
    </div>
  );
}
