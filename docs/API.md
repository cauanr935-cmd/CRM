# API do Pipeline 3C

Arquivo gerado por `pnpm tsx scripts/gen-api-doc.ts` a partir de `src/contracts/api.ts`. Não edite à mão.

Todas as rotas exigem sessão. Valores monetários são inteiros em centavos. `DataIso` é uma data e hora
ISO 8601 em string; `int` é um número inteiro. Meses usam o formato `AAAA-MM`. Corpos JSON rejeitam campos desconhecidos.

## Erros

Formato: `{ "error": { "code", "message", "details"? } }`.

| Código                      | HTTP |
| --------------------------- | ---- |
| `VALIDACAO`                 | 400  |
| `ARQUIVO_INVALIDO`          | 400  |
| `NAO_AUTENTICADO`           | 401  |
| `NAO_ENCONTRADO`            | 404  |
| `CONFLITO`                  | 409  |
| `PULO_NAO_CONFIRMADO`       | 409  |
| `OPORTUNIDADE_NAO_ABERTA`   | 409  |
| `OPORTUNIDADE_JA_ABERTA`    | 409  |
| `EMPRESA_COM_OPORTUNIDADES` | 409  |
| `ERRO_INTERNO`              | 500  |

## Rotas

### GET /api/fases

Fases do funil com rótulo, ordem e probabilidade (RN-01).

Sucesso: 200. Erros: `NAO_AUTENTICADO`, `ERRO_INTERNO`.

**Resposta**

```ts
FaseInfo[]
```

### GET /api/empresas

Lista paginada de empresas; `q` busca por nome, ignorando maiúsculas e acentos.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `ERRO_INTERNO`.

**Query**

```ts
{
  q?: string;
  page?: int;
  pageSize?: int;
}
```

**Resposta**

```ts
{
  itens: Empresa[];
  page: int;
  pageSize: int;
  total: int;
}
```

### POST /api/empresas

Cria uma empresa.

Sucesso: 201. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `ERRO_INTERNO`.

**Corpo**

```ts
{
  nome: string;
  segmento?: string | null;
  site?: string | null;
}
```

**Resposta**

```ts
Empresa;
```

### GET /api/empresas/:id

Detalhe da empresa com suas oportunidades e totais, no escopo do usuário.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Resposta**

```ts
EmpresaDetalhe;
```

### PATCH /api/empresas/:id

Edita a empresa (criador ou gestor; para os demais, 404).

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Corpo**

```ts
{
  nome?: string;
  segmento?: string | null;
  site?: string | null;
}
```

**Resposta**

```ts
Empresa;
```

### DELETE /api/empresas/:id

Exclui a empresa (criador ou gestor), se não houver oportunidades.

Sucesso: 204. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `EMPRESA_COM_OPORTUNIDADES`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

### GET /api/empresas/:id/contatos

Contatos da empresa.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Resposta**

```ts
{
  itens: Contato[];
}
```

### POST /api/empresas/:id/contatos

Cria um contato na empresa (criador da empresa ou gestor; para os demais, 404).

Sucesso: 201. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Corpo**

```ts
{
  nome: string;
  cargo?: string | null;
  email?: string | null;
  telefone?: string | null;
  papel: PapelContato;
}
```

**Resposta**

```ts
Contato;
```

### PATCH /api/contatos/:id

Edita um contato (RN-31).

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Corpo**

```ts
{
  nome?: string;
  cargo?: string | null;
  email?: string | null;
  telefone?: string | null;
  papel?: PapelContato;
}
```

**Resposta**

```ts
Contato;
```

### DELETE /api/contatos/:id

Exclui um contato (RN-31).

Sucesso: 204. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

### GET /api/oportunidades

Lista (sem paginação) com totais. Sem `status`, traz todos. Gestor sem `ownerId` ou com "time" vê tudo; vendedor vê só as suas (RN-31/32).

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `ERRO_INTERNO`.

**Query**

```ts
{
  status?: Status;
  fase?: Fase;
  ownerId?: string;
  mes?: string;
  q?: string;
}
```

**Resposta**

```ts
{
  itens: Oportunidade[];
  resumo: Resumo;
  porFase: TotalFase[];
}
```

