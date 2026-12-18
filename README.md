# SODU Web com IA

O Sistema de Orientação e Decisão Universitária guia o estudante em seis conversas com uma IA de sua escolha. A IA investiga o perfil e sugere cursos, universidades, custos, processos seletivos e critérios de decisão. O SODU organiza a resposta, permite corrigir os dados e prepara o próximo prompt.

## Como usar

1. Selecione **Começar com IA**. Em cada etapa, use **Copiar prompt** e cole o texto inteiro em uma conversa nova no ChatGPT ou em outro assistente. Ative a pesquisa na web ao investigar universidades e editais.
2. Responda às perguntas e siga os comandos mostrados em **Converse com a IA**. No perfil, envie `CONCLUIR`, confira o resumo e peça `GERAR FICHA`.
3. Volte à mesma etapa e cole a resposta final em **Traga a resposta final** ou importe um arquivo Markdown, YAML ou TXT de até 2 MB. Use **Ver exemplo do que colar** em caso de dúvida.
4. Selecione **Revisar resultado**. Abra o lápis para corrigir um curso ou campus e retire as opções que quiser. **Confirmar e continuar** salva a etapa e abre a próxima. Sair da prévia sem confirmar descarta as alterações.
5. Para mudar um resultado depois, abra a etapa e selecione **Editar resultado**. Para atualizar a pesquisa ou pedir outras opções, escolha **Refazer com IA**.

Cada etapa exige uma resposta estruturada. A integração é por texto ou arquivo e dispensa chaves de API. O aplicativo valida o formato e os vínculos entre itens. Ele não autentica a autoria da resposta nem verifica os fatos pesquisados. Confira ofertas e prazos nas fontes oficiais. O prompt pode incluir informações pessoais. Em **Ver prompt**, confira o texto e, se necessário, desmarque a inclusão do contexto antes de copiá-lo.

## Formatos de resposta

| Etapa | O que copiar da resposta final |
| --- | --- |
| Perfil pessoal | Ficha Markdown desde `# FICHA_PERFIL_SODU_V1` até o fim |
| Cursos e carreiras | Tabela de cursos ou bloco `HANDOFF_MODULO_02` |
| Universidades | Tabela de ofertas com a universidade, o curso e o campus ou bloco `HANDOFF_MODULO_03` |
| Custos e rotina | Tabela com os códigos ALT e as estimativas ou bloco `HANDOFF_MODULO_04` |
| Estratégia de ingresso | Tabela com uma linha por opção e processo ou bloco `HANDOFF_MODULO_05` |
| Decisão final | Síntese com enquadramento e recomendação ou bloco `REGISTRO_DECISAO_SODU_V1` |

Pode colar o relatório inteiro. Quando há um bloco YAML identificado no fim, ele tem prioridade sobre as tabelas. Se a resposta estiver incompleta, use **Copiar pedido de correção**, envie o texto na mesma conversa e cole a nova resposta. Preserve os códigos CUR, ALT e ROTA para evitar ambiguidades entre cursos, ofertas e processos. Evite reaproveitar um mesmo código para opções diferentes.

## Executar

Use Node.js 22.18 ou mais recente, de preferência a linha 24, e npm. Na pasta que contém o arquivo `package.json`, execute os comandos abaixo.

```sh
npm ci
npm run dev
```

Abra a URL exibida pelo Vite. Para testar e visualizar a versão de produção, execute os comandos abaixo.

```sh
npm test
npm run build
npm run preview
```

A compilação valida o TypeScript e gera o diretório estático `dist/`. Sirva esse diretório na raiz do domínio. A navegação usa fragmentos de URL, por isso as etapas podem ser recarregadas sem configurar rotas de servidor.

## Retomar um projeto

1. Abra **Meus dados** e selecione **Importar arquivo**.
2. Escolha o ZIP original do SODU, um painel YAML, uma ficha Markdown ou um backup JSON. Confira o resumo e confirme a importação.
3. Clique em **Continuar jornada** para ir à próxima etapa pendente. As etapas também podem ser abertas pelos cartões.

O ZIP original é lido no próprio dispositivo. O importador usa o painel em `workspace/execucoes/` ou uma ficha de perfil se não houver painel. Se houver vários painéis, selecione o YAML desejado separadamente. O limite é de 2 MB por arquivo. Os exemplos vazios do modelo são ignorados.

