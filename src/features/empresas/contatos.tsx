'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog, DialogFooter } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import type { ContatoDTO } from '@/contracts/api';
import { api } from '@/lib/api-client';
import { ROTULO_PAPEL } from '@/lib/formatos';
import { useConsulta } from '@/lib/use-consulta';
import { errosPorCampo, mensagemDeEscrita, opcional } from './erros';

export function Contatos({ empresaId, podeEditar }: { empresaId: string; podeEditar: boolean }) {
  const toast = useToast();
  const consulta = useConsulta(['contatos', empresaId], () => api.contatos.listar(empresaId));
  /** `'novo'` = criando. */
  const [editando, setEditando] = useState<ContatoDTO | 'novo' | null>(null);
  const [excluindo, setExcluindo] = useState<ContatoDTO | null>(null);
  const [apagando, setApagando] = useState(false);

  async function excluir(contato: ContatoDTO) {
    setApagando(true);
    try {
      await api.contatos.excluir(contato.id);
      toast({ titulo: 'Contato excluído', variante: 'sucesso' });
    } catch (erro) {
      toast({ titulo: 'Não foi possível excluir', descricao: mensagemDeEscrita(erro), variante: 'erro' });
    }
    await consulta.recarregar();
    setExcluindo(null);
    setApagando(false);
  }

  const itens = consulta.dados?.itens;

  return (
    <section aria-labelledby="titulo-contatos" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-contatos" className="text-lg font-semibold text-slate-900">
          Contatos
        </h2>
        {podeEditar && (
          <Button variant="outline" size="sm" onClick={() => setEditando('novo')}>
            <Plus aria-hidden className="size-4" />
            Novo contato
          </Button>
        )}
      </div>

      {consulta.carregando ? (
        <LoadingState />
      ) : consulta.erro || !itens ? (
        <ErrorState erro={consulta.erro} onTentarNovamente={consulta.recarregar} />
      ) : itens.length === 0 ? (
        <EmptyState titulo="Nenhum contato" descricao="Ainda não há pessoas cadastradas nesta empresa." />
      ) : (
        <Table label="Contatos">
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead>Cargo</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Telefone</TableHead>
              {podeEditar && <TableHead>Ações</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {itens.map((c) => (
              <TableRow key={c.id} data-testid="linha-contato">
                <th scope="row" className="px-3 py-2 text-left font-medium">
                  {c.nome}
                </th>
                <TableCell>
                  <Badge variant={c.papel === 'DECISOR' ? 'default' : 'neutro'}>{ROTULO_PAPEL[c.papel]}</Badge>
                </TableCell>
                <TableCell>{c.cargo ?? '—'}</TableCell>
                <TableCell>{c.email ?? '—'}</TableCell>
                <TableCell className="whitespace-nowrap">{c.telefone ?? '—'}</TableCell>
                {podeEditar && (
                  <TableCell className="whitespace-nowrap">
                    <Button variant="ghost" size="icon" aria-label={`Editar ${c.nome}`} onClick={() => setEditando(c)}>
                      <Pencil aria-hidden className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Excluir ${c.nome}`} onClick={() => setExcluindo(c)}>
                      <Trash2 aria-hidden className="size-4" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog
        open={editando !== null}
        onOpenChange={(aberto) => !aberto && setEditando(null)}
        title={editando === 'novo' ? 'Novo contato' : 'Editar contato'}
      >
        <Formulario
          empresaId={empresaId}
          contato={editando === 'novo' || editando === null ? undefined : editando}
          onCancelar={() => setEditando(null)}
          onSalvo={async () => {
            await consulta.recarregar();
            setEditando(null);
            toast({ titulo: 'Contato salvo', variante: 'sucesso' });
          }}
        />
      </Dialog>
      <ConfirmDialog
        open={excluindo !== null}
        onOpenChange={(aberto) => !aberto && setExcluindo(null)}
        title="Excluir contato"
        description={`Excluir ${excluindo?.nome ?? ''}? Não é possível desfazer.`}
        confirmLabel="Excluir"
        variant="destructive"
        carregando={apagando}
        onConfirm={() => excluindo && void excluir(excluindo)}
      />
    </section>
  );
}

interface PropsFormulario {
  empresaId: string;
  contato?: ContatoDTO;
  onSalvo: () => Promise<void>;
  onCancelar: () => void;
}

function Formulario({ empresaId, contato, onSalvo, onCancelar }: PropsFormulario) {
  const [nome, setNome] = useState(contato?.nome ?? '');
  const [papel, setPapel] = useState<ContatoDTO['papel'] | ''>(contato?.papel ?? '');
  const [cargo, setCargo] = useState(contato?.cargo ?? '');
  const [email, setEmail] = useState(contato?.email ?? '');
  const [telefone, setTelefone] = useState(contato?.telefone ?? '');
  const [salvando, setSalvando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const campos = errosPorCampo(erro);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!nome.trim() || !papel) return;
    setSalvando(true);
    setErro(null);
    const dados = {
      nome: nome.trim(),
      papel,
      cargo: opcional(cargo),
      email: opcional(email),
      telefone: opcional(telefone),
    };
    try {
      await (contato ? api.contatos.editar(contato.id, dados) : api.contatos.criar(empresaId, dados));
      await onSalvo();
    } catch (falha) {
      setErro(falha);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-3">
      {erro !== null && Object.keys(campos).length === 0 && <Alert variant="erro">{mensagemDeEscrita(erro)}</Alert>}
      <Field id="contato-nome" label="Nome" erro={tentou && !nome.trim() ? 'Informe o nome.' : campos.nome}>
        <Input required maxLength={200} data-autofocus value={nome} onChange={(e) => setNome(e.target.value)} />
      </Field>
      <Field id="contato-papel" label="Papel" erro={tentou && !papel ? 'Escolha o papel.' : campos.papel}>
        <Select required value={papel} onChange={(e) => setPapel(e.target.value as ContatoDTO['papel'])}>
          <option value="">Selecione…</option>
          {Object.entries(ROTULO_PAPEL).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="contato-cargo" label="Cargo (opcional)" erro={campos.cargo}>
        <Input maxLength={100} value={cargo} onChange={(e) => setCargo(e.target.value)} />
      </Field>
      <Field id="contato-email" label="E-mail (opcional)" erro={campos.email && 'Informe um e-mail válido.'}>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field id="contato-telefone" label="Telefone (opcional)" erro={campos.telefone}>
        <Input type="tel" maxLength={40} value={telefone} onChange={(e) => setTelefone(e.target.value)} />
      </Field>
      <DialogFooter>
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={salvando}>
          Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}