### POST /api/oportunidades

Cria uma oportunidade do usuário logado (RN-27, RN-30).

Sucesso: 201. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Corpo**

```ts
{
  titulo: string;
  empresaId: string;
  valorCentavos: int;
  fase?: Fase;
  mesExpectativa: string;
  origem?: Origem;
  indicadaPorEmpresaId?: string | null;
  proximaAcao?: string | null;
  proximaAcaoEm?: DataIso | null;
}
```

**Resposta**

```ts
Oportunidade;
```

### GET /api/oportunidades/:id

Detalhe da oportunidade.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Resposta**

```ts
Oportunidade;
```

### PATCH /api/oportunidades/:id

Edita dados. Não aceita `fase`, `status` nem `probabilidade`. `ownerId` reatribui o dono: só gestor (vendedor recebe 404; dono inexistente ou inativo, 400).

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Corpo**

```ts
{
  titulo?: string;
  empresaId?: string;
  valorCentavos?: int;
  mesExpectativa?: string;
  origem?: Origem;
  indicadaPorEmpresaId?: string | null;
  proximaAcao?: string | null;
  proximaAcaoEm?: DataIso | null;
  ownerId?: string;
}
```

**Resposta**

```ts
Oportunidade;
```

### DELETE /api/oportunidades/:id

Exclusão lógica (D12).

Sucesso: 204. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

### POST /api/oportunidades/:id/fase

Muda a fase. Pular fases para frente exige `confirmarPulo: true` (RN-28, RN-30).

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `PULO_NAO_CONFIRMADO`, `OPORTUNIDADE_NAO_ABERTA`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Corpo**

```ts
{
  fase: Fase;
  confirmarPulo?: boolean;
}
```

**Resposta**

```ts
Oportunidade;
```

### POST /api/oportunidades/:id/ganhar

Marca como GANHA. Padrões: valor atual e agora (RN-04).

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `OPORTUNIDADE_NAO_ABERTA`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Corpo**

```ts
{
  valorFechadoCentavos?: int;
  fechadaEm?: DataIso;
}
```

**Resposta**

```ts
Oportunidade;
```

### POST /api/oportunidades/:id/perder

Marca como PERDIDA. `detalhePerda` é obrigatório quando o motivo é OUTRO (RN-05).

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `OPORTUNIDADE_NAO_ABERTA`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Corpo**

```ts
{
  motivoPerda: MotivoPerda;
  detalhePerda?: string;
}
```

**Resposta**

```ts
Oportunidade;
```

### POST /api/oportunidades/:id/reabrir

Volta para ABERTA mantendo a fase (RN-06). Sem corpo.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `OPORTUNIDADE_JA_ABERTA`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Resposta**

```ts
Oportunidade;
```

### GET /api/oportunidades/:id/historico

Histórico de fase e status, do mais recente para o mais antigo.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Resposta**

```ts
{
  itens: Historico[];
}
```

### GET /api/oportunidades/:id/atividades

Atividades, da mais recente para a mais antiga.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Resposta**

```ts
{
  itens: Atividade[];
}
```

### POST /api/oportunidades/:id/atividades

Registra atividade e, se informada, a próxima ação (RN-27).

Sucesso: 201. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  id: string;
}
```

**Corpo**

```ts
{
  tipo: TipoAtividade;
  descricao: string;
  em: DataIso;
  proximaAcao?: string | null;
  proximaAcaoEm?: DataIso | null;
}
```

**Resposta**

```ts
Atividade;
```

### GET /api/dashboard

Indicadores do funil. Sem `mes`, usa o mês atual. Gestor sem `ownerId` ou com "time" recebe o time e `porVendedor`.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Query**

```ts
{
  ownerId?: string;
  mes?: string;
}
```

**Resposta**

```ts
{
  mes: string;
  resumo: Resumo;
  porFase: TotalFase[];
  porMes: TotalMes[];
  forecast: Forecast;
  alertas: Alerta[];
  porVendedor: LinhaVendedor[] | null;
}
```

### GET /api/acoes-hoje

Abertas com próxima ação até o fim de hoje e as sem próximo passo (RN-24), sem repetir.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `ERRO_INTERNO`.

**Query**

```ts
{
  ownerId?: string;
}
```

**Resposta**

```ts
{
  itens: Oportunidade[];
}
```

### GET /api/metas/:mes

Metas do mês. Vendedor vê a sua; gestor vê todas ou filtra por `ownerId`.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  mes: string;
}
```