Jornadas anteriores continuam disponíveis. Se uma etapa antiga tinha apenas dados preenchidos manualmente, o site os preserva como contexto e pede uma resposta para concluir a etapa. O navegador mantém uma jornada por origem na chave `sodu.jornada.v1` do localStorage. Abrir outro domínio, porta, navegador ou dispositivo cria um espaço separado. A instalação não inclui dados pessoais de exemplo.

Use **Backup completo** para migrar os dados, preservar todas as respostas e recuperar o progresso. O backup é um arquivo JSON em texto simples. Guarde-o em local privado. Limpar os dados do site ou fechar uma sessão anônima pode apagar a jornada. O painel YAML serve para trocar informações com as etapas da metodologia. Ele é um resumo e não substitui o backup JSON.

## O que o site calcula

- A etapa de cursos reúne as alternativas sugeridas pela IA, com formação, carreiras, riscos e experimentos. O estudante pode revisar ou retirar itens.
- As universidades são ofertas vinculadas a um curso. Cada oferta tem seu próprio campus, turno, modalidade, custos, processos seletivos e avaliação.
- O custo utilizado é a soma das despesas informadas menos benefícios garantidos, com piso zero. As bolsas condicionais aparecem à parte. O total inclui gastos iniciais e seis meses por semestre. O cálculo de compensação divide a diferença de totais pelo prazo de 60 meses e exige despesas e custos iniciais completos. São valores nominais.
- A rotina subtrai os tempos informados de 168 horas. Campos em branco deixam a estimativa parcial. Quando o total excede a semana, o site solicita correção.
- O ingresso usa a nota final que o estudante informa, depois de conferir elegibilidade e mínimos. Os valores de referência são históricos. Datas coincidentes aparecem em destaque. O site não consulta editais, calcula TRI nem prevê aprovação.
- Na decisão, a soma dos pesos é normalizada em 100% pelo método dos maiores restos. O intervalo de um critério sem avaliação vai de 0 a 100 e é ponderado antes da soma. Com todas as notas ausentes, a opção fica sem avaliação. Há empate quando os intervalos se sobrepõem ou ficam a até 5 pontos de distância.
- O limite de despesas só elimina opções se for marcado como obrigatório. Outras restrições são declaradas por opção. Para opções viáveis do mesmo curso com avaliações completas, o site permite observar a fronteira de Pareto e a sensibilidade à mudança de 10 pontos percentuais em cada peso. O ingresso fica separado da pontuação de preferência.

## Relatórios

O site mantém a resposta recebida para consulta junto do resumo revisado. O próximo prompt usa os dados corrigidos. Faixas de custo vindas da IA servem como referência até que haja despesas suficientes para um cálculo local. A recomendação da IA fica separada da escolha pessoal.

Em **Relatórios**, abra uma etapa para imprimir ou baixar o resumo em Markdown. A opção **Baixar todos** reúne as etapas preenchidas.

## Guia de código

| Caminho | Responsabilidade |
| --- | --- |
| `src/main.tsx` | Estado do React, navegação, salvamento e sincronização entre abas |
| `src/domain/model.ts` | Esquemas Zod, tipos, relações e progresso |
| `src/domain/logic.ts` | Orçamento, calendário, pesos, intervalos e análise de sensibilidade |
| `src/components/AIStage.tsx` | Instruções, cópia, leitura, prévia, edição e confirmação |
| `src/domain/prompts.ts` | Orientações por etapa, exemplos, contexto e pedido de correção |
| `src/domain/answers.ts` | Detecção de Markdown e YAML, normalização e vínculos |
| `src/domain/protocol.ts` | Chaves do painel e preservação das evidências adicionais |
| `src/domain/import.ts` e `export.ts` | Importação de arquivos, painel e relatórios |
| `src/prompts/` | Os seis roteiros Markdown originais |
| `src/components/` | Telas e componentes reutilizáveis |
| `src/style.css` | Tailwind CSS 4, identidade visual, tamanhos e impressão |
| `tests/ia.test.ts` e `tests/sodu.test.ts` | Casos automatizados com dados fictícios |

A base usa React 19, TypeScript, Vite, Tailwind CSS, Zod, YAML, fflate e Lucide. As fontes DM Sans e Lora são distribuídas localmente com Fontsource.
