# Manual do vendedor — Pipeline 3C

## Começando

Entre com seu e-mail e senha. A sessão dura 12 horas. O menu leva a **Pipeline** (lista em formato de
planilha), **Kanban** (quadro por fase), **Dashboard**, **Meta Reversa** e **Empresas**. Gestores veem também
**Time** e um seletor **Vendedor** para olhar o time inteiro ou uma pessoa. Você, como vendedor, vê e altera só
as suas oportunidades.

## As 6 fases

Cada fase tem uma chance de fechamento fixa. Você escolhe a fase; a porcentagem vem junto e não pode ser editada.

| Fase | Chance | Coloque aqui quando |
|---|---|---|
| Prospecção | 0% | você ainda está tentando a primeira conversa de verdade |
| Reunião | 10% | já conversaram e você está entendendo o problema do cliente |
| Proposta | 25% | o cliente recebeu uma proposta formal |
| Negociação | 50% | há interesse e vocês discutem preço, prazo ou escopo |
| Neg. Avançada | 75% | restam detalhes como orçamento, jurídico ou aprovação interna |
| Fechamento | 90% | só falta assinar |

## No dia a dia

- **Criar:** em Pipeline, clique em **Nova oportunidade**. Informe título, empresa (digite para buscar ou criar),
  valor, mês previsto, fase, origem e, se souber, a próxima ação com data.
- **Editar rápido:** na lista, altere valor, fase ou mês direto na linha. As colunas cinza são calculadas.
- **Mover no Kanban:** arraste o card. No teclado, foque a alça e use Shift + seta. Avançar duas ou mais fases de
  uma vez pede confirmação.
- **Registrar contato:** abra a oportunidade, use **Registrar atividade** e já anote a próxima ação e a data.
  A **Linha do tempo** guarda atividades e mudanças de fase.
- **Encerrar:** **Ganhar** pede o valor fechado e a data (e confirma se você ainda não estava em Fechamento).
  Aproveite o momento para pedir indicações. **Perder** pede o motivo; em "Outro", descreva. **Reabrir** desfaz.
- **Empresas:** cadastre empresas e contatos (com o papel de cada um, como Decisor). Todos consultam; só quem
  cadastrou a empresa, ou um gestor, altera a empresa e os contatos.

## Bruto x Balanceado

- **Bruto:** soma do valor de todas as oportunidades abertas. Mostra o volume em jogo.
- **Balanceado:** soma de cada valor multiplicado pela chance da fase. É a previsão para planejar.

Exemplo: R$ 40.000 em Proposta e R$ 10.000 em Fechamento somam R$ 50.000 de Bruto, mas o Balanceado é
R$ 10.000 + R$ 9.000 = **R$ 19.000**.

No Dashboard você também vê:

| Indicador | O que significa |
|---|---|
| Diferença % | quanto o Balanceado fica abaixo do Bruto |
| Realizado do mês | vendas ganhas no mês |
| Meta | definida pelo gestor, na tela Time |
| Forecast | Realizado mais o Balanceado das abertas previstas para o mês |
| Cobertura | Forecast dividido pela Meta; abaixo de 100%, falta volume |

Há ainda gráficos por fase e por mês de fechamento, com a opção **Ver em tabela**.

## Como ler os alertas

**Crítico** pede ação agora; **Aviso** pede atenção. Só oportunidades abertas geram alertas.

| Alerta | Quando aparece | O que fazer |
|---|---|---|
| Sem próximo passo (crítico) | de Reunião em diante, sem data de próxima ação ou com data já passada | agende a próxima ação |
| Topo vazio (crítico) | nada em Prospecção nem em Reunião | prospecte; senão faltarão vendas adiante |
| Funil concentrado (aviso) | 4 ou mais abertas e metade ou mais numa só fase | distribua o esforço |
| Nada maduro (aviso) | nada em Negociação ou além | avance as conversas em andamento |
| Parada (aviso) | 14 dias ou mais sem interação | retome o contato e registre |
| Fechamento atrasado (aviso) | o mês previsto já passou | ajuste o mês ou encerre |
| Meta descoberta (aviso) | há meta e a cobertura está abaixo de 100% | reforce o funil ou antecipe fechamentos |

"Interação" é criar a oportunidade, mudar fase ou status, ou registrar uma atividade. Editar os campos não conta.
A data da próxima ação vale a partir do começo do dia: se for hoje, o alerta já considera vencida.

No Kanban, os ícones de relógio, calendário com X e triângulo marcam, nessa ordem, parada, sem próximo passo e
fechamento atrasado. Passe o mouse para ler a mensagem.

## Meta reversa

Responde: "para vender X no mês, quanta conversa eu preciso ter?"

1. Informe a **Meta do mês** e o **Ticket médio** (valor típico de uma venda).
2. Confira as três taxas de conversão. Elas vêm sugeridas pelo seu histórico dos últimos 180 dias ou, com poucos
   dados, por um padrão (25%, 50% e 30%). Você pode ajustar.
3. Clique em **Calcular**.

Cada etapa arredonda para cima. Exemplo: meta de R$ 60.000 e ticket de R$ 20.000 pedem 3 vendas; com as taxas
padrão, são 12 propostas, 24 reuniões e 80 prospects.

O funil compara o necessário com o atual: **prospects** são todas as suas abertas; **reuniões**, as de Reunião em
diante; **propostas**, as de Proposta em diante; **vendas**, as ganhas no mês. Onde houver lacuna, gere novos
prospects e avance o que está parado.

## Importar a planilha antiga

Em **Pipeline**, clique em **Importar CSV** e escolha o arquivo.

> **Atenção: importar o mesmo arquivo duas vezes duplica as oportunidades.** O sistema não reconhece repetidas.
> Antes de tentar de novo, confira na lista o que já entrou.

**Formato:** separador `;`, codificação UTF-8 (no Excel, "CSV UTF-8") e primeira linha com o cabeçalho, nesta ordem:

```
Empresa;Valor (R$);Fase;Expectativa Mês Fechamento;% Chance;Pipeline Balanceado
Loja Exemplo;12.500,00;Proposta;03/2027;;
Oficina Modelo;R$ 8.000,00;Neg. Avançada;abril/2027;;
```

- **Valor:** `12.500,00`, `12500` ou `R$ 12.500,00`.
- **Fase:** um dos nomes da tabela acima, com ou sem acento; "Negociação Avançada" também vale.
- **Mês:** `MM/AAAA`, `AAAA-MM` ou nome do mês com o ano (`março/2027`).
- **% Chance** e **Pipeline Balanceado:** podem ficar vazias; o sistema recalcula.
- **Limites:** 5 MB e 5.000 linhas por arquivo.

Cada linha válida vira uma oportunidade aberta em seu nome, com o nome da empresa como título; empresas novas são
cadastradas. Linhas com erro aparecem no resumo, com número e motivo, sem impedir as demais: corrija e importe
**só essas linhas**. Se a importação for interrompida no meio, o que já foi gravado permanece.

Como o arquivo não traz próxima ação, agende uma para as importadas de Reunião em diante.

**Exportar CSV** gera o mesmo formato. Com o filtro de status em "Todos", saem só as abertas. O arquivo não tem
coluna de status: se você exportar ganhas ou perdidas e reimportar, elas entram como abertas.