**Query**

```ts
{
  ownerId?: string;
}
```

**Resposta**

```ts
{
  mes: string;
  itens: Meta[];
  totalCentavos: int | null;
}
```

### PUT /api/metas/:mes

Cria ou altera a meta. Só o gestor define a de outro usuário (vendedor recebe 404).

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Parâmetros**

```ts
{
  mes: string;
}
```

**Corpo**

```ts
{
  userId: string;
  valorCentavos: int;
}
```

**Resposta**

```ts
Meta;
```

### POST /api/meta-reversa

Calcula a meta reversa (RN-15 a RN-18). Para só obter `taxasSugeridas`, envie `metaCentavos: 0`.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Query**

```ts
{
  ownerId?: string;
  mes?: string;
}
```

**Corpo**

```ts
{
  metaCentavos: int;
  ticketMedioCentavos: int;
  taxaPropostaVenda: int;
  taxaReuniaoProposta: int;
  taxaProspectReuniao: int;
}
```

**Resposta**

```ts
{
  necessario: {
    vendas: int;
    propostas: int;
    reunioes: int;
    prospects: int;
  }
  atual: {
    prospects: int;
    reunioes: int;
    propostas: int;
    ganhasNoMes: int;
  }
  lacuna: {
    prospects: int;
    reunioes: int;
    propostas: int;
    fechamentos: int;
  }
  taxasSugeridas: {
    taxaPropostaVenda: int;
    taxaReuniaoProposta: int;
    taxaProspectReuniao: int;
    fonte: 'historico' | 'padrao_livro';
  }
}
```

### GET /api/export/pipeline.csv

CSV no formato da SPEC §6.5.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `ERRO_INTERNO`.

**Query**

```ts
{
  ownerId?: string;
  status?: Status;
}
```

**Resposta (text/csv)**

```ts
string;
```

### POST /api/import/pipeline

Importa CSV (campo `arquivo`, até 5 MB e 5.000 linhas). Linhas inválidas vão para `erros`.

Sucesso: 200. Erros: `VALIDACAO`, `NAO_AUTENTICADO`, `ARQUIVO_INVALIDO`, `ERRO_INTERNO`.

**Corpo (multipart/form-data)**

```ts
{
  arquivo: File;
}
```

**Resposta**

```ts
{
  criadas: int;
  erros: {
    linha: int;
    motivo: string;
  }
  [];
}
```

### GET /api/usuarios

Usuários. Só gestor (vendedor recebe 404).

Sucesso: 200. Erros: `NAO_AUTENTICADO`, `NAO_ENCONTRADO`, `ERRO_INTERNO`.

**Resposta**

```ts
{
  itens: Usuario[];
}
```

## Modelos

