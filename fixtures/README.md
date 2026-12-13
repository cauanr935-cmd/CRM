# Fixtures douradas

Os números vêm do exemplo do Cap. 2 do livro, conforme transcrito em `SPEC.md` §3.8. Não altere um
valor aqui para fazer um teste passar: se divergir, o código está errado.

## `livro-cap2.json`

As 6 oportunidades da tabela de `SPEC.md` §3.8, todas `ABERTA`, com o ponderado de cada uma e os totais
esperados (bruto `64000000`, ponderado `35300000`, diferença `44.84`). Valores em centavos.
Usado por AC-1.1, AC-1.2, AC-1.3-d e AC-1.4.

## `livro-meta-reversa.json`

A meta reversa dourada do fim de `SPEC.md` §3.8: meta de R$ 100.000, ticket de R$ 25.000 e taxas
25/50/30, que dão 4 vendas, 16 propostas, 32 reuniões e 107 prospects. Usado por AC-1.3-a.

## `import-exemplo.csv`

As mesmas 6 empresas no formato de `SPEC.md` §6.5 (`;`, UTF-8 com BOM, fim de linha CRLF como no Excel),
mais uma linha inválida. Usado por AC-3.6 e AC-4.3-d.

- **Linha inválida:** linha 5 do arquivo (o cabeçalho é a linha 1; é a 4ª linha de dados). `Empresa Zeta`
  tem a fase `Pós-venda`, que não existe. Se ela for aceita por engano, o bruto deixa de fechar.
- **Variações propositais:** fase sem acento e em minúsculas (`reuniao`, `NEGOCIACAO`), o rótulo
  `Negociação Avançada`, meses em `MM/AAAA`, `AAAA-MM` e nome do mês com ano, e valores com e sem `R$`,
  centavos ou ponto de milhar.
- As colunas `% Chance` e `Pipeline Balanceado` são ignoradas na importação. Os meses são de 2027 e não
  fazem parte do exemplo do livro.
- Os nomes das empresas são fictícios e `Empresa Zeta` existe só para o caso de erro.