```ts
type Fase = 'PROSPECCAO' | 'REUNIAO' | 'PROPOSTA' | 'NEGOCIACAO' | 'NEG_AVANCADA' | 'FECHAMENTO';

type Status = 'ABERTA' | 'GANHA' | 'PERDIDA';

type Role = 'VENDEDOR' | 'GESTOR';

type Origem = 'INBOUND' | 'OUTBOUND' | 'INDICACAO' | 'OUTRO';

type TipoAtividade = 'LIGACAO' | 'REUNIAO' | 'EMAIL' | 'WHATSAPP' | 'FOLLOW_UP' | 'NOTA';

type PapelContato = 'DECISOR' | 'USUARIO' | 'INFLUENCIADOR' | 'COMPRADOR' | 'OUTRO';

type MotivoPerda =
  'PRECO' | 'TIMING' | 'CONCORRENTE' | 'SEM_RESPOSTA' | 'SEM_ORCAMENTO' | 'SEM_FIT' | 'OUTRO';

type CodigoAlerta =
  | 'CONCENTRADO'
  | 'TOPO_VAZIO'
  | 'NADA_MADURO'
  | 'PARADA'
  | 'SEM_PROXIMO_PASSO'
  | 'ATRASADA'
  | 'META_DESCOBERTA';

type CodigoErro =
  | 'VALIDACAO'
  | 'ARQUIVO_INVALIDO'
  | 'NAO_AUTENTICADO'
  | 'NAO_ENCONTRADO'
  | 'CONFLITO'
  | 'PULO_NAO_CONFIRMADO'
  | 'OPORTUNIDADE_NAO_ABERTA'
  | 'OPORTUNIDADE_JA_ABERTA'
  | 'EMPRESA_COM_OPORTUNIDADES'
  | 'ERRO_INTERNO';

type Erro = {
  error: { code: CodigoErro; message: string; details?: unknown };
};

type Resumo = {
  brutoCentavos: int;
  ponderadoCentavos: int;
  diferencaPct: number;
  qtdAbertas: int;
};

type TotalFase = {
  fase: Fase;
  qtd: int;
  brutoCentavos: int;
  ponderadoCentavos: int;
  pctDoBruto: number;
};

type TotalMes = {
  mes: string;
  qtd: int;
  brutoCentavos: int;
  ponderadoCentavos: int;
  atrasado: boolean;
};

type Forecast = {
  realizadoCentavos: int;
  ponderadoMesCentavos: int;
  forecastCentavos: int;
  metaCentavos: int | null;
  coberturaPct: number | null;
};

type Alerta = {
  codigo: CodigoAlerta;
  severidade: 'aviso' | 'critico';
  mensagem: string;
  oportunidadeId?: string;
  oportunidadeTitulo?: string;
  empresaNome?: string;
};

type FaseInfo = {
  fase: Fase;
  rotulo: string;
  ordem: int;
  probabilidade: int;
};

type Usuario = {
  id: string;
  nome: string;
  email: string;
  role: Role;
  ativo: boolean;
};

type Contato = {
  id: string;
  empresaId: string;
  nome: string;
  cargo: string | null;
  email: string | null;
  telefone: string | null;
  papel: PapelContato;
  createdAt: DataIso;
};

type Empresa = {
  id: string;
  nome: string;
  segmento: string | null;
  site: string | null;
  criadoPorId: string;
  createdAt: DataIso;
  updatedAt: DataIso;
};

type EmpresaDetalhe = {
  id: string;
  nome: string;
  segmento: string | null;
  site: string | null;
  criadoPorId: string;
  createdAt: DataIso;
  updatedAt: DataIso;
  oportunidades: Oportunidade[];
  totais: Resumo;
};

type Oportunidade = {
  id: string;
  titulo: string;
  empresaId: string;
  empresaNome: string;
  ownerId: string;
  ownerNome: string;
  valorCentavos: int;
  fase: Fase;
  probabilidade: int;
  ponderadoCentavos: int;
  status: Status;
  mesExpectativa: string;
  origem: Origem;
  indicadaPorEmpresaId: string | null;
  indicadaPorEmpresaNome: string | null;
  proximaAcao: string | null;
  proximaAcaoEm: DataIso | null;
  motivoPerda: MotivoPerda | null;
  detalhePerda: string | null;
  valorFechadoCentavos: int | null;
  fechadaEm: DataIso | null;
  ultimaInteracaoEm: DataIso;
  createdAt: DataIso;
  updatedAt: DataIso;
  alertas: Alerta[];
};

type Historico = {
  id: string;
  oportunidadeId: string;
  deFase: Fase | null;
  paraFase: Fase | null;
  deStatus: Status | null;
  paraStatus: Status | null;
  pulouFases: boolean;
  userId: string;
  userNome: string;
  em: DataIso;
};

type Atividade = {
  id: string;
  oportunidadeId: string;
  userId: string;
  userNome: string;
  tipo: TipoAtividade;
  descricao: string;
  em: DataIso;
  createdAt: DataIso;
};

type Meta = {
  userId: string;
  userNome: string;
  mes: string;
  valorCentavos: int;
};

type LinhaVendedor = {
  userId: string;
  nome: string;
  resumo: Resumo;
  forecast: Forecast;
  qtdAlertasCriticos: int;
};
```
